// ---------------------------------------------------------------------------
// 供桌 · 五供 · 物理签筒 — v6 stage.
//   * Mounts the Blender-built altar.glb (table, brocade cloth, censer, candles,
//     vases, offerings, scripture book, seal set, wooden fish & bowl, cake plate).
//   * Ambient life: candle flames (sprites + flicker light), incense smoke,
//     ember glow — all in pavilion-local space.
//   * Real 3D 签筒 with cannon-es: kinematic bamboo tube (wobble driven by your
//     horizontal drag), 16 dynamic bamboo stick bodies that jostle inside, one
//     stick is flung out onto the table, bounces, settles, then the 签文卡 opens.
//   * Tier celebration: lantern surge, incense puff, roof snow, gold dust,
//     koi scatter, phone vibration.
// ---------------------------------------------------------------------------
import * as THREE from './vendor_three.js';
import { CANNON } from './vendor_three.js';

const TOP = 1.04;
const TUBE_BASE = new THREE.Vector3(0.22, TOP, 0.47);

const softTexture = (inner = 1.0) => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, `rgba(255,255,255,${inner})`); g.addColorStop(0.4, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const flameTexture = () => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 96;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 62, 2, 32, 52, 46);
  g.addColorStop(0, 'rgba(255,255,238,1)'); g.addColorStop(0.22, 'rgba(255,232,150,.98)');
  g.addColorStop(0.5, 'rgba(255,164,56,.82)'); g.addColorStop(0.82, 'rgba(232,84,18,.25)'); g.addColorStop(1, 'rgba(180,40,0,0)');
  x.fillStyle = g;
  x.beginPath(); x.moveTo(32, 4); x.bezierCurveTo(50, 34, 54, 62, 32, 88); x.bezierCurveTo(10, 62, 14, 34, 32, 4); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

