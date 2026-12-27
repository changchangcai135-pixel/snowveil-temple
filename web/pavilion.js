// ---------------------------------------------------------------------------
// 雪隐签亭 — four-post snow pavilion beside the east bridge landing.
// Shell only: stone plinth with drifted snow, lacquered posts, beams under
// rounded snow pillows, charcoal tile pyramid carrying a moulded blanket of
// snow with drooping eaves and hip-ridge snow rolls, gold finial, warm paper
// lanterns, and a trail-signpost ("雪隐求签 ←") standing beside the steps.
// The altar, offerings and physical 签筒 come from altar.glb (web/altar.js).
// ---------------------------------------------------------------------------
import * as THREE from './vendor_three.js';

export function createPavilion({ scene, model, renderer, isMobile = false, position = { x: 3.35, y: 0.10, z: 15.7 }, rotationY = -0.233 }) {
  const baseMats = [];
  model.traverse(o => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m) baseMats.push(m);
  });
  const findMat = re => baseMats.find(m => re.test(m.name || '')) || null;
  function derived(re, opt = {}) {
    const src = findMat(re);
    const m = src ? src.clone() : new THREE.MeshStandardMaterial({ color: opt.fallback ?? 0x8a6a4f });
    if (opt.color !== undefined) m.color.setHex(opt.color);
    m.roughness = opt.rough ?? 0.72;
    m.metalness = opt.metal ?? 0.0;
    m.envMapIntensity = opt.env ?? 0.45;
    if (opt.side) m.side = opt.side;
    if (m.map) m.map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    m.needsUpdate = true;
    return m;
  }
  const mWoodRed = derived(/wood_lacquer/i, { color: 0xe8c9bc, rough: 0.58, env: 0.5, fallback: 0x7c2f24 });
  const mWoodDark = derived(/wood_dark/i, { color: 0xe4d8cd, rough: 0.68, env: 0.32, fallback: 0x3a2418 });
  const mCedar = derived(/wood_cedar/i, { color: 0xf0e4d2, rough: 0.74, env: 0.28, fallback: 0x9a6f48 });
  const mRoof = derived(/roof_charcoal/i, { color: 0xe2e6ea, rough: 0.8, env: 0.22, fallback: 0x343a40, side: THREE.DoubleSide });
  const mSnow = derived(/Snow • fresh roof/i, { color: 0xffffff, rough: 0.88, env: 0.4, fallback: 0xeef1f6 });
  const mSnowPath = derived(/Snow • trodden path/i, { color: 0xf4f6fa, rough: 0.9, env: 0.35, fallback: 0xe9edf3 });
  const mStone = derived(/stone_light/i, { color: 0xcfcac2, rough: 0.86, env: 0.3, fallback: 0x9a968f });
  // Clean shaded snow for the pavilion floor: the scene's trodden-path tile reads like mud streaks
  // when seen close-up beneath the offering table.
  const mSnowFloor = derived(/Snow • fresh roof/i, { color: 0xd6dde6, rough: 0.92, env: 0.26, fallback: 0xe4e9f0 });
  const mSnowSoft = derived(/Snow • fresh roof/i, { color: 0xf6f9fd, rough: 0.93, env: 0.34, fallback: 0xeef1f6 });
  // Moulded snow (roof blanket & hip rolls) is vertex-tinted so the crest stays bright and the
  // tucked-under lip falls into cool blue shade instead of flat white plastic.
  const mSnowCap = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.36, vertexColors: true, side: THREE.DoubleSide });
  const mGold = new THREE.MeshStandardMaterial({ color: 0xc9a45f, metalness: 0.72, roughness: 0.36, envMapIntensity: 1.0 });
  const mHemp = new THREE.MeshStandardMaterial({ color: 0xb39a74, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.25 });
  const mRedCloth = new THREE.MeshStandardMaterial({ color: 0x8c1e15, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.28 });
  const mIcicle = new THREE.MeshStandardMaterial({ color: 0xdcebf7, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.86, envMapIntensity: 0.8 });
  const mRock = derived(/stone_dark/i, { color: 0xa9a6a0, rough: 0.93, env: 0.2, fallback: 0x8c8984 });

  const makeTex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  // Trail-signpost boards: dark weathered lacquer with hand-gilded lettering and a small cinnabar seal.
  const signBoardTex = makeTex(640, 276, (ctx, w, h) => {
    ctx.fillStyle = '#22120a'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i++) {
      ctx.strokeStyle = `rgba(126,80,44,${0.035 + Math.random() * 0.055})`; ctx.lineWidth = 0.8 + Math.random() * 1.9;
      ctx.beginPath(); const y = Math.random() * h; ctx.moveTo(0, y); ctx.bezierCurveTo(w * .3, y + 10, w * .64, y - 9, w, y + 4); ctx.stroke();
    }
    ctx.strokeStyle = '#c6a05c'; ctx.lineWidth = 6; ctx.strokeRect(15, 15, w - 30, h - 30);
    ctx.strokeStyle = 'rgba(236,205,148,.40)'; ctx.lineWidth = 1.6; ctx.strokeRect(26, 26, w - 52, h - 52);
    // inked arrow pointing left, toward the steps and the pavilion entrance
    ctx.fillStyle = '#eccd92';
    ctx.beginPath(); ctx.moveTo(64, h / 2); ctx.lineTo(122, h / 2 - 42); ctx.lineTo(122, h / 2 - 15); ctx.lineTo(176, h / 2 - 15);
    ctx.lineTo(176, h / 2 + 15); ctx.lineTo(122, h / 2 + 15); ctx.lineTo(122, h / 2 + 42); ctx.closePath(); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 104px "SimSun","Songti SC","STSong",serif';
    const chars = ['雪', '隐', '求', '签'];
    for (let i = 0; i < 4; i++) {
      const x = 252 + i * 96;
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(chars[i], x + 3, h / 2 + 8);
      ctx.fillStyle = '#f0d39a'; ctx.fillText(chars[i], x, h / 2 + 4);
    }
    ctx.fillStyle = '#96261b'; ctx.fillRect(96, h - 84, 38, 42);
    ctx.fillStyle = '#f0d9ae'; ctx.font = '600 22px "SimSun",serif'; ctx.fillText('丁', 115, h - 71); ctx.fillText('未', 115, h - 52);
  });
  const signPlankTex = makeTex(480, 144, (ctx, w, h) => {
    ctx.fillStyle = '#29160d'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = `rgba(126,80,44,${0.04 + Math.random() * 0.05})`; ctx.lineWidth = 0.8 + Math.random() * 1.6;
      ctx.beginPath(); const y = Math.random() * h; ctx.moveTo(0, y); ctx.bezierCurveTo(w * .3, y + 7, w * .65, y - 6, w, y + 3); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(214,176,112,.8)'; ctx.lineWidth = 4; ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#e8ca90'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 68px "SimSun","Songti SC","STSong",serif';
    ctx.fillText('心 诚 则 灵', w / 2, h / 2 + 4);
  });
  const lanternTex = makeTex(128, 160, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ffd9a0'); g.addColorStop(0.5, '#ffb469'); g.addColorStop(1, '#f08f45');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(120,48,20,.55)'; ctx.lineWidth = 3;
    for (let i = 0; i <= 8; i++) { const x = i * w / 8; ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + (x - w / 2) * .12, h / 2, x, h); ctx.stroke(); }
    ctx.fillStyle = 'rgba(150,32,22,.85)'; ctx.font = '700 70px "SimSun",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('签', w / 2, h / 2);
    ctx.fillStyle = '#5a1c12'; ctx.fillRect(0, 0, w, 12); ctx.fillRect(0, h - 12, w, 12);
  });
  const mLantern = new THREE.MeshStandardMaterial({ map: lanternTex, emissiveMap: lanternTex, emissive: 0xffa860, emissiveIntensity: 1.15, roughness: 0.7, metalness: 0.0, envMapIntensity: 0.3 });

  const G = new THREE.Group();
  G.name = '雪隐签亭 · Fortune pavilion';
  G.position.set(position.x, position.y, position.z);
  G.rotation.y = rotationY;
  scene.add(G);

  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, opt = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = opt.cast !== false && !isMobile;
    m.receiveShadow = opt.recv !== false && !isMobile;
    (opt.parent || G).add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  // ---- snow sculpting helpers ----------------------------------------------
  // Low organic drift: a sphere pushed around by layered noise with a flattened belly so it
  // beds into whatever it sits on (replaces the old elliptical snow "cushions").
  function makeDriftGeometry(seed = 1) {
    const g = new THREE.SphereGeometry(1, 18, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + 0.16 * Math.sin(x * 5.1 + seed) * Math.cos(z * 4.3 + seed * 1.7) + 0.10 * Math.sin(x * 9.3 + z * 7.1 + seed * 2.3) + 0.06 * Math.sin(z * 15.0 - x * 11.0 + seed);
      x *= n; z *= n;
      y = y < 0 ? y * 0.22 : y * n;
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  }
  const snowMound = new THREE.SphereGeometry(1, 14, 10);

  // Thick snow blanket moulded over the four-sided tile roof. Each slope is its own sheet so
  // the hips keep a gentle crease (later softened by hip snow rolls); it rises a little at the
  // apex, swells towards the eave, overhangs then curls back under into a hanging lip.
  function makeSnowCapGeometry() {
    const Rc = 2.52, apexY = 3.845, eaveY = 2.835, lipOut = 0.075, lipDrop = 0.085;
    const T = 16;
    const VS = [0, 0.02, 0.06, 0.11, 0.17, 0.25, 0.35, 0.46, 0.57, 0.68, 0.78, 0.87, 0.94, 0.985, 1.0, 1.022, 1.05, 1.085];
    const corner = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => [x * Rc / Math.SQRT2, z * Rc / Math.SQRT2]);
    const pos = [], col = [], idx = [];
    const wob = (t, v, f) => 0.55 * Math.sin(t * 6.7 + f * 2.1 + v * 4.2) + 0.30 * Math.sin(t * 12.9 - f * 1.3 + v * 8.1) + 0.15 * Math.sin(t * 3.1 + f * 0.7 + v * 2.3);
    for (let f = 0; f < 4; f++) {
      const A = corner[f], B = corner[(f + 1) % 4];
      const base = pos.length / 3, rows = VS.length, cols = T + 1;
      for (let vi = 0; vi < rows; vi++) {
        const v = VS[vi];
        for (let ti = 0; ti < cols; ti++) {
          const s = ti / T, t = s * 2 - 1;
          const ex = A[0] + (B[0] - A[0]) * s, ez = A[1] + (B[1] - A[1]) * s;
          let x, y, z, shade;
          if (v <= 1.0001) {
            x = ex * v; z = ez * v;
            y = apexY + (eaveY - apexY) * Math.pow(v, 1.06);
            const swell = sstep(0.60, 0.95, v) * 0.060;
            const n = wob(t, v, f) * (0.20 + 0.80 * sstep(0.06, 0.72, v)) * sstep(0, 0.10, v) * 0.012;
            y += swell + n;
            const out = sstep(0.88, 1.0, v);
            const k = 1 + (lipOut / Rc) * 1.7 * out;
            x *= k; z *= k;
            y -= sstep(0.92, 1.0, v) * lipDrop * 0.45;
            shade = 1.0 - sstep(0.84, 1.0, v) * 0.055 + wob(t, v, f) * 0.010 * sstep(0.1, 0.7, v);
          } else {
            const kk = Math.min(1, (v - 1) / 0.085);
            const rr = (1 + (lipOut / Rc) * 1.7) * (1 - kk * 0.075);
            x = ex * rr; z = ez * rr;
            y = eaveY - 0.030 - lipDrop * 0.45 - kk * 0.052;
            shade = 0.86 - kk * 0.05;
          }
          pos.push(x, y, z);
          col.push(0.928 * shade, 0.958 * shade, 1.0 * Math.min(1, shade + 0.01));
        }
      }
      for (let vi = 0; vi < rows - 1; vi++) for (let ti = 0; ti < T; ti++) {
        const a = base + vi * cols + ti, b = a + 1, c = a + cols, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // Snow roll swept along a polyline with per-point radii and rounded ends (hip ridges).
  function makeSnowRoll(pts, radii, radial = 9) {
    const pos = [], col = [], idx = [];
    const n = pts.length, up = new THREE.Vector3(0, 1, 0), tan = new THREE.Vector3(), side = new THREE.Vector3(), up2 = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      tan.subVectors(b, a).normalize();
      side.crossVectors(tan, up); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
      up2.crossVectors(side, tan).normalize();
      const r = radii[i];
      for (let k = 0; k < radial; k++) {
        const ang = k / radial * Math.PI * 2, c = Math.cos(ang), sn = Math.sin(ang);
        pos.push(
          p.x + side.x * c * r * 1.06 + up2.x * sn * r * 0.86,
          p.y + side.y * c * r * 1.06 + up2.y * sn * r * 0.86,
          p.z + side.z * c * r * 1.06 + up2.z * sn * r * 0.86
        );
        const sh = 0.86 + 0.12 * (0.5 + 0.5 * sn) + 0.03 * Math.sin(ang * 3 + i);
        col.push(0.945 * sh, 0.970 * sh, Math.min(1, 1.0 * sh + 0.02));
      }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < radial; k++) {
      const k2 = (k + 1) % radial;
      const a = i * radial + k, b = i * radial + k2, c = (i + 1) * radial + k, d = (i + 1) * radial + k2;
      idx.push(a, c, b, b, c, d);
    }
    for (const end of [0, n - 1]) {
      const p = pts[end], a = pts[Math.max(0, end - 1)], b = pts[Math.min(n - 1, end + 1)];
      tan.subVectors(end === 0 ? a : b, end === 0 ? b : a).normalize();
      const rEnd = radii[end], tip = pos.length / 3;
      pos.push(p.x + tan.x * rEnd * 0.95, p.y + tan.y * rEnd * 0.95, p.z + tan.z * rEnd * 0.95);
      col.push(0.945, 0.970, 1.0);
      for (let k = 0; k < radial; k++) {
        const k2 = (k + 1) % radial, a0 = end * radial + k, b0 = end * radial + k2;
        if (end === 0) idx.push(tip, a0, b0); else idx.push(tip, b0, a0);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // ---- plinth, drifts, steps -------------------------------------------------
  add(box(3.06, 0.26, 3.06), mStone, 0, 0.13, 0);
  add(box(2.9, 0.10, 2.9), mSnowFloor, 0, 0.31, 0);
  // snow skirt: soft drifts on each side and lumpy corners instead of a rectangular rim + ovals
  const skirtX = makeDriftGeometry(1.3), skirtZ = makeDriftGeometry(2.4);
  for (const sz of [-1, 1]) add(skirtX, mSnowSoft, 0, 0.255, sz * 1.50, 0, 0, 0, { cast: false }).scale.set(1.46, 0.105, 0.17);
  for (const sx of [-1, 1]) add(skirtZ, mSnowSoft, sx * 1.50, 0.255, 0, 0, 0, 0, { cast: false }).scale.set(0.17, 0.105, 1.46);
  for (const [sx, sz, s, seed] of [[-1, 1, 0.38, 1], [1, 1, 0.42, 2], [-1, -1, 0.40, 3], [1, -1, 0.44, 4]]) {
    add(makeDriftGeometry(seed * 2.1), mSnowSoft, sx * 1.45, 0.245, sz * 1.43, 0, seed * 1.15, 0, { cast: false }).scale.set(s, s * 0.40, s * 0.86);
    add(makeDriftGeometry(seed * 3.3), mSnowSoft, sx * 1.30, 0.235, sz * 1.56, 0, seed * 2.1, 0, { cast: false }).scale.set(s * 0.55, s * 0.26, s * 0.48);
  }
  add(box(1.55, 0.14, 0.42), mStone, 0, 0.07, 1.78);
  add(box(1.45, 0.08, 0.40), mSnowPath, 0, 0.17, 1.77);
  // snow slumping over the step ends and softening the step's front arris
  add(makeDriftGeometry(5.2), mSnowSoft, -0.62, 0.215, 1.83, 0, 0.5, 0, { cast: false }).scale.set(0.23, 0.085, 0.17);
  add(makeDriftGeometry(6.4), mSnowSoft, 0.62, 0.21, 1.82, 0, 1.7, 0, { cast: false }).scale.set(0.21, 0.075, 0.16);
  add(makeDriftGeometry(7.1), mSnowSoft, -0.18, 0.205, 1.93, 0, 2.4, 0, { cast: false }).scale.set(0.30, 0.055, 0.10);

  // ---- E1 contact shadows: AO decals that seat the table, legs and posts on the floor ------
  function aoTexture(w, h, spots) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    for (const sp of spots) {
      const x = sp.u * w, y = sp.v * h, rx = sp.ru * w, ry = sp.rv * h, R = Math.max(rx, ry);
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(4,8,15,${sp.a})`); g.addColorStop(0.5, `rgba(4,8,15,${sp.a * 0.70})`); g.addColorStop(1, 'rgba(4,8,15,0)');
      ctx.save(); ctx.translate(x, y); ctx.scale(rx / R, ry / R); ctx.translate(-x, -y);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 2; return t;
  }
  const aoMat = tex => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  {
    const S = 2.86, f = v => v / S, c = 0.5;
    const spots = [
      { u: c, v: c + f(0.29), ru: f(1.36), rv: f(0.66), a: 0.36 },          // whole table & hanging cloth
      { u: c, v: c + f(0.29), ru: f(0.92), rv: f(0.36), a: 0.28 },          // dense core under the tabletop
      { u: c - f(0.52), v: c + f(1.26), ru: f(0.20), rv: f(0.15), a: 0.30 },// wooden fish / cushion on the floor
      { u: c + f(0.56), v: c + f(1.30), ru: f(0.13), rv: f(0.11), a: 0.24 },// mallet
      { u: c - f(1.05), v: c + f(1.22), ru: f(0.16), rv: f(0.13), a: 0.24 } // cushion bowl
    ];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) spots.push({ u: c + f(sx * 1.12), v: c + f(sz * 1.12), ru: f(0.23), rv: f(0.23), a: 0.50 });
    for (const sx of [-1, 1]) for (const zz of [0.12, 0.54]) spots.push({ u: c + f(sx * 0.80), v: c + f(zz), ru: f(0.11), rv: f(0.11), a: 0.55 });
    const plane = new THREE.PlaneGeometry(S, S);
    const floorAO = add(plane, aoMat(aoTexture(512, 512, spots)), 0, 0.362, 0, -Math.PI / 2, 0, 0, { cast: false, recv: false });
    floorAO.renderOrder = 1;
  }

  // ---- posts, beams ----------------------------------------------------------
  const postGeo = new THREE.CylinderGeometry(0.086, 0.096, 2.22, 12);
  const footGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.15, 12);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(postGeo, mWoodRed, sx * 1.12, 1.51, sz * 1.12);
    add(footGeo, mStone, sx * 1.12, 0.375, sz * 1.12);
    add(box(0.26, 0.12, 0.26), mCedar, sx * 1.12, 2.58, sz * 1.12);
    add(box(0.40, 0.09, 0.40), mWoodDark, sx * 1.12, 2.68, sz * 1.12);
  }
  // rounded snow pillows lying along the beams (capsules, not flat slabs)
  const pillowX = new THREE.CapsuleGeometry(0.060, 1.92, 4, 10); pillowX.rotateZ(Math.PI / 2); pillowX.scale(1, 0.72, 1);
  const pillowZ = new THREE.CapsuleGeometry(0.056, 1.92, 4, 10); pillowZ.rotateX(Math.PI / 2); pillowZ.scale(1, 0.70, 1);
  for (const sz of [-1, 1]) {
    add(box(2.62, 0.17, 0.13), mWoodRed, 0, 2.55, sz * 1.12);
    add(box(2.36, 0.08, 0.2), mWoodDark, 0, 2.67, sz * 1.12);
    add(pillowX, mSnowSoft, 0, 2.778, sz * 1.12, 0, 0, 0, { cast: false });
    add(makeDriftGeometry(9 + sz), mSnowSoft, sz * 0.55, 2.80, sz * 1.15, 0, sz * 0.7, 0, { cast: false }).scale.set(0.42, 0.055, 0.115);
  }
  for (const sx of [-1, 1]) {
    add(box(0.13, 0.17, 2.62), mWoodRed, sx * 1.12, 2.55, 0);
    add(box(0.2, 0.08, 2.36), mWoodDark, sx * 1.12, 2.67, 0);
    add(pillowZ, mSnowSoft, sx * 1.12, 2.776, 0, 0, 0, 0, { cast: false });
    add(makeDriftGeometry(11 + sx), mSnowSoft, sx * 1.15, 2.80, sx * 0.35, 0, sx * 1.2, 0, { cast: false }).scale.set(0.11, 0.05, 0.38);
  }
  add(box(2.72, 0.06, 2.72), mWoodDark, 0, 2.80, 0);

  // ---- roof: charcoal tiles, moulded snow blanket, hip rolls, finial ---------
  add(new THREE.ConeGeometry(2.46, 0.95, 4, 1), mRoof, 0, 3.295, 0, 0, Math.PI / 4, 0);
  add(makeSnowCapGeometry(), mSnowCap, 0, 0, 0, 0, 0, 0, { cast: false });
  for (const [dx, dz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const d = new THREE.Vector2(dx, dz).normalize();
    const pts = [], radii = [];
    const prof = [[0.34, 0.045], [0.72, 0.075], [1.10, 0.098], [1.48, 0.112], [1.86, 0.108], [2.16, 0.100], [2.42, 0.092], [2.60, 0.076], [2.76, 0.052], [2.88, 0.018]];
    for (const [r, rad] of prof) {
      let y = 3.845 + (2.835 - 3.845) * Math.pow(Math.min(1, r / 2.52), 1.06) + 0.055;
      if (r > 1.95) y += 0.02 + 0.085 * Math.pow((r - 1.95) / 0.93, 1.5);      // rides the upturned eave arm
      pts.push(new THREE.Vector3(d.x * r, y + 0.015, d.y * r));
      radii.push(rad);
    }
    add(makeSnowRoll(pts, radii), mSnowCap, 0, 0, 0, 0, 0, 0, { cast: false });
  }
  const armSnow = new THREE.CapsuleGeometry(0.036, 0.40, 4, 8); armSnow.rotateZ(Math.PI / 2); armSnow.scale(1, 0.74, 1.18);
  for (const [dx, dz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const dir = new THREE.Vector2(dx, dz).normalize();
    const corner = new THREE.Group();
    corner.position.set(dir.x * 2.30, 2.80, dir.y * 2.30);
    corner.rotation.y = Math.atan2(-dir.y, dir.x);
    G.add(corner);
    add(box(0.78, 0.08, 0.14), mWoodDark, 0.29, 0.0, 0, 0, 0, 0.42, { parent: corner, cast: false });
    add(armSnow, mSnowSoft, 0.43, 0.222, 0, 0, 0, 0.42, { parent: corner, cast: false });
    add(new THREE.SphereGeometry(0.055, 10, 8), mGold, 0.655, 0.165, 0, 0, 0, 0, { parent: corner, cast: false });
  }
  // snow mound gathered around the finial, then the gilded finial poking through it
  add(makeDriftGeometry(4.4), mSnowSoft, 0, 3.86, 0, 0, 0.4, 0, { cast: false }).scale.set(0.17, 0.065, 0.17);
  add(new THREE.CylinderGeometry(0.042, 0.070, 0.13, 10), mGold, 0, 3.885, 0, 0, 0, 0, { cast: false });
  add(new THREE.TorusGeometry(0.072, 0.017, 8, 16), mGold, 0, 3.945, 0, Math.PI / 2, 0, 0, { cast: false });
  add(new THREE.SphereGeometry(0.10, 14, 12), mGold, 0, 4.01, 0, 0, 0, 0, { cast: false });
  add(new THREE.ConeGeometry(0.028, 0.11, 8), mGold, 0, 4.135, 0, 0, 0, 0, { cast: false });

  // ---- hanging paper lanterns (with a little snow on their caps) -------------
  // Each lantern owns a material clone so a blessing can light them one after the other.
  const lanternMats = [];
  for (const sx of [-1, 1]) {
    const lmat = mLantern.clone(); lanternMats.push(lmat);
    add(new THREE.CylinderGeometry(0.007, 0.007, 0.30, 6), mWoodDark, sx * 0.8, 2.46, 1.22, 0, 0, 0, { cast: false });
    add(new THREE.CylinderGeometry(0.115, 0.10, 0.27, 14), lmat, sx * 0.8, 2.16, 1.22, 0, 0, 0, { cast: false });
    add(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 12), mGold, sx * 0.8, 2.31, 1.22, 0, 0, 0, { cast: false });
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.032, 12), mGold, sx * 0.8, 2.015, 1.22, 0, 0, 0, { cast: false });
    add(new THREE.CylinderGeometry(0.012, 0.02, 0.11, 8), mWoodRed, sx * 0.8, 1.94, 1.22, 0, 0, 0, { cast: false });
    add(snowMound, mSnowSoft, sx * 0.8, 2.343, 1.22, 0, 0, 0, { cast: false }).scale.set(0.086, 0.046, 0.086);
  }
  const pavLight = new THREE.PointLight(0xffa257, 7.5, 7.5, 2.0);
  pavLight.position.set(0, 2.05, 1.42);
  G.add(pavLight);

  // ---- 指路小立牌: trail-signpost beside the steps, pointing in (replaces the plaque) --------
  const sign = new THREE.Group();
  sign.name = '雪隐求签 · 指路立牌';
  sign.position.set(1.34, 0.03, 2.46);
  sign.rotation.y = -0.22;
  G.add(sign);
  const S = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, opt = {}) => add(geo, mat, x, y, z, rx, ry, rz, { ...opt, parent: sign });
  // footing stone half-buried in drifted snow
  S(new THREE.CylinderGeometry(0.115, 0.15, 0.17, 9), mRock, 0, 0.065, 0, 0, 0.4, 0);
  S(makeDriftGeometry(12.7), mSnowSoft, 0.05, 0.135, 0.035, 0, 0.2, 0, { cast: false }).scale.set(0.27, 0.09, 0.22);
  S(makeDriftGeometry(15.1), mSnowSoft, -0.12, 0.115, 0.09, 0, 0.9, 0, { cast: false }).scale.set(0.17, 0.065, 0.15);
  // weathered wooden post with chamfered cap and snow on top
  S(new THREE.CylinderGeometry(0.050, 0.062, 1.74, 10), mWoodDark, 0, 0.95, 0);
  S(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 10), mWoodDark, 0, 1.795, 0);
  S(snowMound, mSnowSoft, 0, 1.832, 0, 0, 0, 0, { cast: false }).scale.set(0.094, 0.058, 0.094);
  // cross arm reaching left toward the steps + diagonal brace + hemp cord wraps
  S(box(0.50, 0.055, 0.06), mWoodDark, -0.21, 1.70, 0);
  S(box(0.33, 0.038, 0.042), mWoodDark, -0.135, 1.565, 0, 0, 0, -0.64);
  S(new THREE.TorusGeometry(0.064, 0.014, 6, 14), mHemp, 0, 1.672, 0, Math.PI / 2, 0, 0);
  S(new THREE.TorusGeometry(0.064, 0.014, 6, 14), mHemp, 0, 1.638, 0, Math.PI / 2 + 0.08, 0, 0);
  // main board hung from the arm by two cords + brass eyelets
  const boardMat = new THREE.MeshStandardMaterial({ map: signBoardTex, roughness: 0.6, metalness: 0.04, envMapIntensity: 0.5 });
  const boardMats = [mWoodDark, mWoodDark, mWoodDark, mWoodDark, boardMat, mWoodDark];
  S(box(0.76, 0.33, 0.045), boardMats, -0.34, 1.40, 0.0, 0, 0, 0.018);
  for (const hx of [-0.10, -0.60]) {
    S(new THREE.CylinderGeometry(0.0065, 0.0065, 0.142, 5), mHemp, hx, 1.632, 0.004, 0, 0, 0, { cast: false });
    S(new THREE.TorusGeometry(0.017, 0.0055, 6, 12), mGold, hx, 1.566, 0.028, 0, 0, 0, { cast: false });
  }
  // lower plank ("心诚则灵") hung beneath the main board
  const plankMat = new THREE.MeshStandardMaterial({ map: signPlankTex, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.46 });
  const plankMats = [mWoodDark, mWoodDark, mWoodDark, mWoodDark, plankMat, mWoodDark];
  S(box(0.50, 0.155, 0.035), plankMats, -0.33, 1.072, 0.012, 0, 0, -0.03);
  for (const hx of [-0.155, -0.505]) S(new THREE.CylinderGeometry(0.0055, 0.0055, 0.092, 5), mHemp, hx, 1.192, 0.014, 0, 0, 0, { cast: false });
  // snow lying on top of both boards, spilling over the corners
  const boardSnow = new THREE.CapsuleGeometry(0.040, 0.60, 4, 8); boardSnow.rotateZ(Math.PI / 2); boardSnow.scale(1, 0.70, 1.12);
  S(boardSnow, mSnowSoft, -0.35, 1.592, 0.004, 0, 0, 0.018, { cast: false });
  S(makeDriftGeometry(18.3), mSnowSoft, -0.02, 1.612, 0.0, 0, 0.3, 0, { cast: false }).scale.set(0.115, 0.055, 0.072);
  S(makeDriftGeometry(19.9), mSnowSoft, -0.715, 1.586, 0.0, 0, 0.6, 0, { cast: false }).scale.set(0.075, 0.047, 0.05);
  const plankSnow = new THREE.CapsuleGeometry(0.026, 0.41, 4, 8); plankSnow.rotateZ(Math.PI / 2); plankSnow.scale(1, 0.75, 1.1);
  S(plankSnow, mSnowSoft, -0.33, 1.163, 0.014, 0, 0, -0.03, { cast: false });
  // icicles under the board edges
  const icicleSpecs = [[-0.665, 1.238, 0.076, 0.0], [-0.555, 1.236, 0.044, 0.012], [-0.135, 1.238, 0.060, 0.006], [-0.535, 1.0, 0.042, 0.014], [-0.21, 1.0, 0.034, 0.02]];
  for (const [ix, iy, len, iz] of icicleSpecs) S(new THREE.ConeGeometry(0.011, len, 6), mIcicle, ix, iy - len / 2 + 0.004, iz, Math.PI, 0, 0, { cast: false });
  // cinnabar tassel hanging from the board's post-side corner
  S(new THREE.CylinderGeometry(0.004, 0.004, 0.125, 5), mHemp, 0.02, 1.172, 0.03, 0, 0, 0, { cast: false });
  S(new THREE.SphereGeometry(0.021, 10, 8), mGold, 0.02, 1.108, 0.03, 0, 0, 0, { cast: false });
  S(new THREE.CylinderGeometry(0.013, 0.031, 0.155, 9), mRedCloth, 0.02, 1.02, 0.03, 0, 0, 0.04, { cast: false });

  // ---- E2 eave dressing: icicle fringe, snow glints, wind-blown spindrift -------------------
  const hash1 = i => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  // hanging icicle fringe along all four eave lips (one InstancedMesh)
  {
    const g = new THREE.ConeGeometry(1, 1, 6, 1); g.translate(0, -0.5, 0);   // base at y=0, tip at y=-1
    const N = 26 * 4, inst = new THREE.InstancedMesh(g, mIcicle, N);
    inst.frustumCulled = false; inst.castShadow = false; inst.receiveShadow = false; inst.renderOrder = 2;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), e = new THREE.Euler();
    let n = 0;
    for (let side = 0; side < 4; side++) for (let k = 0; k < 26; k++) {
      const t = ((k + 0.5) / 26) * 2 - 1;
      const along = t * 1.64 + (hash1(side * 40 + k) - 0.5) * 0.06;
      const r1 = hash1(side * 91 + k * 7 + 1), r2 = hash1(side * 53 + k * 3 + 5), r3 = hash1(side * 17 + k * 11 + 2);
      const len = (0.045 + 0.30 * Math.pow(r1, 1.7)) * (1 - 0.62 * Math.pow(Math.abs(t), 3));
      const rad = 0.010 + 0.012 * r2;
      const y = 2.744 - 0.012 * r3;
      if (side === 0) p.set(along, y, 1.862 - 0.035 * r3);
      else if (side === 1) p.set(along, y, -1.862 + 0.035 * r3);
      else if (side === 2) p.set(1.862 - 0.035 * r3, y, along);
      else p.set(-1.862 + 0.035 * r3, y, along);
      e.set((hash1(k * 9 + side) - 0.5) * 0.10, 0, (hash1(k * 5 + side + 11) - 0.5) * 0.10);
      q.setFromEuler(e); sc.set(rad, len, rad); m4.compose(p, q, sc); inst.setMatrixAt(n++, m4);
    }
    inst.instanceMatrix.needsUpdate = true;
    G.add(inst);
  }
  // glints: tiny additive points scattered on the snow blanket & beam pillows, twinkling in the sun
  const sparkU = { uTime: { value: 0 }, uDpr: { value: Math.min(devicePixelRatio, 2) }, uSpark: { value: 0.6 }, uColor: { value: new THREE.Color(0xfff6e6) } };
  {
    const pos = [], seed = [];
    const Rc = 2.52, apexY = 3.845, eaveY = 2.835, lipOut = 0.075;
    const corner = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => [x * Rc / Math.SQRT2, z * Rc / Math.SQRT2]);
    for (let i = 0; i < 170; i++) {
      const f = i % 4, A = corner[f], B = corner[(f + 1) % 4];
      const sv = hash1(i * 3 + 1), v = 0.10 + 0.88 * Math.pow(hash1(i * 7 + 2), 0.72);
      const ex = A[0] + (B[0] - A[0]) * sv, ez = A[1] + (B[1] - A[1]) * sv;
      const out = sstep(0.88, 1.0, v), k = 1 + (lipOut / Rc) * 1.7 * out;
      const y = apexY + (eaveY - apexY) * Math.pow(v, 1.06) + sstep(0.60, 0.95, v) * 0.060 - sstep(0.92, 1.0, v) * 0.085 * 0.45 + 0.012;
      pos.push(ex * (v - 0.02) * k, y, ez * (v - 0.02) * k); seed.push(hash1(i * 13 + 5));
    }
    for (let i = 0; i < 34; i++) {
      if (i < 16) pos.push((hash1(310 + i) - 0.5) * 2.16, 2.838, (i % 2 ? 1 : -1) * 1.12 + (hash1(330 + i) - 0.5) * 0.09);
      else pos.push((i % 2 ? 1 : -1) * 1.12 + (hash1(330 + i) - 0.5) * 0.09, 2.838, (hash1(360 + i) - 0.5) * 2.16);
      seed.push(hash1(390 + i));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: sparkU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `attribute float aSeed; uniform float uTime, uDpr, uSpark; varying float vTw;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float t = uTime * (1.1 + aSeed * 2.9) + aSeed * 43.0;
          float tw = pow(max(0.0, sin(t)), 12.0) + 0.40 * pow(max(0.0, sin(t * 0.37 + 1.7)), 26.0);
          vTw = tw * uSpark;
          gl_PointSize = clamp((1.5 + 3.0 * aSeed) * uDpr * (7.0 / max(1.1, -mv.z)), 1.0, 5.5);
        }`,
      fragmentShader: `uniform vec3 uColor; varying float vTw;
        void main(){
          vec2 c = gl_PointCoord - .5; float a = smoothstep(.5, .03, length(c)) * vTw;
          if (a < 0.015) discard;
          gl_FragColor = vec4(uColor * (0.9 + 0.6 * a), a);
        }`
    });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 3; pts.name = 'Snow glints';
    G.add(pts);
  }
  // spindrift: loose snow feathering off the eaves along the local wind, GPU-animated points
  const driftU = {
    uTime: { value: 0 }, uDpr: { value: Math.min(devicePixelRatio, 2) }, uAmount: { value: 0.4 }, uDrift: { value: 1.0 },
    uWind: { value: new THREE.Vector2(0.99, -0.05) }, uColor: { value: new THREE.Color(0xf3f7fc) }
  };
  {
    const N = 210, seed = new Float32Array(N * 4), pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      seed[i * 4] = hash1(i * 5 + 1) * 2 - 1;                      // t along the eave
      seed[i * 4 + 1] = Math.floor(hash1(i * 11 + 3) * 4) * 0.25;  // side 0..3 (as 0,.25,.5,.75)
      seed[i * 4 + 2] = hash1(i * 17 + 7);                         // phase
      seed[i * 4 + 3] = hash1(i * 23 + 9);                         // speed / size
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: driftU, transparent: true, depthWrite: false, blending: THREE.NormalBlending, fog: false,
      vertexShader: `attribute vec4 aSeed; uniform float uTime, uDpr, uAmount, uDrift; uniform vec2 uWind; varying float vA;
        void main(){
          float t = aSeed.x, side = aSeed.y * 4.0;
          vec3 base; vec3 nrm;
          if (side < 0.5) { base = vec3(t * 1.78, 2.752, 1.86); nrm = vec3(0.0, 0.35, 1.0); }
          else if (side < 1.5) { base = vec3(t * 1.78, 2.752, -1.86); nrm = vec3(0.0, 0.35, -1.0); }
          else if (side < 2.5) { base = vec3(1.86, 2.752, t * 1.78); nrm = vec3(1.0, 0.35, 0.0); }
          else { base = vec3(-1.86, 2.752, t * 1.78); nrm = vec3(-1.0, 0.35, 0.0); }
          float lee = 0.30 + 0.70 * max(0.0, dot(normalize(nrm), vec3(uWind.x, 0.0, uWind.y)));
          float life = fract(uTime * (0.15 + 0.11 * aSeed.w) + aSeed.z);
          float reach = pow(life, 1.35) * (2.0 + 3.2 * aSeed.w) * uDrift * (0.55 + 0.45 * lee);
          vec3 p = base;
          p.x += uWind.x * reach + sin(life * 9.0 + aSeed.w * 20.0) * 0.14 * life;
          p.z += uWind.y * reach + cos(life * 7.0 + aSeed.z * 12.0) * 0.12 * life;
          p.y += 0.015 - pow(life, 1.8) * (0.62 + 0.55 * aSeed.w) + sin(life * 5.0 + aSeed.w * 9.0) * 0.045;
          float face = smoothstep(0.0, 0.10, life) * pow(1.0 - life, 1.5);
          vA = face * lee * uAmount;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((2.0 + 5.0 * life + 3.0 * aSeed.w) * uDpr * (5.0 / max(1.0, -mv.z)), 1.0, 26.0);
        }`,
      fragmentShader: `uniform vec3 uColor; varying float vA;
        void main(){
          vec2 c = gl_PointCoord - .5; float a = smoothstep(.5, .08, length(c));
          gl_FragColor = vec4(uColor, a * vA * 0.62);
        }`
    });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5; pts.name = 'Eave spindrift';
    G.add(pts);
  }
  // soft halos around the two paper lanterns (bloom illusion; stronger at night & during celebration)
  const haloMat = new THREE.SpriteMaterial({ map: makeTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }), color: 0xffb266, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending });
  const halos = [], haloMats = [];
  for (const sx of [-1, 1]) {
    const hm = haloMat.clone(); haloMats.push(hm);
    const sp = new THREE.Sprite(hm); sp.position.set(sx * 0.8, 2.16, 1.24); sp.scale.setScalar(0.9); sp.renderOrder = 4; G.add(sp); halos.push(sp);
  }
  let driftT = 0;

  let boost = 0, boostTier = '', pulseL = 0, pulseR = 0, pulseBoth = 0;
  function setCelebration(power, tier = '') {
    boost = Math.max(boost, power); if (tier) boostTier = tier;
  }
  // Big-blessing staging: lanterns light one after the other, then together, in waves.
  function lanternPulse(side, power = 0.9) {
    if (side === 'L') pulseL = Math.max(pulseL, power);
    else if (side === 'R') pulseR = Math.max(pulseR, power);
    else pulseBoth = Math.max(pulseBoth, power);
  }
  function update(dt, t, weather) {
    const W = weather || {};
    const wind = W.wind ?? 1.0, snow = W.snow ?? 0.7, sunF = Math.min(1, W.sun ?? 0.85), lantern = W.lantern ?? 1.0;
    const flick = 0.93 + Math.sin(t * 4.3) * 0.045 + Math.sin(t * 9.1 + 1.3) * 0.022 + Math.sin(t * 23.0) * 0.010;
    const bL = Math.max(boost, pulseL, pulseBoth), bR = Math.max(boost, pulseR, pulseBoth);
    const b = (bL + bR) * 0.5;
    pavLight.intensity = 7.0 * flick * (1 + b * 1.35);
    pavLight.color.setHex(boostTier === 'ji' && b > 0.2 ? 0xffc887 : 0xffa257);
    for (let k = 0; k < 2; k++) {
      const bk = k === 0 ? bL : bR;
      lanternMats[k].emissiveIntensity = 1.15 * (0.92 + 0.10 * flick) * (1 + bk * 1.35);
      const hm = haloMats[k];
      hm.opacity = (0.05 + 0.17 * Math.min(1, lantern / 2.15)) * (0.92 + 0.08 * flick) * (1 + bk * 1.6);
      hm.color.setHex(boostTier === 'ji' && bk > 0.2 ? 0xffd39a : (bk > 0.8 ? 0xffd6a0 : 0xffb266));
      halos[k].scale.setScalar(0.84 + 0.05 * flick + 0.17 * bk);
    }
    boost *= Math.exp(-dt * 0.30);
    pulseL *= Math.exp(-dt * 0.85); if (pulseL < 0.004) pulseL = 0;
    pulseR *= Math.exp(-dt * 0.85); if (pulseR < 0.004) pulseR = 0;
    pulseBoth *= Math.exp(-dt * 0.62); if (pulseBoth < 0.004) pulseBoth = 0;
    // snow glints & wind-feathered spindrift follow the weather
    sparkU.uTime.value = t;
    sparkU.uSpark.value = 0.16 + 0.95 * sunF * (W.night ? 0.35 : 1);
    driftT += dt * (0.42 + wind * 0.56);
    driftU.uTime.value = driftT;
    driftU.uAmount.value = Math.min(1.0, 0.10 + (wind - 0.5) * 0.36 + snow * 0.30 + (W.squall || 0) * 0.22);
    driftU.uDrift.value = 0.55 + wind * 0.55;
    if (W.snowColor !== undefined) driftU.uColor.value.setHex(W.snowColor);
  }

  G.updateMatrixWorld(true);
  const front = new THREE.Vector3(Math.sin(rotationY), 0, Math.cos(rotationY));
  const right = new THREE.Vector3(Math.cos(rotationY), 0, -Math.sin(rotationY));
  const viewPos = new THREE.Vector3(position.x, position.y, position.z).addScaledVector(front, 5.7).addScaledVector(right, 0.30); viewPos.y = position.y + 1.95;
  const viewTarget = new THREE.Vector3(position.x, position.y + 1.50, position.z).addScaledVector(front, 0.15);
  const hotspotPos = new THREE.Vector3(position.x, position.y + 3.45, position.z).addScaledVector(front, 0.78);
  sign.updateMatrixWorld(true);

  return {
    group: G, light: pavLight, sign,
    setCelebration, lanternPulse, update,
    view: { position: viewPos.toArray(), target: viewTarget.toArray() },
    hotspot: hotspotPos.toArray(),
    position: new THREE.Vector3(position.x, position.y, position.z),
    front, right
  };
}
