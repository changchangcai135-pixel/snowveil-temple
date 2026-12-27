// ---------------------------------------------------------------------------
// Atmosphere finishing — unified mood grade & light feel (E4).
//   * CSS grade layer over the canvas: per-mood vignette, soft-light colour wash,
//     screen-blended sun bloom and a light canvas filter (saturation / contrast),
//     so all five moods read as one graded set instead of raw WebGL output.
//   * 3D light feel: soft additive sun halo at the sky's sun direction and
//     out-of-focus drifting snowflakes near the lens (depth cue + winter mood).
// ---------------------------------------------------------------------------
import * as THREE from './vendor_three.js';

const GRADES = {
  sunset: { vig: 'rgba(4,8,16,.40)', a: '#ffb37a', b: '#14284a', op: 0.26, sun: 'rgba(255,168,96,.20)', sunop: 0.95, filter: 'saturate(1.05) contrast(1.03)', halo: 0.50, haloCol: 0xffc48a, haloSize: 46, bokeh: 0.8 },
  morning: { vig: 'rgba(6,12,20,.24)', a: '#d3e8ff', b: '#f2e9da', op: 0.15, sun: 'rgba(255,240,208,.20)', sunop: 0.7, filter: 'saturate(1.03) contrast(1.02)', halo: 0.40, haloCol: 0xfff0d8, haloSize: 38, bokeh: 0.7 },
  bluehour: { vig: 'rgba(3,6,16,.46)', a: '#4a66b0', b: '#080f26', op: 0.34, sun: 'rgba(140,170,255,.12)', sunop: 0.5, filter: 'saturate(1.08) contrast(1.04)', halo: 0.16, haloCol: 0x9fb6ff, haloSize: 34, bokeh: 1.0 },
  night: { vig: 'rgba(2,4,10,.58)', a: '#1f3670', b: '#03050e', op: 0.36, sun: 'rgba(120,150,240,0)', sunop: 0.0, filter: 'saturate(1.02) contrast(1.05)', halo: 0.04, haloCol: 0xcfe0ff, haloSize: 30, bokeh: 0.85 },
  blizzard: { vig: 'rgba(10,14,20,.34)', a: '#e3ebf4', b: '#3d4753', op: 0.26, sun: 'rgba(230,236,244,.14)', sunop: 0.4, filter: 'saturate(0.86) contrast(0.98)', halo: 0.0, haloCol: 0xe6edf6, haloSize: 40, bokeh: 1.25 }
};

const CSS = `
#moodGrade{position:fixed;inset:0;z-index:2;pointer-events:none;opacity:1;transition:opacity .6s ease}
#moodGrade .mg-vig{position:absolute;inset:0;background:radial-gradient(118% 92% at 50% 42%,rgba(0,0,0,0) 40%,var(--mg-vig,rgba(3,7,14,.42)) 100%)}
#moodGrade .mg-tint{position:absolute;inset:0;background:linear-gradient(180deg,var(--mg-a,transparent) 0%,transparent 40%,transparent 60%,var(--mg-b,transparent) 100%);mix-blend-mode:soft-light;opacity:var(--mg-op,.2);transition:opacity .6s ease}
#moodGrade .mg-sun{position:absolute;inset:0;background:radial-gradient(62% 48% at var(--mg-sx,74%) var(--mg-sy,24%),var(--mg-sun,rgba(255,180,110,.2)) 0%,transparent 72%);mix-blend-mode:screen;opacity:var(--mg-sunop,.8);transition:opacity .6s ease}
`;

