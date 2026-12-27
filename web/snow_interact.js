// ---------------------------------------------------------------------------
// Snow-ground interaction — footprints + powdered snow bursts.
//   * quick tap on ground snow  -> one footprint + a small puff of snow powder
//   * press ~0.25s, then drag   -> walk a trail of alternating left/right prints
//   * tap red maple / pine      -> the branch shivers and sheds a flurry of snow
//   * tap the fortune pavilion  -> opens the 求签 overlay
// Footprints are one InstancedMesh (single draw call, up to 84 prints, oldest recycled);
// powder is one Points cloud with per-particle life / alpha updated on CPU.
// ---------------------------------------------------------------------------
import * as THREE from './vendor_three.js';

const FOOT_MAX = 84;
const PUFF_MAX = 180;
const SNOW_WHITE = 0xfbfdff;

export function createSnowInteract({ scene, model, camera, canvas, controls, pavilion, streamCenter, streamHalf, isMobile = false, getLowQuality, showToast, openFortune, isBlocked, onBranchTap }) {
  const UPV = new THREE.Vector3(0, 1, 0);

  // ------------------------------------------------------------ footprint atlas
  function footprintTexture(left) {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d'); ctx.clearRect(0, 0, S, S);
    ctx.save(); if (left) { ctx.translate(S, 0); ctx.scale(-1, 1); }
    // sole + heel pressed into snow: soft indigo shadow with a brighter rim (compressed snow)
    ctx.shadowColor = 'rgba(16,26,40,.85)'; ctx.shadowBlur = 7;
    ctx.fillStyle = 'rgba(22,34,52,.88)';
    ctx.beginPath(); ctx.ellipse(64, 54, 27, 40, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(64, 104, 22, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    // tread bars
    ctx.strokeStyle = 'rgba(214,226,240,.30)'; ctx.lineWidth = 3.2;
    for (let y = 30; y <= 78; y += 11) { ctx.beginPath(); ctx.moveTo(44, y); ctx.lineTo(84, y + 2); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(225,236,248,.24)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(64, 104, 16, 11, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    ctx.restore();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const footTexL = footprintTexture(true);
  const footTexR = footprintTexture(false);
  const footGeo = new THREE.PlaneGeometry(0.27, 0.36); footGeo.rotateX(-Math.PI / 2);
  const mkFootMat = tex => new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    color: 0xffffff, fog: true
  });
  const footMeshes = [new THREE.InstancedMesh(footGeo, mkFootMat(footTexL), FOOT_MAX / 2), new THREE.InstancedMesh(footGeo, mkFootMat(footTexR), FOOT_MAX / 2)];
  const footCursor = [0, 0];
  const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const m of footMeshes) {
    m.frustumCulled = false; m.renderOrder = 2; m.castShadow = false; m.receiveShadow = false;
    for (let i = 0; i < FOOT_MAX / 2; i++) m.setMatrixAt(i, _zero);
    m.instanceMatrix.needsUpdate = true;
    scene.add(m);
  }
  const _fq = new THREE.Quaternion(), _fy = new THREE.Quaternion(), _fm = new THREE.Matrix4(), _fp = new THREE.Vector3(), _fscale = new THREE.Vector3(1, 1, 1);
  const _perp = new THREE.Vector3(), _fwd = new THREE.Vector3();
  let lastSide = 1, stampCount = 0;
  function stampFootprint(point, normal, headingX, headingZ, side = lastSide) {
    const n = normal.clone().normalize();
    _fwd.set(headingX, 0, headingZ); if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, -1); _fwd.normalize();
    // offset left / right of the walking direction, projected on the slope
    _perp.set(-_fwd.z, 0, _fwd.x).multiplyScalar(0.098 * side);
    _fp.copy(point).add(_perp).addScaledVector(n, 0.016);
    _fq.setFromUnitVectors(UPV, n);
    _fy.setFromAxisAngle(UPV, Math.atan2(-_fwd.x, -_fwd.z) + (Math.random() - 0.5) * 0.10);
    _fq.multiply(_fy);
    const idx = side > 0 ? 0 : 1;
    const slot = footCursor[idx]; footCursor[idx] = (slot + 1) % (FOOT_MAX / 2);
    const sc = 0.92 + Math.random() * 0.16;
    _fscale.set(sc, 1, sc * (0.94 + Math.random() * 0.12));
    _fm.compose(_fp, _fq, _fscale);
    footMeshes[idx].setMatrixAt(slot, _fm);
    footMeshes[idx].instanceMatrix.needsUpdate = true;
    lastSide = -side; stampCount++;
  }

  // --------------------------------------------------------------- powder puffs
  const puffGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(PUFF_MAX * 3), pAlpha = new Float32Array(PUFF_MAX), pSize = new Float32Array(PUFF_MAX);
  const pVel = new Float32Array(PUFF_MAX * 3), pLife = new Float32Array(PUFF_MAX), pMax = new Float32Array(PUFF_MAX);
  for (let i = 0; i < PUFF_MAX; i++) { pPos[i * 3 + 1] = -999; pSize[i] = 1; }
  puffGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  puffGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1));
  puffGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  const puffs = new THREE.Points(puffGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(SNOW_WHITE) }, uScale: { value: isMobile ? 300 : 380 }, uDpr: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `
      attribute float aAlpha; attribute float aSize; varying float vA; uniform float uScale; uniform float uDpr;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * uDpr * uScale / max(0.4, -mv.z), 1.0, 46.0); gl_Position = projectionMatrix * mv; vA = aAlpha; }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vA;
      void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); float a = smoothstep(.5, .12, d) * vA; if (a < 0.004) discard; gl_FragColor = vec4(uColor, a); }`
  }));
  puffs.frustumCulled = false; puffs.renderOrder = 7;
  scene.add(puffs);
  let puffCursor = 0, alivePuffs = 0;

  function burst(x, y, z, count = 10, opt = {}) {
    const power = opt.power ?? 1;
    for (let n = 0; n < count; n++) {
      const i = puffCursor; puffCursor = (puffCursor + 1) % PUFF_MAX;
      const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.7) * (opt.radius ?? 0.18);
      pPos[i * 3] = x + Math.cos(a) * r; pPos[i * 3 + 1] = y + 0.03 + Math.random() * (opt.up ?? 0.10); pPos[i * 3 + 2] = z + Math.sin(a) * r;
      const sp = (opt.speed ?? 0.5) * power * (0.35 + Math.random() * 0.8);
      pVel[i * 3] = Math.cos(a) * sp + (opt.windX ?? 0.05);
      pVel[i * 3 + 1] = (opt.lift ?? 0.55) * power * (0.4 + Math.random() * 0.9);
      pVel[i * 3 + 2] = Math.sin(a) * sp + (opt.windZ ?? 0.04);
      pMax[i] = (opt.life ?? 0.85) * (0.65 + Math.random() * 0.6);
      pLife[i] = pMax[i];
      pSize[i] = (opt.size ?? 0.055) * (0.55 + Math.random() * 0.9);
    }
    alivePuffs = Math.min(PUFF_MAX, alivePuffs + count);
  }
  function updatePuffs(dt) {
    if (alivePuffs <= 0) return;
    let any = 0;
    for (let i = 0; i < PUFF_MAX; i++) {
      if (pLife[i] <= 0) continue;
      pLife[i] -= dt;
      if (pLife[i] <= 0) { pAlpha[i] = 0; pPos[i * 3 + 1] = -999; continue; }
      any++;
      const k = pLife[i] / pMax[i];
      pVel[i * 3 + 1] -= 1.35 * dt;            // gentle snow fall
      const drag = Math.exp(-1.9 * dt);
      pVel[i * 3] *= drag; pVel[i * 3 + 1] *= drag; pVel[i * 3 + 2] *= drag;
      pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      pAlpha[i] = Math.min(1, k * 2.2) * 0.86;
    }
    alivePuffs = any;
    puffGeo.attributes.position.needsUpdate = true;
    puffGeo.attributes.aAlpha.needsUpdate = true;
    puffGeo.attributes.aSize.needsUpdate = true;
  }

  // -------------------------------------------------------------------- audio
  let actx = null, noiseBuf = null, lastCrunch = 0;
  function crunch(vol = 0.045, dur = 0.11, freq = 620, q = 0.9) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === 'suspended') actx.resume();
      const now = actx.currentTime; if (now - lastCrunch < 0.04) return; lastCrunch = now;
      if (!noiseBuf) {
        noiseBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.3), actx.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = actx.createBufferSource(); src.buffer = noiseBuf;
      const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = actx.createGain();
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(vol, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(f); f.connect(g); g.connect(actx.destination);
      src.start(now); src.stop(now + dur + 0.02);
    } catch (e) { /* audio optional */ }
  }

  // ------------------------------------------------------------------ picking
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pickTargets(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.set((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects([model, pavilion.group], true);
    for (const h of hits) {
      let vis = h.object.visible, p = h.object;
      while (p && vis) { p = p.parent; vis = !p || p.visible !== false; }
      if (!vis) continue;
      const cls = classify(h);
      if (cls && cls.type === 'water') return null;   // occluded by the live water surface
      if (cls) return cls;
    }
    return null;
  }
  function matNames(obj) {
    const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
    return ms.map(m => m && m.name || '').join('|');
  }
  function classify(hit) {
    const p = hit.point;
    let o = hit.object;
    while (o) { if (o === pavilion.group) return { type: 'pavilion' }; o = o.parent; }
    const names = matNames(hit.object);
    if (/Distant|ridge/i.test(names)) return null;         // aerial backdrop, not walkable ground
    const camDist = p.distanceTo(camera.position);
    const c = streamCenter(p.x), hw = streamHalf(p.x) + 0.55;
    const inStream = Math.abs(p.z - c) < hw;
    if (inStream && p.y < -0.015) return { type: 'water' };
    if (/RiverWater|RiverBed|Koi|Reed/i.test(names)) return { type: 'water' };
    if (/MapleSpray|Pine|Bamboo/i.test(names) && camDist < 42) return { type: 'branch', point: p.clone(), names };
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    const isSnow = /Snow|Frozen path/i.test(names);
    const isStone = /stone_light|stone_dark|stone_court|plaster_old/i.test(names);
    if (p.y < 1.25 && n.y > 0.68 && inStream === false && camDist < 30 && (isSnow || isStone)) {
      return { type: 'ground', point: p.clone(), normal: n, snow: isSnow };
    }
    return null;
  }

  // ------------------------------------------------------------- pointer logic
  let activeId = null, downX = 0, downY = 0, downT = 0, target = null, painting = false, holdTimer = 0;
  let lastX = 0, lastZ = 0, lastN = new THREE.Vector3(0, 1, 0), hintShown = false;
  const holdPoint = new THREE.Vector3(), holdNormal = new THREE.Vector3(); let holdSnow = true;

  function groundTap(cls, quiet = false) {
    const p = cls.point;
    if (cls.snow) {
      const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
      stampFootprint(p, cls.normal, dir.x, dir.z, lastSide === 1 ? -1 : 1);
      burst(p.x, p.y, p.z, 9, { power: 0.8 });
      if (!quiet) crunch(0.05, 0.12, 560, 0.8);
    } else {
      burst(p.x, p.y, p.z, 6, { power: 0.55, life: 0.6 });
      if (!quiet) crunch(0.032, 0.07, 1100, 1.1);
    }
  }
  function branchTap(cls) {
    const p = cls.point;
    burst(p.x, p.y - 0.06, p.z, 30, { radius: 0.62, up: 0.4, speed: 0.38, lift: 0.26, life: 2.1, size: 0.10, windX: 0.12, windZ: 0.07, power: 1.0 });
    setTimeout(() => { if (!p) return; burst(p.x + 0.18, p.y - 0.28, p.z + 0.12, 18, { radius: 0.5, up: 0.26, speed: 0.3, lift: 0.22, life: 2.3, size: 0.085, windX: 0.14, windZ: 0.05 }); }, 230);
    crunch(0.05, 0.26, 1500, 0.5);
    const handled = onBranchTap ? onBranchTap(p) : false;
    if (showToast && !handled) showToast('枝叶轻颤 · 积雪簌簌落了满怀');
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (activeId !== null) return;
    if (isBlocked && isBlocked()) return;
    activeId = event.pointerId; downX = event.clientX; downY = event.clientY; downT = performance.now();
    target = pickTargets(downX, downY);
    painting = false;
    if (target && target.type === 'ground') {
      holdPoint.copy(target.point); holdNormal.copy(target.normal); holdSnow = target.snow;
      lastX = target.point.x; lastZ = target.point.z; lastN.copy(target.normal);
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        if (activeId !== event.pointerId) return;
        painting = true;
        if (controls) controls.enabled = false;
        groundTap({ point: holdPoint, normal: holdNormal, snow: holdSnow }, true);
        crunch(0.05, 0.12, 560, 0.8);
      }, 250);
    }
  }, true);

  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== activeId) return;
    const movedPx = Math.hypot(event.clientX - downX, event.clientY - downY);
    if (!painting && movedPx > 9) { clearTimeout(holdTimer); target = null; return; }
    if (painting) {
      const cls = pickTargets(event.clientX, event.clientY);
      if (cls && cls.type === 'ground') {
        const dx = cls.point.x - lastX, dz = cls.point.z - lastZ;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.20) {
          const steps = Math.min(4, Math.floor(dist / 0.25));
          const ux = dx / dist, uz = dz / dist;
          for (let s = 1; s <= steps; s++) {
            const q = new THREE.Vector3(lastX + ux * 0.25 * s, cls.point.y, lastZ + uz * 0.25 * s);
            stampFootprint(q, cls.normal, ux, uz, lastSide);
          }
          burst(cls.point.x, cls.point.y, cls.point.z, 4, { power: 0.55, speed: 0.32, lift: 0.4 });
          crunch(0.034, 0.09, 560, 0.8);
          lastX = lastX + ux * 0.25 * steps; lastZ = lastZ + uz * 0.25 * steps; lastN.copy(cls.normal);
        }
      }
    }
  }, { passive: true });

  function onEnd(event) {
    if (event.pointerId !== activeId) return;
    const movedPx = Math.hypot(event.clientX - downX, event.clientY - downY);
    if (painting) {
      clearTimeout(holdTimer);
      painting = false;
      setTimeout(() => { if (controls) controls.enabled = true; }, 0);
      activeId = null; target = null;
      return;
    }
    if (movedPx > 9) {
      clearTimeout(holdTimer); activeId = null; target = null; return;
    }
    if (target) {
      if (target.type === 'ground') {
        groundTap(target);
        if (!hintShown) { hintShown = true; if (showToast) showToast('雪地留痕 · 轻点成印，按住拖动可踩出一串脚印'); }
      } else if (target.type === 'branch') branchTap(target);
      else if (target.type === 'pavilion' && openFortune) openFortune('tube');
    }
    clearTimeout(holdTimer);
    activeId = null; target = null;
  }
  canvas.addEventListener('pointerup', onEnd);
  canvas.addEventListener('pointercancel', onEnd);

  return {
    update(dt) { updatePuffs(dt); },
    get stamps() { return stampCount; },
    burst,
    stampFootprint,
    pickAtScreen(cx, cy) { return pickTargets(cx, cy); },
    // debug helper used by CDP probes / smoke tests
    debugPrint: (x, z) => { const p = new THREE.Vector3(x, 0.25, z), n = new THREE.Vector3(0, 1, 0); stampFootprint(p, n, 0, -1); burst(x, 0.26, z, 10, {}); },
    _slots: footCursor
  };
}