export function createAltar({ pavilion, gltf, renderer, camera, controls, canvas, isMobile = false, fortune, koiSchool, snowInteract, showToast }) {
  const group = pavilion.group;
  const root = gltf.scene;
  root.position.set(0, 0, 0);
  // materials tweaks
  const decalMats = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      const n = m.name || '';
      if (/decal/i.test(n)) {
        m.transparent = true; m.depthWrite = false; m.alphaTest = 0.06; m.side = THREE.DoubleSide;
        m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
        decalMats.push(m);
      }
      if (/ember/i.test(n)) { m.emissive = new THREE.Color(1.0, 0.32, 0.06); m.emissiveIntensity = 4.5; m.toneMapped = true; }
      if (/bronze|brass|gold/i.test(n)) { m.envMapIntensity = Math.max(m.envMapIntensity || 1, 1.0); }
      if (/snow/i.test(n)) m.roughness = Math.max(m.roughness || 0.8, 0.85);
      // The hanging brocade apron was modelled as a single shell; Cycles shades both faces,
      // real-time needs DoubleSide or the whole cloth vanishes and leaves its gold decals floating.
      if (/brocade/i.test(n)) { m.side = THREE.DoubleSide; m.roughness = 0.82; m.metalness = 0.0; m.envMapIntensity = 0.32; }
      m.needsUpdate = true;
    }
  });

  // ---- pull nodes ---------------------------------------------------------
  const fx = {};
  let tubeVisual = null, stickGeo = null, stickMat = null;
  root.updateMatrixWorld(true);
  root.traverse(o => { if (o.name && o.name.startsWith('fx_')) fx[o.name] = o; });

  // gltfpack / KHR_mesh_quantization: each named node owns a scaled, re-centred mesh — and
  // GLTFLoader turns a multi-material mesh into a Group of per-material meshes. Bake every
  // mesh under the node into float geometry expressed in the named node's own space, so the
  // node origin (tube bottom centre / stick pivot) is what we translate and simulate.
  const bakePart = (mesh, inv) => {
    const src = mesh.geometry; if (!src || !src.attributes.position) return null;
    const geo = new THREE.BufferGeometry();
    const vCount = src.attributes.position.count;
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const a = src.attributes[name];
      const arr = new Float32Array(vCount * size);
      if (a) for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) arr[i * size + k] = a.getComponent(i, k);
      geo.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    if (src.index) geo.setIndex(src.index.clone());
    else { const seq = new (vCount > 65535 ? Uint32Array : Uint16Array)(vCount); for (let i = 0; i < vCount; i++) seq[i] = i; geo.setIndex(new THREE.BufferAttribute(seq, 1)); }
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    return { geo, mat: mesh.material, index: geo.index };
  };
  const bakeParts = node => {
    const parts = [], inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
    node.traverse(o => { if (!o.isMesh) return; const p = bakePart(o, inv); if (p) parts.push(p); });
    return parts;
  };
  // merge per-material parts of one stick into a single indexed geometry with groups so all
  // sixteen sticks draw as one InstancedMesh (3 groups = 3 instanced draw calls)
  const mergeParts = parts => {
    const geo = new THREE.BufferGeometry(), mats = [];
    let vTotal = 0, iTotal = 0;
    for (const p of parts) { vTotal += p.geo.attributes.position.count; iTotal += p.index.count; mats.push(p.mat); }
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const arr = new Float32Array(vTotal * size); let vOff = 0;
      for (const p of parts) {
        const a = p.geo.attributes[name], n = p.geo.attributes.position.count;
        for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) arr[(vOff + i) * size + k] = a.getComponent(i, k);
        vOff += n;
      }
      geo.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    const idx = new (vTotal > 65535 ? Uint32Array : Uint16Array)(iTotal);
    let io = 0, vOff = 0, start = 0;
    parts.forEach((p, gi) => {
      const n = p.index.count;
      for (let i = 0; i < n; i++) idx[io++] = p.index.getX(i) + vOff;
      geo.addGroup(start, n, gi); start += n; vOff += p.geo.attributes.position.count;
    });
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    return { geo, mats };
  };
  const pulled = new Set();
  root.children.slice().forEach(ch => {
    if (ch.name === 'tube') {
      pulled.add(ch);
      const parts = bakeParts(ch);
      if (parts.length) {
        tubeVisual = new THREE.Group(); tubeVisual.name = 'tubeVisual';
        for (const p of parts) tubeVisual.add(new THREE.Mesh(p.geo, p.mat));
        tubeVisual.position.copy(TUBE_BASE);
        group.add(tubeVisual);
      }
    } else if (ch.name === 'stick') {
      pulled.add(ch);
      const parts = bakeParts(ch);
      if (parts.length) { const merged = mergeParts(parts); stickGeo = merged.geo; stickMat = merged.mats; }
    }
  });
  for (const ch of pulled) root.remove(ch);
  group.add(root);

  const fxPos = (name, fallback) => {
    const o = fx[name];
    if (!o) return fallback.clone();
    const v = new THREE.Vector3(); o.getWorldPosition(v);
    return group.worldToLocal(v);
  };
  const incensePts = [0, 1, 2].map(i => fxPos('fx_incense_' + i, new THREE.Vector3(0.0 + i * 0.02, 1.5, 0.13)));
  const flamePts = [fxPos('fx_candle_L', new THREE.Vector3(-0.5, 1.55, 0.15)), fxPos('fx_candle_R', new THREE.Vector3(0.5, 1.55, 0.15))];
  const censerPt = fxPos('fx_censer', new THREE.Vector3(0, 1.28, 0.12));

  // ---- candle flames + light ---------------------------------------------
  const fTex = flameTexture(), glowTex = softTexture();
  const flames = [];
  for (const p of flamePts) {
    const mat = new THREE.SpriteMaterial({ map: fTex, color: 0xffe6b8, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
    const sp = new THREE.Sprite(mat); sp.position.copy(p); sp.scale.set(0.050, 0.100, 1); sp.renderOrder = 5; group.add(sp);
    const gmat = new THREE.SpriteMaterial({ map: glowTex, color: 0xff9b45, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending });
    const gl = new THREE.Sprite(gmat); gl.position.copy(p).add(new THREE.Vector3(0, 0.02, 0)); gl.scale.set(0.30, 0.30, 1); gl.renderOrder = 4; group.add(gl);
    flames.push({ sp, mat, gl, gmat, base: p.clone(), seed: Math.random() * 9 });
  }
  const candleLight = new THREE.PointLight(0xffa456, 2.0, 3.6, 2.0);
  candleLight.position.set(0, 1.64, 0.52); group.add(candleLight);

  // ---- incense smoke ------------------------------------------------------
  const SMOKE_N = 84;
  const sGeo = new THREE.BufferGeometry();
  const sPos = new Float32Array(SMOKE_N * 3), sAlpha = new Float32Array(SMOKE_N), sSize = new Float32Array(SMOKE_N);
  const sVel = new Float32Array(SMOKE_N * 3), sLife = new Float32Array(SMOKE_N), sMax = new Float32Array(SMOKE_N), sSeed = new Float32Array(SMOKE_N);
  for (let i = 0; i < SMOKE_N; i++) { sPos[i * 3 + 1] = -999; sSize[i] = 0.03; }
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sAlpha, 1));
  sGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(0xded8cc) }, uScale: { value: 760 }, uDpr: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float aAlpha; attribute float aSize; varying float vA; uniform float uScale; uniform float uDpr;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = clamp(aSize * uDpr * uScale / max(0.6,-mv.z), 1.5, 90.0); gl_Position = projectionMatrix * mv; vA = aAlpha; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); float a = smoothstep(.5,.06,d); a *= a; if(a*vA < 0.003) discard; gl_FragColor = vec4(uColor, a * vA); }`
  });
  const smoke = new THREE.Points(sGeo, smokeMat); smoke.frustumCulled = false; smoke.renderOrder = 6; group.add(smoke);
  let smokeCursor = 0, smokeAcc = 0, smokeSurge = 0, smokeHold = 0, smokeHoldT = 0;
  // 应签 hook: hold the censer's smoke plume high for a while (duration in ms)
  function fxSmoke(power = 2, dur = 2600) { smokeHold = Math.max(smokeHold, power); smokeHoldT = Math.max(smokeHoldT, dur / 1000); smokeSurge = Math.max(smokeSurge, power * 0.8); }
  function spawnSmoke(x, y, z, power = 1) {
    const i = smokeCursor; smokeCursor = (smokeCursor + 1) % SMOKE_N;
    sPos[i * 3] = x; sPos[i * 3 + 1] = y; sPos[i * 3 + 2] = z;
    sVel[i * 3] = (Math.random() - 0.5) * 0.035; sVel[i * 3 + 1] = (0.14 + Math.random() * 0.10) * power; sVel[i * 3 + 2] = (Math.random() - 0.5) * 0.03;
    sMax[i] = (4.2 + Math.random() * 2.6) / Math.sqrt(power); sLife[i] = sMax[i]; sSeed[i] = Math.random() * 20; sSize[i] = 0.018;
  }
  function updateSmoke(dt, t) {
    if (smokeHoldT > 0) { smokeHoldT -= dt; smokeSurge = Math.max(smokeSurge, smokeHold); if (smokeHoldT <= 0) smokeHold = 0; }
    smokeAcc += dt * (11 + smokeSurge * 26);
    const active = Math.min(4, Math.floor(smokeAcc));
    smokeAcc -= active;
    for (let k = 0; k < active; k++) {
      const p = incensePts[Math.floor(Math.random() * incensePts.length)];
      spawnSmoke(p.x + (Math.random() - 0.5) * 0.008, p.y + 0.005, p.z + (Math.random() - 0.5) * 0.008, 1 + smokeSurge * 0.8);
    }
    smokeSurge *= Math.exp(-dt * 0.45);
    let alive = 0;
    for (let i = 0; i < SMOKE_N; i++) {
      if (sLife[i] <= 0) continue;
      sLife[i] -= dt;
      if (sLife[i] <= 0) { sAlpha[i] = 0; sPos[i * 3 + 1] = -999; continue; }
      alive++;
      const k = sLife[i] / sMax[i]; // 1 -> 0
      const age = 1 - k;
      sVel[i * 3 + 1] *= Math.exp(-dt * 0.25);
      sPos[i * 3] += (sVel[i * 3] + Math.sin(t * 1.3 + sSeed[i] + age * 5.0) * 0.014 + 0.018) * dt;
      sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
      sPos[i * 3 + 2] += (sVel[i * 3 + 2] + Math.cos(t * 1.1 + sSeed[i] * 1.7 + age * 4.0) * 0.011) * dt;
      sSize[i] = 0.022 + age * 0.14;
      sAlpha[i] = Math.sin(Math.min(1, age * 6) * Math.PI * 0.5) * Math.pow(k, 1.2) * 0.50;
    }
    smoke.visible = alive > 0;
    if (alive || sGeo.attributes.position.needsUpdate) {
      sGeo.attributes.position.needsUpdate = true; sGeo.attributes.aAlpha.needsUpdate = true; sGeo.attributes.aSize.needsUpdate = true;
    }
  }

  // ---- celebration golden dust -------------------------------------------
  const DUST_N = 90;
  const dGeo = new THREE.BufferGeometry();
  const dPos = new Float32Array(DUST_N * 3), dAlpha = new Float32Array(DUST_N), dSize = new Float32Array(DUST_N);
  const dVel = new Float32Array(DUST_N * 3), dLife = new Float32Array(DUST_N), dMax = new Float32Array(DUST_N);
  for (let i = 0; i < DUST_N; i++) dPos[i * 3 + 1] = -999;
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dAlpha, 1));
  dGeo.setAttribute('aSize', new THREE.BufferAttribute(dSize, 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0xffd98a) }, uScale: { value: 900 }, uDpr: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float aAlpha; attribute float aSize; varying float vA; uniform float uScale; uniform float uDpr;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = clamp(aSize * uDpr * uScale / max(0.5,-mv.z), 1.5, 55.0); gl_Position = projectionMatrix * mv; vA = aAlpha; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); float core = smoothstep(.5,.0,d); float a = core*core; if(a*vA<0.004) discard; gl_FragColor = vec4(uColor * (0.85 + 0.35*core), a * vA); }`
  });
  const dust = new THREE.Points(dGeo, dustMat); dust.frustumCulled = false; dust.renderOrder = 8; group.add(dust);
  let dustCursor = 0;
  function spawnDust(count, colorHex) {
    dustMat.uniforms.uColor.value.setHex(colorHex);
    for (let n = 0; n < count; n++) {
      const i = dustCursor; dustCursor = (dustCursor + 1) % DUST_N;
      const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 1.25;
      dPos[i * 3] = Math.cos(a) * r; dPos[i * 3 + 1] = 1.7 + Math.random() * 2.1; dPos[i * 3 + 2] = 0.3 + Math.sin(a) * r * 0.75;
      dVel[i * 3] = (Math.random() - 0.5) * 0.10 + 0.03; dVel[i * 3 + 1] = -0.10 - Math.random() * 0.16; dVel[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
      dMax[i] = 2.4 + Math.random() * 2.2; dLife[i] = dMax[i]; dSize[i] = 0.022 + Math.random() * 0.035;
    }
  }
  function updateDust(dt, t) {
    let alive = 0;
    for (let i = 0; i < DUST_N; i++) {
      if (dLife[i] <= 0) continue;
      dLife[i] -= dt;
      if (dLife[i] <= 0) { dAlpha[i] = 0; dPos[i * 3 + 1] = -999; continue; }
      alive++;
      const k = dLife[i] / dMax[i];
      dPos[i * 3] += (dVel[i * 3] + Math.sin(t * 1.7 + i) * 0.06) * dt;
      dPos[i * 3 + 1] += dVel[i * 3 + 1] * dt;
      dPos[i * 3 + 2] += (dVel[i * 3 + 2] + Math.cos(t * 1.4 + i * 1.3) * 0.05) * dt;
      dAlpha[i] = Math.min(1, k * 3.0) * Math.pow(k, 0.8) * 0.95;
    }
    dust.visible = alive > 0;
    if (alive) { dGeo.attributes.position.needsUpdate = true; dGeo.attributes.aAlpha.needsUpdate = true; dGeo.attributes.aSize.needsUpdate = true; }
  }

  // ---- physics: cannon-es 签筒 + 16 sticks --------------------------------
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
  world.allowSleep = true;
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.solver.iterations = 26;
  world.solver.tolerance = 0.0006;
  world.defaultContactMaterial.friction = 0.42;
  world.defaultContactMaterial.restitution = 0.10;
  world.defaultContactMaterial.contactEquationStiffness = 6e7;
  world.defaultContactMaterial.contactEquationRelaxation = 4;
  const matStick = new CANNON.Material('stick'), matBamboo = new CANNON.Material('tube'), matWood = new CANNON.Material('table');
  world.addContactMaterial(new CANNON.ContactMaterial(matStick, matStick, { friction: 0.28, restitution: 0.2 }));
  world.addContactMaterial(new CANNON.ContactMaterial(matStick, matBamboo, { friction: 0.22, restitution: 0.3 }));
  world.addContactMaterial(new CANNON.ContactMaterial(matStick, matWood, { friction: 0.48, restitution: 0.34 }));

  // static tabletop, planter plinth & floor
  function staticBox(hx, hy, hz, x, y, z, mat = matWood) {
    const b = new CANNON.Body({ mass: 0, material: mat, shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)) });
    b.position.set(x, y, z); world.addBody(b); return b;
  }
  staticBox(1.02, 0.03, 0.33, 0, TOP - 0.03, 0.29, matWood);       // table top surface at 1.04
  staticBox(1.42, 0.04, 1.42, 0, 0.27, 0, matWood);                 // plinth floor at 0.31
  staticBox(2.2, 0.05, 2.2, 0, -0.02, 0, matWood);                  // pavilion ground

  // Kinematic tube: base pivot at the tube bottom centre. The shell is TWO closed
  // rings of 16 tangential bamboo staves each (follows the real tapered tube: inner
  // wall ≈ 0.079 low / 0.089 high, safely inside the visible inner sleeve). The old
  // build rotated each stave 90° (radial blades with 3–4 cm gaps) which let sticks
  // slip straight through the wall while shaking.
  const tubeBody = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: matBamboo });
  tubeBody.position.set(TUBE_BASE.x, TUBE_BASE.y, TUBE_BASE.z);
  const TUBE_RINGS = [
    // y-centre, half-height, ring radius, wall thickness (half)
    { y: 0.100, hh: 0.095, R: 0.094, ht: 0.013 },   // y 0.005 .. 0.195 → inner face ≈ 0.081
    { y: 0.290, hh: 0.105, R: 0.106, ht: 0.015 }    // y 0.185 .. 0.395 → inner face ≈ 0.091
  ];
  const STAVE_N = 16;
  for (const ring of TUBE_RINGS) {
    const hx = ring.R * Math.tan(Math.PI / STAVE_N) + 0.0032;   // overlap neighbours: no seams
    for (let i = 0; i < STAVE_N; i++) {
      const a = i / STAVE_N * Math.PI * 2;
      const q = new CANNON.Quaternion();
      q.setFromEuler(0, Math.PI / 2 - a, 0);                    // local z → radial, local x → tangential
      tubeBody.addShape(new CANNON.Box(new CANNON.Vec3(hx, ring.hh, ring.ht)),
        new CANNON.Vec3(Math.cos(a) * ring.R, ring.y, Math.sin(a) * ring.R), q);
    }
  }
  tubeBody.addShape(new CANNON.Cylinder(0.082, 0.082, 0.03, 12), new CANNON.Vec3(0, 0.018, 0));
  world.addBody(tubeBody);

  const STICK_N = 16, STICK_LEN = 0.44, STICK_RAD = 0.0105;
  const stickBodies = [], stickInit = [];
  for (let i = 0; i < STICK_N; i++) {
    const b = new CANNON.Body({ mass: 0.015, material: matStick, shape: new CANNON.Box(new CANNON.Vec3(0.0088, STICK_LEN / 2, 0.0088)) });
    b.linearDamping = 0.22; b.angularDamping = 0.42; b.allowSleep = true; b.sleepSpeedLimit = 0.06; b.sleepTimeLimit = 0.45;
    world.addBody(b); stickBodies.push(b);
    // packed rosette fully inside the tube: 1 centre + 5 inner ring + 10 outer ring.
    // (the previous pseudo-random layout started with several stick tops already
    // outside the tube wall, so they popped through it the moment they woke up)
    let x = 0, z = 0, a = 0.3, rr = 0;
    if (i === 0) { x = 0.002; z = -0.001; }
    else if (i <= 5) { rr = 0.0305; a = (i - 1) / 5 * Math.PI * 2 + 0.3; x = Math.cos(a) * rr; z = Math.sin(a) * rr; }
    else { rr = 0.0605; a = (i - 6) / 10 * Math.PI * 2 + 0.15; x = Math.cos(a) * rr; z = Math.sin(a) * rr; }
    const lean = (i === 0 ? 0 : 0.005 + (i % 3) * 0.0035);       // ≤ 0.33° initial lean
    stickInit.push({
      x, z, y: 0.036 + STICK_LEN / 2 + ((i * 7) % 5) * 0.0038,
      rx: (i === 0 ? 0 : -Math.sin(a) * lean), rz: (i === 0 ? 0 : Math.cos(a) * lean), ry: a * 1.7
    });
  }
  function resetSticks() {
    for (let i = 0; i < STICK_N; i++) {
      const b = stickBodies[i], ini = stickInit[i];
      b.position.set(TUBE_BASE.x + ini.x, TUBE_BASE.y + ini.y, TUBE_BASE.z + ini.z);
      b.quaternion.setFromEuler(ini.rx, ini.ry * 0.12, ini.rz);
      b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
      b.sleep();
    }
  }
  resetSticks();

  // stick visual (instanced) — geometry came from the baked 'stick' node; re-centre on bbox
  if (stickGeo) {
    stickGeo.computeBoundingBox();
    const c = new THREE.Vector3(); stickGeo.boundingBox.getCenter(c);
    stickGeo.translate(-c.x, -c.y, -c.z);
  } else {
    stickGeo = new THREE.CylinderGeometry(0.009, 0.009, STICK_LEN, 8);
    stickMat = new THREE.MeshStandardMaterial({ color: 0xc9a76e, roughness: 0.6 });
  }
  const sticksInst = new THREE.InstancedMesh(stickGeo, stickMat, STICK_N);
  sticksInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sticksInst.frustumCulled = false; sticksInst.castShadow = false; sticksInst.receiveShadow = false;
  group.add(sticksInst);
  const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _p4 = new THREE.Vector3(), _s4 = new THREE.Vector3(1, 1, 1);
  function syncSticks() {
    for (let i = 0; i < STICK_N; i++) {
      const b = stickBodies[i];
      _p4.set(b.position.x, b.position.y, b.position.z);
      _q4.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      _m4.compose(_p4, _q4, _s4);
      sticksInst.setMatrixAt(i, _m4);
    }
    sticksInst.instanceMatrix.needsUpdate = true;
  }
  syncSticks();
  if (tubeVisual) { tubeVisual.position.copy(TUBE_BASE); tubeVisual.quaternion.identity(); }

  // ---- containment guard (safety net against any residual solver tunnelling) ----------
  // Works in tube-local space: each stick axis point must stay inside the visible inner
  // sleeve (radius rises from ≈0.079 low to ≈0.091 high). If a lean or a fast wobble ever
  // pushes a stick through, it is re-seated inside and the excess tilt is levelled off.
  const _gQ = new THREE.Quaternion(), _gQi = new THREE.Quaternion(), _gQL = new THREE.Quaternion();
  const _gQW = new THREE.Quaternion(), _gQd = new THREE.Quaternion(), _gAxis = new THREE.Vector3(), _gTarget = new THREE.Vector3();
  const _gP = new THREE.Vector3(), _gUp = new THREE.Vector3(0, 1, 0), _gShift = new THREE.Vector3();
  const STICK_HALF = STICK_LEN / 2;
  const innerAllowedAt = y => 0.068 + 0.010 * Math.min(1, Math.max(0, (y - 0.16) / 0.14));
  function tubeLocalPose() {
    _gQ.set(tubeBody.quaternion.x, tubeBody.quaternion.y, tubeBody.quaternion.z, tubeBody.quaternion.w);
    _gQi.copy(_gQ).invert();
  }
  function stickLocal(b) {
    _gP.set(b.position.x - tubeBody.position.x, b.position.y - tubeBody.position.y, b.position.z - tubeBody.position.z).applyQuaternion(_gQi);
    _gQL.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w).premultiply(_gQi);
    _gAxis.copy(_gUp).applyQuaternion(_gQL);
    if (_gAxis.y < 0) _gAxis.negate();
  }
  function stickInsideTube(b) {
    stickLocal(b);
    for (let s = -1; s <= 1; s += 2) {
      const ex = _gP.x + _gAxis.x * STICK_HALF * s, ez = _gP.z + _gAxis.z * STICK_HALF * s, ey = _gP.y + _gAxis.y * STICK_HALF * s;
      if (Math.hypot(ex, ez) > innerAllowedAt(ey) + 0.006) return false;
    }
    return true;
  }
  function containStick(b) {
    stickLocal(b);
    // 1) lean limit: a stick inside the tube can never lean past ≈13.5° without its top
    //    or foot poking through the wall, so excess lean is levelled in tube-local space.
    const ah = Math.hypot(_gAxis.x, _gAxis.z), maxLean = 0.235;
    if (ah > maxLean) {
      const k = maxLean / ah;
      _gTarget.set(_gAxis.x * k, _gAxis.y, _gAxis.z * k).normalize();
      _gQd.setFromUnitVectors(_gAxis, _gTarget);
      _gQL.premultiply(_gQd);
      _gAxis.copy(_gUp).applyQuaternion(_gQL);
      _gQW.copy(_gQ).multiply(_gQL);
      b.quaternion.set(_gQW.x, _gQW.y, _gQW.z, _gQW.w);
      b.angularVelocity.set(0, 0, 0);
    }
    // 2) radial clamp: shift the stick horizontally so both ends stay off the sleeve
    let sx = 0, sz = 0;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (let s = -1; s <= 1; s += 2) {
        const ex = _gP.x + _gAxis.x * STICK_HALF * s, ez = _gP.z + _gAxis.z * STICK_HALF * s, ey = _gP.y + _gAxis.y * STICK_HALF * s;
        const r = Math.hypot(ex, ez), lim = innerAllowedAt(ey);
        if (r > lim) {
          const k = (r - lim) / r, dx = -ex * k, dz = -ez * k;
          _gP.x += dx; _gP.z += dz; sx += dx; sz += dz; moved = true;
        }
      }
      if (!moved) break;
    }
    if (sx !== 0 || sz !== 0) {
      _gShift.set(sx, 0, sz).applyQuaternion(_gQ);
      b.position.x += _gShift.x; b.position.y += _gShift.y; b.position.z += _gShift.z;
      // absorb the outward speed that caused the breach instead of bouncing back out
      const vx = b.velocity.x, vy = b.velocity.y, vz = b.velocity.z;
      const dot = vx * _gShift.x + vy * _gShift.y + vz * _gShift.z;
      if (dot < 0) { b.velocity.x -= _gShift.x * dot / (_gShift.lengthSq() || 1); b.velocity.y -= _gShift.y * dot / (_gShift.lengthSq() || 1); b.velocity.z -= _gShift.z * dot / (_gShift.lengthSq() || 1); }
    }
  }

  // ---- ritual state -------------------------------------------------------
  let ritualActive = false, shaking = false, energy = 0, maxEnergy = 1, drawStage = 'idle'; // idle|shaking|ejected|landed
  let pending = null, ejectTime = 0, landedTime = 0, ejectIdx = -1, settleSpeed = 0, dailyQueued = false;
  let wobbleAmp = 0, wobblePhase = 0, wobbleTarget = 0, bounce = 0, tabTapT = 0, tabTaps = 0;
  let dragDown = false, lastDragX = 0, lastDragT = 0, dragVel = 0;
  let celebrateT = 0, lanternBoost = 0;
  const clackAudio = (() => {
    let ac = null, noise = null, last = 0;
    return (vol = 0.5, pitch = 1) => {
      try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        if (!ac) ac = new AC(); if (ac.state === 'suspended') ac.resume();
        const now = ac.currentTime; if (now - last < 0.045) return; last = now;
        if (!noise) { noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.1), ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.2); }
        const s = ac.createBufferSource(); s.buffer = noise; s.playbackRate.value = 0.85 + Math.random() * 0.5;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500 * pitch + Math.random() * 600; f.Q.value = 3.2;
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.06 * vol, now + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        s.connect(f); f.connect(g); g.connect(ac.destination); s.start(now);
        const o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(700 * pitch + Math.random() * 120, now); o.frequency.exponentialRampToValueAtTime(380 * pitch, now + 0.055);
        og.gain.setValueAtTime(0.0001, now); og.gain.exponentialRampToValueAtTime(0.035 * vol, now + 0.005); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
        o.connect(og); og.connect(ac.destination); o.start(now); o.stop(now + 0.1);
      } catch (e) { }
    };
  })();

  const startRitual = () => {
    if (!fortune) return;
    ritualActive = true; shaking = false; energy = 0; wobbleAmp = 0; wobbleTarget = 0; wobblePhase = 0;
    drawStage = 'shaking'; pending = null; ejectIdx = -1; dragDown = false; tabTaps = 0; dailyQueued = false; scriptShake = 0;
    if (controls) controls.enabled = false;
    resetSticks();
    // gentle initial settle so all sticks wake & rest in the tube
    for (const b of stickBodies) b.wakeUp();
    syncSticks();
    if (tubeVisual) { tubeVisual.position.copy(TUBE_BASE); tubeVisual.quaternion.identity(); tubeBody.position.set(TUBE_BASE.x, TUBE_BASE.y, TUBE_BASE.z); tubeBody.quaternion.set(0, 0, 0, 1); tubeBody.velocity.set(0, 0, 0); tubeBody.angularVelocity.set(0, 0, 0); }
    fortune.setRitualBar(true, 0, '按住画面左右拖动 · 摇动签筒；或轻点三下');
  };
  const endRitual = () => {
    if (!ritualActive) return;
    ritualActive = false; shaking = false; drawStage = 'idle'; dragDown = false; pending = null; dailyQueued = false;
    if (controls) controls.enabled = true;
    if (fortune) fortune.setRitualBar(false, 0, '');
    if (wobbleAmp > 0.005) {
      // let residual wobble decay naturally; keep simulating a short while
    }
    wobbleTarget = 0;
  };

  const triggerEject = () => {
    if (drawStage !== 'shaking') return;
    drawStage = 'ejected'; ejectTime = performance.now() / 1000; landedTime = 0; wobbleTarget = 0; energy = 1;
    if (fortune) fortune.setRitualBar(true, 1, '签已落筒 · 正在出签…');
    pending = (dailyQueued && fortune && fortune.beginDailyDraw) ? fortune.beginDailyDraw() : (fortune ? fortune.beginDraw() : null);
    dailyQueued = false;
    // choose the top-most stick to be the chosen one
    let best = 0, bestY = -1e9;
    for (let i = 0; i < STICK_N; i++) { const y = stickBodies[i].position.y; if (y > bestY) { bestY = y; best = i; } }
    ejectIdx = best;
    const b = stickBodies[ejectIdx];
    b.wakeUp();
    // launch from just above the front rim toward the tabletop with a little spin
    const dir = Math.random() < 0.5 ? 1 : -1;
    // Pop out over the left rim already outside the packed bundle (its tops reach ~0.56 above
    // the base; spawning above the mouth centre let the falling stick clip them and deflect
    // toward the censer). Laid fairly flat, it then arcs onto the free strip left-front of the tube.
    b.position.set(TUBE_BASE.x - 0.27, TUBE_BASE.y + 0.69, TUBE_BASE.z + 0.005);
    b.quaternion.setFromEuler(0.12, Math.random() * 0.9 - 0.45, 1.22 + Math.random() * 0.16);
    b.velocity.set(-0.36 - Math.random() * 0.045, 0.24 + Math.random() * 0.08, 0.015 + Math.random() * 0.025);
    b.angularVelocity.set(2.5 + Math.random() * 2, dir * 2.0, -7.5 - Math.random() * 3.0);
    clackAudio(1.0, 1.1);
  };

  // ---- pointer input (only while ritualActive) ----------------------------
  canvas.addEventListener('pointerdown', e => {
    if (!ritualActive || drawStage !== 'shaking') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragDown = true; lastDragX = e.clientX; lastDragT = performance.now();
    // triple tap fallback
    const now = performance.now();
    if (now - tabTapT > 1100) tabTaps = 0;
    tabTapT = now; tabTaps++;
    if (tabTaps >= 3) { tabTaps = 0; startScriptedShake(); }
  }, true);
  canvas.addEventListener('pointermove', e => {
    if (!ritualActive || !dragDown || drawStage !== 'shaking') return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastDragT) / 1000);
    const dx = e.clientX - lastDragX;
    lastDragX = e.clientX; lastDragT = now;
    dragVel += (Math.abs(dx) / dt - dragVel) * Math.min(1, dt * 14);
    const gain = Math.min(1, Math.abs(dx) / Math.max(8, dt * 190));  // quick firm drags count full
    energy = Math.min(1.0, energy + gain * dt * 0.95 + Math.abs(dx) * 0.00022);
    wobbleTarget = Math.min(1, 0.28 + energy * 0.82);
  }, { passive: true });
  const releaseDrag = e => {
    if (!ritualActive) return;
    if (dragDown) { dragDown = false; wobbleTarget = Math.min(wobbleTarget, 0.14); }   // ease to rest between strokes
  };
  canvas.addEventListener('pointerup', releaseDrag, true);
  canvas.addEventListener('pointercancel', releaseDrag, true);
  let scriptShake = 0;
  function startScriptedShake() { if (drawStage !== 'shaking') return; scriptShake = 1.0; wobbleTarget = 1.0; }
  addEventListener('keydown', e => { if (!ritualActive) return; if (e.key === 'Escape') { endRitual(); } if (e.key === ' ' && drawStage === 'shaking') { e.preventDefault(); startScriptedShake(); } });

  // ---- celebration --------------------------------------------------------
  function celebrate(tier, meta = {}) {
    const power = { ss: 1.0, dj: 0.82, ji: 0.52, xj: 0.34, ping: 0.18, sp: 1.0 }[tier] ?? 0.3;
    celebrateT = power; lanternBoost = Math.max(lanternBoost, power);
    if (pavilion.setCelebration) pavilion.setCelebration(power, tier);
    // scene coupling: incense plume, roof snow, koi scatter
    smokeSurge = Math.max(smokeSurge, power * 1.6);
    if (koiSchool && koiSchool.celebrate) koiSchool.celebrate(power);
    if (snowInteract && power > 0.25) {
      const pts = [[-1.72, 2.86, 1.72], [1.72, 2.86, 1.72], [0, 3.4, 0], [-1.72, 2.86, -1.72], [1.72, 2.86, -1.72]];
      const n = power > 0.7 ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const p = group.localToWorld(new THREE.Vector3(...pts[i]));
        snowInteract.burst(p.x, p.y, p.z, Math.round(10 + power * 14), { radius: 0.35, up: 0.18, speed: 0.28, lift: 0.35, life: 1.9, size: 0.075, windX: 0.10, windZ: 0.08, power: power });
      }
    }
    // golden / tier dust
    if (power > 0.3) {
      const col = (tier === 'ss' || tier === 'sp') ? 0xffe09a : tier === 'dj' ? 0xffd27a : tier === 'ji' ? 0xcfe6bd : 0xbcd6ee;
      spawnDust(Math.round(10 + power * 34), col);
      if (tier === 'ss' || tier === 'sp') setTimeout(() => { spawnDust(26, 0xffe7ab); }, 380);
    }
    // haptics
    try {
      if (navigator.vibrate && power >= 0.5) {
        if (tier === 'ss' || tier === 'sp') navigator.vibrate([28, 46, 95]); else if (tier === 'dj') navigator.vibrate([24, 40, 70]); else navigator.vibrate(30);
      }
    } catch (e) { }
  }

  // ---- 上上 / 大吉 专属演出: sequenced blessing (lanterns L → R → both, then 3 waves) ----
  function blessingShow(tier) {
    const power = (tier === 'ss' || tier === 'sp') ? 1.0 : 0.86;
    if (pavilion.lanternPulse) {
      pavilion.lanternPulse('L', 0.95);
      setTimeout(() => pavilion.lanternPulse('R', 0.95), 380);
      setTimeout(() => pavilion.lanternPulse('both', power), 780);
      setTimeout(() => pavilion.lanternPulse('L', 0.8), 1560);
      setTimeout(() => pavilion.lanternPulse('R', 0.8), 1900);
      setTimeout(() => pavilion.lanternPulse('both', 0.7), 2350);
    }
    if (pavilion.setCelebration) pavilion.setCelebration(power * 0.45, tier);
    smokeSurge = Math.max(smokeSurge, 2.2);
    lanternBoost = Math.max(lanternBoost, power * 0.45);
    const col = (tier === 'ss' || tier === 'sp') ? 0xffe09a : 0xffd27a;
    const roofPts = [[-1.72, 2.86, 1.72], [1.72, 2.86, 1.72], [-1.72, 2.86, -1.72], [1.72, 2.86, -1.72], [0, 3.36, 0.15]];
    const wave = (delay, k) => setTimeout(() => {
      spawnDust(Math.round(16 + 24 * k), col);
      if (snowInteract) {
        for (const p of roofPts) {
          const w = group.localToWorld(new THREE.Vector3(p[0], p[1], p[2]));
          snowInteract.burst(w.x, w.y, w.z, Math.round(9 + 11 * k), { radius: 0.44, up: 0.22, speed: 0.30, lift: 0.36, life: 2.4, size: 0.088, windX: 0.13, windZ: 0.08, power: k });
        }
      }
      if (k > 0.8) smokeSurge = Math.max(smokeSurge, 1.7);
    }, delay);
    wave(950, power); wave(1700, power * 0.8); wave(2500, power * 0.62);
    if (koiSchool && koiSchool.celebrate) setTimeout(() => koiSchool.celebrate(power), 560);
    try { if (navigator.vibrate) navigator.vibrate((tier === 'ss' || tier === 'sp') ? [24, 40, 24, 40, 80] : [20, 34, 20, 34, 60]); } catch (e) { }
  }

  // ---- frame update -------------------------------------------------------
  const _e = new THREE.Euler();
  let landedStickCheck = false;
  let lastNow = performance.now();
  const simActive = () => (ritualActive && drawStage !== 'idle') || wobbleAmp > 0.004 || wobbleTarget > 0.004;
  function update(dt, t) {
    // flames & light flicker
    const boost = lanternBoost;
    for (const f of flames) {
      const fl = 0.82 + Math.sin(t * 11.3 + f.seed) * 0.10 + Math.sin(t * 23.1 + f.seed * 2.3) * 0.055 + Math.sin(t * 5.3 + f.seed) * 0.05;
      const sz = (1 + (boost > 0.4 ? 0.38 * boost : 0)) * fl;
      f.sp.scale.set(0.050 * (0.9 + 0.12 * fl), 0.100 * sz, 1);
      f.mat.opacity = 0.84 + 0.15 * fl;
      f.gl.scale.setScalar(0.28 + 0.04 * fl + 0.09 * boost);
      f.gmat.opacity = 0.32 + 0.10 * fl + 0.22 * boost;
    }
    candleLight.intensity = (2.0 + Math.sin(t * 12.1) * 0.25 + Math.sin(t * 6.7) * 0.18) * (1 + boost * 0.9);
    updateSmoke(dt, t);
    updateDust(dt, t);
    lanternBoost *= Math.exp(-dt * 0.28);
    celebrateT *= Math.exp(-dt * 0.6);

    if (!simActive()) { return; }

    // wobble drive
    const wantAmp = wobbleTarget;
    wobbleAmp += (wantAmp - wobbleAmp) * Math.min(1, dt * 10);
    wobblePhase += dt * (6.9 + energy * 2.1 + scriptShake * 1.6);
    // energy accumulation for scripted shake / while actively dragging
    if (drawStage === 'shaking' && scriptShake > 0) {
      energy = Math.min(1, energy + dt * 1.05);
      scriptShake = Math.max(0, scriptShake - dt);
      wobbleTarget = 0.95;
    }
    // gentler tilt speed & amplitude: a heavier tube rocks rather than whips, so the wall
    // never outruns the 16 sticks tucked inside
    const tiltZ = wobbleAmp * 0.168 * Math.sin(wobblePhase) + wobbleAmp * 0.04 * Math.sin(wobblePhase * 1.7 + 0.5);
    const tiltX = wobbleAmp * 0.092 * Math.cos(wobblePhase * 1.23 + 1.1);
    const bobY = wobbleAmp * 0.010 * Math.abs(Math.sin(wobblePhase));
    _e.set(tiltX, wobbleAmp * 0.07 * Math.sin(wobblePhase * 0.5), tiltZ, 'XYZ');
    const tq = new THREE.Quaternion().setFromEuler(_e);

    if (drawStage === 'shaking') {
      if (fortune) fortune.setRitualBar(true, Math.min(1, energy), energy >= 0.999 ? '签筒正响…' : (energy > 0.55 ? '快了 · 再摇一摇' : '按住画面左右拖动 · 摇动签筒'));
      if (energy >= 1) { triggerEject(); }
    }

    // physics step (fixed 60Hz)
    const dtClamped = Math.min(dt, 0.05);
    // set kinematic velocities from target pose deltas
    const curP = new CANNON.Vec3(TUBE_BASE.x, TUBE_BASE.y + bobY, TUBE_BASE.z);
    const curQ = new CANNON.Quaternion(tq.x, tq.y, tq.z, tq.w);
    const invDt = 1 / Math.max(dtClamped, 0.004);
    tubeBody.velocity.set((curP.x - tubeBody.position.x) * invDt, (curP.y - tubeBody.position.y) * invDt, (curP.z - tubeBody.position.z) * invDt);
    // angular velocity from q_delta = curQ * inv(prevQ)
    const prevQ = new CANNON.Quaternion(tubeBody.quaternion.x, tubeBody.quaternion.y, tubeBody.quaternion.z, tubeBody.quaternion.w);
    const invPrev = prevQ.conjugate();
    const dq = curQ.mult(invPrev); if (dq.w < 0) { dq.x *= -1; dq.y *= -1; dq.z *= -1; dq.w *= -1; }
    const ang = 2 * Math.acos(Math.min(1, Math.max(-1, dq.w)));
    const s = Math.sqrt(Math.max(1e-9, 1 - dq.w * dq.w));
    if (ang > 1e-4) tubeBody.angularVelocity.set(dq.x / s * ang * invDt, dq.y / s * ang * invDt, dq.z / s * ang * invDt);
    else tubeBody.angularVelocity.set(0, 0, 0);

    if (wobbleAmp > 0.02 && drawStage === 'shaking') {
      for (const b of stickBodies) if (b.sleepState === CANNON.Body.SLEEPING) b.wakeUp();
      if (Math.random() < dt * 42 * wobbleAmp) clackAudio(0.35 + 0.55 * wobbleAmp, 0.9 + Math.random() * 0.5);
      if (Math.random() < dt * 9 && fortune && energy > 0.1) { /* extra clacks handled above */ }
    }
    // 120 Hz fixed step (2× per frame) keeps thin sticks from stepping through moving walls
    world.step(1 / 120, dtClamped, 4);
    // hard-sync tube pose (avoid drift)
    tubeBody.position.set(curP.x, curP.y, curP.z); tubeBody.quaternion.set(curQ.x, curQ.y, curQ.z, curQ.w);
    // never let the visual sticks leave the tube (skip the one selected to fly out)
    if (drawStage === 'shaking' || drawStage === 'ejected' || drawStage === 'land') {
      tubeLocalPose();
      for (let i = 0; i < STICK_N; i++) {
        if (i === ejectIdx && drawStage !== 'shaking') continue;
        containStick(stickBodies[i]);
      }
    }
    if (tubeVisual) {
      tubeVisual.position.set(curP.x, curP.y, curP.z);
      tubeVisual.quaternion.set(curQ.x, curQ.y, curQ.z, curQ.w);
    }
    syncSticks();

    // ejection landing detection
    if (drawStage === 'ejected') {
      const b = stickBodies[ejectIdx];
      const sp = Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z);
      const now = performance.now() / 1000;
      const landedOnTable = b.position.y < TOP + 0.045 && Math.abs(b.position.x) < 1.02 && b.position.z > -0.03 && b.position.z < 0.63;
      if ((landedOnTable && sp < 0.22 && b.position.y > TOP + 0.004) || now - ejectTime > 2.4) {
        if (!landedTime) landedTime = now;
        if (now - landedTime > 0.28 && sp < 0.26) {
          drawStage = 'land';
          landedStickCheck = true;
          if (fortune) fortune.setRitualBar(true, 1, '竹签落案 · 解签中…');
          setTimeout(() => {
            if (!ritualActive) return;
            landedStickCheck = false;
            if (fortune) { fortune.setRitualBar(false, 0, ''); fortune.presentDraw(pending ? pending.sign : null, pending ? pending.meta : null); }
            drawStage = 'idle';
          }, 520);
        }
      }
    }
  }

  // ---- E1 tabletop contact shadows: AO pooling around every vessel & offering ------------
  {
    const cw = 512, ch = 256, c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const ctx = c.getContext('2d');
    const W2 = 2.06, D2 = 0.68, CZ = 0.29, Z0 = CZ - D2 / 2;
    const spot = (x, z, rx, rz, a) => {
      const px = (x + W2 / 2) / W2 * cw, py = (z - Z0) / D2 * ch, prx = rx / W2 * cw, prz = rz / D2 * ch, R = Math.max(prx, prz);
      const g = ctx.createRadialGradient(px, py, 0, px, py, R);
      g.addColorStop(0, `rgba(4,7,13,${a})`); g.addColorStop(0.55, `rgba(4,7,13,${a * 0.62})`); g.addColorStop(1, 'rgba(4,7,13,0)');
      ctx.save(); ctx.translate(px, py); ctx.scale(prx / R, prz / R); ctx.translate(-px, -py);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, R, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    };
    // broad soft pool under the whole offering row, then tight contact shadows under each base
    spot(0.0, 0.22, 0.98, 0.26, 0.16);
    spot(0.0, 0.12, 0.24, 0.21, 0.58);      // bronze censer
    spot(-0.50, 0.15, 0.155, 0.14, 0.52); spot(0.50, 0.15, 0.155, 0.14, 0.52);   // candlesticks
    spot(-0.84, 0.13, 0.135, 0.125, 0.50); spot(0.84, 0.13, 0.135, 0.125, 0.50); // vases
    spot(-0.52, 0.43, 0.27, 0.21, 0.52);    // fruit tray
    spot(-0.28, 0.30, 0.085, 0.07, 0.50); spot(-0.14, 0.30, 0.085, 0.07, 0.50); spot(0.0, 0.30, 0.085, 0.07, 0.50); // cups
    spot(0.60, 0.40, 0.285, 0.19, 0.48);    // scripture book
    spot(0.885, 0.50, 0.17, 0.115, 0.42);   // seal set
    spot(0.895, 0.305, 0.165, 0.10, 0.42);  // stick box
    spot(0.22, 0.47, 0.20, 0.175, 0.62);    // bamboo tube
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 2;
    const plane = new THREE.PlaneGeometry(W2, D2);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const ao = new THREE.Mesh(plane, mat);
    ao.rotation.x = -Math.PI / 2; ao.position.set(0, 1.0425, CZ); ao.renderOrder = 1; ao.castShadow = false; ao.receiveShadow = false;
    ao.name = 'Tabletop contact AO';
    group.add(ao);
  }

  // ---- debug helpers (tests / screenshots) --------------------------------
  const api = {
    update, celebrate, blessingShow, startRitual, endRitual, fxSmoke,
    // 今日一签: scripted shake → eject, but the stick that lands is the deterministic daily fortune
    dailyDraw: () => {
      if (!ritualActive || drawStage !== 'shaking') return false;
      dailyQueued = true; scriptShake = 1.0; wobbleTarget = 1.0;
      if (fortune && fortune.setRitualBar) fortune.setRitualBar(true, Math.min(1, energy), '今日一签 · 摇筒取签…');
      return true;
    },
    get energy() { return energy; }, get stage() { return drawStage; }, get ritualActive() { return ritualActive; },
    debugSetEnergy: (v) => { energy = Math.min(1, Math.max(0, v)); wobbleTarget = Math.min(1, 0.3 + v * 0.7); },
    debugEject: () => { if (drawStage === 'shaking') { energy = 1; wobbleTarget = 0; triggerEject(); } },
    debugStickWorld: (i = 0) => { const b = stickBodies[i]; return new THREE.Vector3(b.position.x, b.position.y, b.position.z); },
    // dev-only QA: how many sticks (other than the ejected one) sit outside the tube's inner sleeve
    debugSticks: () => {
      tubeLocalPose();
      const list = [];
      for (let i = 0; i < STICK_N; i++) {
        const b = stickBodies[i]; stickLocal(b);
        const e0 = { x: _gP.x - _gAxis.x * STICK_HALF, y: _gP.y - _gAxis.y * STICK_HALF, z: _gP.z - _gAxis.z * STICK_HALF };
        const e1 = { x: _gP.x + _gAxis.x * STICK_HALF, y: _gP.y + _gAxis.y * STICK_HALF, z: _gP.z + _gAxis.z * STICK_HALF };
        const esc = (i === ejectIdx && drawStage !== 'shaking') ? false
          : (Math.hypot(e0.x, e0.z) > innerAllowedAt(e0.y) + 0.006 || Math.hypot(e1.x, e1.z) > innerAllowedAt(e1.y) + 0.006);
        list.push({ i, esc, y: +_gP.y.toFixed(3), tilt: +Math.asin(Math.min(1, Math.hypot(_gAxis.x, _gAxis.z))).toFixed(3) });
      }
      return { escaped: list.filter(s => s.esc).length, sticks: list };
    },
    get debugInfo() { const b = ejectIdx >= 0 ? stickBodies[ejectIdx] : null; return { stage: drawStage, energy, ejectIdx, wobble: wobbleAmp, landed: landedStickCheck, stick: b ? [b.position.x, b.position.y, b.position.z, Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z)] : null }; },
    get tubeWorld() { return group.localToWorld(TUBE_BASE.clone()); },
    tubeBase: TUBE_BASE
  };
  return api;
}