function makeRadial(inner = 0.9, stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 2, 64, 64, 63);
  (stops || [[0, `rgba(255,255,255,${inner})`], [0.38, 'rgba(255,255,255,.42)'], [1, 'rgba(255,255,255,0)']]).forEach(([k, col]) => g.addColorStop(k, col));
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function makeBokeh() {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const x = c.getContext('2d'); const g = x.createRadialGradient(48, 48, 2, 48, 48, 46);
  g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(0.62, 'rgba(255,255,255,.34)');
  g.addColorStop(0.86, 'rgba(255,255,255,.52)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 96, 96);
  return new THREE.CanvasTexture(c);
}

export function createAtmosphere({ scene, camera, canvas, skyUniforms }) {
  // ---- CSS grade layer ------------------------------------------------------
  if (!document.getElementById('mg-style')) {
    const st = document.createElement('style'); st.id = 'mg-style'; st.textContent = CSS; document.head.appendChild(st);
  }
  let grade = document.getElementById('moodGrade');
  if (!grade) {
    grade = document.createElement('div'); grade.id = 'moodGrade'; grade.setAttribute('aria-hidden', 'true');
    grade.innerHTML = '<div class="mg-vig"></div><div class="mg-tint"></div><div class="mg-sun"></div>';
    document.body.appendChild(grade);
  }
  let current = GRADES.sunset;

  function applyMood(name) {
    const g = GRADES[name] || GRADES.sunset;
    current = g;
    grade.style.setProperty('--mg-vig', g.vig);
    grade.style.setProperty('--mg-a', g.a);
    grade.style.setProperty('--mg-b', g.b);
    grade.style.setProperty('--mg-op', g.op);
    grade.style.setProperty('--mg-sun', g.sun);
    grade.style.setProperty('--mg-sunop', g.sunop);
    if (canvas) canvas.style.filter = g.filter;
    haloMat.opacity = 0;       // fade in via update once uniform weather settles
    haloMat.color.setHex(g.haloCol);
    baseHalo = g.halo;
  }

  // ---- sun halo sprite ------------------------------------------------------
  const haloMat = new THREE.SpriteMaterial({
    map: makeRadial(1.0, [[0, 'rgba(255,255,255,1)'], [0.22, 'rgba(255,255,255,.72)'], [0.55, 'rgba(255,255,255,.22)'], [1, 'rgba(255,255,255,0)']]),
    color: 0xffc48a, transparent: true, opacity: 0.0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
  });
  const halo = new THREE.Sprite(haloMat); halo.renderOrder = -1; halo.frustumCulled = false;
  const sunDir = (skyUniforms && skyUniforms.sunDirection && skyUniforms.sunDirection.value) || new THREE.Vector3(0.577, 0.127, -0.805);
  halo.position.copy(sunDir).normalize().multiplyScalar(152);
  halo.scale.setScalar(46);
  scene.add(halo);
  let baseHalo = 0.5;

  // ---- near-lens drifting bokeh flakes -------------------------------------
  const BOKEH_N = 9, bokehTex = makeBokeh(), flakes = [];
  for (let i = 0; i < BOKEH_N; i++) {
    const mat = new THREE.SpriteMaterial({ map: bokehTex, color: 0xf4f7fb, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false });
    const sp = new THREE.Sprite(mat); sp.renderOrder = 9; sp.frustumCulled = false;
    scene.add(sp);
    const r = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    flakes.push({
      sp, mat, x: r(i * 3 + 1) - 0.5, y: r(i * 5 + 2) - 0.5, d: 1.1 + r(i * 7 + 3) * 2.2,
      size: 0.011 + r(i * 11 + 4) * 0.022, ph: r(i * 13 + 5) * 6.28, fall: 0.08 + r(i * 17 + 6) * 0.13,
      sway: 0.04 + r(i * 19 + 7) * 0.05, a: 0.13 + r(i * 23 + 8) * 0.20
    });
  }
  const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
  let applied = false;

  function update(dt, t, weather = {}) {
    const g = current;
    // sun halo eases toward its mood strength
    const wind = weather.wind ?? 1;
    const fogK = 1 - Math.min(1, (weather.fog ?? 0.02) / 0.034) * 0.35;
    const haloTarget = baseHalo * fogK * (0.94 + 0.06 * Math.sin(t * 0.7));
    haloMat.opacity += (haloTarget - haloMat.opacity) * Math.min(1, dt * 2.2);
    halo.scale.setScalar(g.haloSize * (1 + 0.02 * Math.sin(t * 1.3)));
    if (camera && halo.position.lengthSq() > 1) {
      // keep the halo on the camera-facing side of the dome & track the camera
      const d = sunDir.clone().normalize().multiplyScalar(152);
      halo.position.copy(camera.position).add(d);
    }
    // bokeh flakes live in camera space in front of the lens
    const snow = weather.snow ?? 0.6;
    camera.getWorldDirection(_f);
    _r.crossVectors(_f, camera.up).normalize();
    _u.crossVectors(_r, _f).normalize();
    const aspect = Math.max(0.5, camera.aspect || 1.5);
    for (const b of flakes) {
      const cyc = ((b.ph + t * b.fall) % 1 + 1) % 1;
      const px = b.x * 1.25 * Math.max(1, aspect * 0.8) + Math.sin(t * 0.43 + b.ph * 2.0) * b.sway + (weather.windX ?? 0) * (cyc - 0.4) * 0.25;
      const py = (b.y * 0.95) + (0.5 - cyc) * 0.55;
      b.sp.position.copy(camera.position).addScaledVector(_r, px * b.d * 0.62).addScaledVector(_u, py * b.d * 0.5).addScaledVector(_f, b.d);
      const sz = b.size * b.d * 1.15;
      b.sp.scale.set(sz, sz, 1);
      const op = Math.min(1, snow * 1.1) * g.bokeh * 0.55 * b.a * (0.45 + 0.55 * Math.sin(cyc * 3.1416));
      b.mat.opacity = op;
      b.mat.color.setHex(weather.snowColor ?? 0xf4f7fb);
      b.sp.visible = op > 0.008;
    }
    applied = true;
  }

  return { applyMood, update, get grade() { return grade; }, get halo() { return halo; } };
}
