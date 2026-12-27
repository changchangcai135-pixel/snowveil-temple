// ---------------------------------------------------------------------------
// 雪隐古寺 · 林鸟 — three songbirds of the bamboo grove heard in the score.
//   The theme's bird calls come from a CC0 bamboo-grove recording (Iwami,
//   Tottori): the audible phrases are a long clear whistle (~1.3–1.9 kHz)
//   followed by a falling chatter — the voice of a Chinese hwamei (画眉).
//   So the grove around the temple is populated with:
//     · 画眉   Garrulax canorus      (hwamei, big rufous songster, 2 on desktop / 1 on phone)
//     · 日本树莺 Horornis diphone    (uguisu, olive-brown bush warbler)
//     · 暗绿绣眼 Zosterops japonicus (mejiro, tiny olive-green white-eye flock)
//   Models: mint.gg CC0 realistic songbird rigs (10 clips), re-plumaged in
//   Blender/PIL for this project and decimated to ~5.2k tris. Calls are cut
//   straight from the same CC0 bamboo recording the score was made from.
//   Behaviour: perch (Idle / LookAround / Eat / Call), branch-to-branch flight
//   (bezier arcs + procedural flapping wing fans attached at the shoulders),
//   tap-to-startle, and a daily rhythm that follows the selected atmosphere
//   (morning / sunset active · night & blizzard go quiet and roost under roofs).
// ---------------------------------------------------------------------------
import * as THREE from './vendor_three.js';
import { GLTFLoader, skeletonClone } from './vendor_three.js';

const SPECIES = {
  hwamei: {
    key: 'hwamei', cn: '画眉', scale: 2.5, callClips: ['call_hwamei_a', 'call_hwamei_b'], callRate: [0.95, 1.05], callGain: 0.62,
    wing: { base: '#7a4a2c', dark: '#4f2f18', tip: '#c79a6b', bar: '#93603a' }, callLen: 1.9
  },
  uguisu: {
    key: 'uguisu', cn: '日本树莺', scale: 1.85, callClips: ['call_whistle'], callRate: [0.9, 1.04], callGain: 0.46,
    wing: { base: '#6f6040', dark: '#463b25', tip: '#cdbf9a', bar: '#84734f' }, callLen: 1.5
  },
  mejiro: {
    key: 'mejiro', cn: '暗绿绣眼', scale: 1.4, callClips: ['call_whistle'], callRate: [1.34, 1.52], callGain: 0.3,
    wing: { base: '#7d8c42', dark: '#4b5a28', tip: '#c9d08c', bar: '#93a355' }, callLen: 1.1
  }
};

// Perches in world space. yaw = facing (model forward is +Z). roost = used at night / blizzard.
const ANCHORS = [
  // 签亭 · eave-corner snow arms, trail signpost, beam, paper lantern caps
  { id: 'eaveFL', pos: [0.88, 3.07, 17.22], yaw: -1.05, group: 'pav', roost: true },
  { id: 'eaveFR', pos: [4.87, 3.07, 18.17], yaw: 0.55, group: 'pav', roost: true },
  { id: 'eaveBR', pos: [5.82, 3.07, 14.18], yaw: 2.12, group: 'pav', roost: true },
  { id: 'eaveBL', pos: [1.83, 3.07, 13.23], yaw: -2.59, group: 'pav', roost: true },
  { id: 'signTop', pos: [4.09, 2.02, 18.40], yaw: 0.62, group: 'pav', roost: false },
  { id: 'beamR', pos: [4.36, 2.90, 17.02], yaw: 0.35, group: 'pav', roost: true },
  { id: 'lanternL', pos: [2.29, 2.42, 16.70], yaw: 0.22, group: 'pav', roost: true },
  { id: 'pavApex', pos: [3.38, 4.21, 15.69], yaw: 0.14, group: 'pav', roost: true },
  { id: 'snowFront', pos: [2.5, 0.27, 19.5], yaw: 0.3, group: 'pav', roost: false },
  // 长明石灯 · stone lantern caps
  { id: 'lanternStone', pos: [-5.78, 4.02, -0.55], yaw: 0.35, group: 'lantern', roost: true },
  { id: 'lanternStone2', pos: [5.76, 3.10, -1.35], yaw: -0.4, group: 'lantern', roost: true },
  // 溪桥 · newel posts & handrail crests
  { id: 'bridgeNewelL', pos: [-1.92, 1.94, 12.92], yaw: 0.2, group: 'bridge', roost: false },
  { id: 'bridgeNewelR', pos: [1.92, 1.94, 12.92], yaw: -0.2, group: 'bridge', roost: false },
  { id: 'bridgeRailR', pos: [1.84, 2.09, 9.40], yaw: 0.8, group: 'bridge', roost: false },
  { id: 'bridgeRailL', pos: [-1.84, 2.09, 9.40], yaw: -0.8, group: 'bridge', roost: false },
  { id: 'bridgeRailMidR', pos: [1.8, 2.11, 10.5], yaw: 0.35, group: 'bridge', roost: false },
  { id: 'bridgeRailMidL', pos: [-1.8, 2.07, 10.5], yaw: -0.3, group: 'bridge', roost: false },
  // 红枫 · maple boughs over the path
  { id: 'mapleA', pos: [-6.36, 7.60, 3.17], yaw: 1.62, group: 'maple', roost: false },
  { id: 'mapleB', pos: [-5.98, 8.12, 3.84], yaw: 2.17, group: 'maple', roost: false },
  { id: 'mapleC', pos: [-6.86, 6.97, 3.38], yaw: 1.71, group: 'maple', roost: false },
  // 山寺重檐 · 古塔檐角
  { id: 'templeRoof', pos: [0.0, 13.28, -12.0], yaw: 0.1, group: 'temple', roost: true },
  { id: 'templeRidge', pos: [3.2, 12.86, -11.4], yaw: 0.4, group: 'temple', roost: true },
  { id: 'pagodaEave', pos: [-17.0, 15.70, -20.6], yaw: 0.6, group: 'pagoda', roost: true },
  // 雪地 / 溪石
  { id: 'groundSnow', pos: [0.6, 0.05, 14.4], yaw: 0.5, group: 'ground', roost: false },
  { id: 'rockStream', pos: [5.9, 0.78, 10.4], yaw: -1.2, group: 'ground', roost: false }
];
const ANCHOR_BY_ID = Object.fromEntries(ANCHORS.map(a => [a.id, a]));

// Starting flock, spread over the hero views.
const FLOCK_DESKTOP = [
  ['hwamei', 'pavApex'], ['hwamei', 'mapleB'], ['hwamei', 'lanternStone'],
  ['uguisu', 'signTop'], ['uguisu', 'eaveFL'], ['uguisu', 'bridgeNewelR'], ['uguisu', 'bridgeRailMidR'],
  ['mejiro', 'eaveFR'], ['mejiro', 'eaveBL'], ['mejiro', 'bridgeNewelL'], ['mejiro', 'bridgeRailMidL'],
  ['mejiro', 'lanternL'], ['mejiro', 'mapleA'], ['mejiro', 'snowFront']
];
const FLOCK_MOBILE = [
  ['hwamei', 'pavApex'], ['hwamei', 'signTop'], ['uguisu', 'eaveFL'], ['uguisu', 'bridgeNewelR'],
  ['mejiro', 'eaveFR'], ['mejiro', 'bridgeNewelL'], ['mejiro', 'lanternL']
];
// Birds that swoop in from beyond the frame when the flock first arrives (screen -> perch).
const ARRIVAL = [
  { sp: 'hwamei', anchor: 'pavApex', from: [-8.2, 6.4, 21.5], delay: 0, dur: 1.65, lift: 0.55 },
  { sp: 'uguisu', anchor: 'bridgeNewelR', from: [9.0, 4.7, 21.0], delay: 360, dur: 1.35, lift: 0.8 },
  { sp: 'mejiro', anchor: 'eaveFL', from: [-4.8, 4.4, 21.0], delay: 720, dur: 1.2, lift: 0.7 }
];

const ACTIVITY = { morning: 1.0, sunset: 0.85, bluehour: 0.42, night: 0.07, blizzard: 0.1 };
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smoothstep01 = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = arr => arr[Math.floor(Math.random() * arr.length)];

// ---------------------------------------------------------------- wing fan ----
function wingTexture(sp) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 160);
  // wing arm (leading edge) runs along x from shoulder (0) to tip (256), chord along y
  const grd = x.createLinearGradient(0, 0, 256, 0);
  grd.addColorStop(0, sp.wing.base); grd.addColorStop(0.62, sp.wing.base); grd.addColorStop(1, sp.wing.dark);
  x.fillStyle = grd;
  x.beginPath();
  x.moveTo(6, 62); x.quadraticCurveTo(70, 22, 168, 30); x.quadraticCurveTo(232, 42, 250, 74);
  // primaries: finger-like feather tips fanning back
  const n = 8;
  for (let i = n; i >= 0; i--) {
    const t = i / n;                                   // 0 = body, 1 = wingtip
    const fx = 246 - t * 88, fy = 74 + t * 40 + Math.sin(i * 1.7) * 8;
    const len = 30 + 46 * Math.pow(1 - t * 0.55, 1.2);
    x.lineTo(fx, fy + len * 0.72);
    x.quadraticCurveTo(fx - 10, fy + len, fx - 22, fy + len * 0.86);
  }
  x.quadraticCurveTo(96, 150, 46, 138); x.quadraticCurveTo(14, 118, 6, 62); x.closePath(); x.fill();
  // feather rows
  x.lineCap = 'round';
  for (let r = 0; r < 3; r++) {
    const yy = 58 + r * 22;
    x.strokeStyle = 'rgba(30,20,10,' + (0.34 - r * 0.06) + ')'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(26, yy); x.quadraticCurveTo(120, yy - 16 + r * 10, 216 - r * 22, yy + 6 + r * 8); x.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const fx = 248 - t * 92, fy = 76 + t * 34;
    x.strokeStyle = 'rgba(24,16,8,.42)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(fx - 30, fy - 8); x.lineTo(fx + 4, fy + 46 - t * 12); x.stroke();
    x.strokeStyle = sp.wing.tip + 'aa'; x.lineWidth = 2.2;
    x.beginPath(); x.moveTo(fx - 4, fy - 2); x.lineTo(fx - 6, fy + 28); x.stroke();
  }
  // wing bar & covert highlight
  x.strokeStyle = sp.wing.bar; x.globalAlpha = 0.75; x.lineWidth = 9;
  x.beginPath(); x.moveTo(46, 78); x.quadraticCurveTo(118, 50, 196, 62); x.stroke(); x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}

// Procedural draw: canvas texture for wings per species
const WING_TEX = {};

function makeWing(spKey) {
  const sp = SPECIES[spKey];
  if (!WING_TEX[spKey]) WING_TEX[spKey] = wingTexture(sp);
  const geo = new THREE.PlaneGeometry(0.150, 0.092, 4, 1);
  geo.translate(0.075, 0, 0);                         // pivot at shoulder
  // bend the wing slightly upward (dihedral) & sweep back
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + x * x * 1.1); p.setZ(i, p.getZ(i) - x * 0.16); }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    map: WING_TEX[spKey], alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.86, metalness: 0,
    envMapIntensity: 0.3, transparent: false, color: 0xffffff
  });
  const m = new THREE.Mesh(geo, mat); m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false;
  return m;
}

export function createBirds({ scene, camera, canvas, snowInteract, showToast, isMobile = false, getBlocked, onFlockReady }) {
  const loader = new GLTFLoader();
  const birds = [];
  const models = {};                      // species -> { scene, animations }
  const occupied = new Map();             // anchorId -> bird
  let ready = false, flockDef = isMobile ? FLOCK_MOBILE : FLOCK_DESKTOP;
  let actx = null, audioBuffers = {}, audioReady = false;
  let activity = 0.85, lastTapHint = 0, debugActivity = null, simT = 0, frozen = false;
  // ------------------------------------------------------------------ audio --
  function ensureAudio() {
    if (!actx) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); } catch (e) { } }
    if (actx && actx.state === 'suspended') { actx.resume().catch(() => { }); }
  }
  addEventListener('pointerdown', ensureAudio, { capture: true, passive: true });
  addEventListener('keydown', ensureAudio, { capture: true });
  function decodeCalls(calls) {
    ensureAudio(); if (!actx || !calls) return;
    for (const [name, buf] of Object.entries(calls)) {
      try { actx.decodeAudioData(buf.slice(0), b => { audioBuffers[name] = b; audioReady = true; }, () => { }); } catch (e) { }
    }
  }
  function screenAudio(pos, baseGain) {
    _v.copy(pos).project(camera);
    const pan = clamp(_v.x * 0.85, -0.9, 0.9);
    const d = camera.position.distanceTo(pos);
    const att = 1 / (1 + d * 0.07);
    return { pan, gain: clamp(baseGain * att * (0.55 + 0.45 * clamp(activity, 0.2, 1)), 0.012, 0.9) };
  }
  function playCall(name, pos, rate, gain, when = 0) {
    if (!actx || !audioBuffers[name]) return 0;
    const a = screenAudio(pos, gain);
    const src = actx.createBufferSource(); src.buffer = audioBuffers[name]; src.playbackRate.value = rate;
    const g = actx.createGain(); g.gain.value = a.gain;
    let tail = src;
    if (actx.createStereoPanner) { const p = actx.createStereoPanner(); p.pan.value = a.pan; src.connect(p); tail = p; }
    tail.connect(g); g.connect(actx.destination);
    try { src.start(actx.currentTime + when); } catch (e) { }
    return audioBuffers[name].duration / rate;
  }
  // short flutter of wings (filtered noise ticks) — synthesized, no asset
  function flapSound(pos, strength = 1, seconds = 0.45) {
    if (!actx) return;
    try {
      const a = screenAudio(pos, 0.3 * strength);
      const n = Math.floor(actx.sampleRate * 0.05), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6);
      const t0 = actx.currentTime, ticks = Math.max(2, Math.round(seconds / 0.055));
      for (let k = 0; k < ticks; k++) {
        const s = actx.createBufferSource(); s.buffer = buf; s.playbackRate.value = 0.75 + Math.random() * 0.4;
        const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 500; f.Q.value = 0.9;
        const g = actx.createGain(); g.gain.value = a.gain * (0.5 + 0.5 * Math.sin((k / ticks) * Math.PI));
        s.connect(f); f.connect(g); g.connect(actx.destination); s.start(t0 + k * 0.055 + Math.random() * 0.012);
      }
    } catch (e) { }
  }
  // ------------------------------------------------------------- model load ---
  function buildBird(spKey, anchor) {
    const sp = SPECIES[spKey], mdl = models[spKey];
    const obj = skeletonClone(mdl.scene);
    obj.traverse(o => { if (o.isMesh || o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; if (o.material) { o.material.envMapIntensity = 0.35; o.material.roughness = Math.max(0.72, o.material.roughness ?? 0.8); } } });
    const scale = sp.scale;
    obj.scale.setScalar(scale);
    obj.rotation.order = 'YXZ';
    // shoulders: base model is 0.14 m tall, chest ~0.085 m, slightly forward
    const wingR = makeWing(spKey), wingL = makeWing(spKey);
    wingL.scale.x = -1;
    const wings = new THREE.Group();
    wingR.position.set(0.020, 0.084, -0.002); wingL.position.set(-0.020, 0.084, -0.002);
    wings.add(wingR, wingL); wings.visible = false; obj.add(wings);
    scene.add(obj);
    const mixer = new THREE.AnimationMixer(obj);
    const actions = {};
    for (const clip of mdl.animations) { const a = mixer.clipAction(clip); actions[clip.name] = a; }
    for (const k of ['Idle', 'LookAround', 'Eat']) if (actions[k]) { actions[k].setLoop(THREE.LoopRepeat, Infinity); }
    if (actions.Call) { actions.Call.setLoop(THREE.LoopOnce, 1); actions.Call.clampWhenFinished = true; }
    if (actions.Jump) { actions.Jump.setLoop(THREE.LoopOnce, 1); actions.Jump.clampWhenFinished = true; }
    const b = {
      sp: spKey, obj, mixer, actions, wings, wingR, wingL, current: null,
      anchor: null, mode: 'perch', flight: null, yaw: anchor.yaw, pitch: 0, roll: 0,
      callUntil: 0, nextCall: rnd(2, 9), nextMove: rnd(6, 18), flapPhase: Math.random() * 6.28, seed: Math.random() * 10,
      perching: 0, scale: scale, homeGroup: anchor.group, alarmAt: 0
    };
    setPerch(b, anchor, true);
    birds.push(b);
    return b;
  }
  function playAction(b, name, fade = 0.28) {
    const a = b.actions[name]; if (!a) return null;
    if (b.current === a) return a;
    a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (b.current) b.current.crossFadeTo(a, fade, false);
    b.current = a;
    return a;
  }
  function setPerch(b, anchor, snap = false) {
    if (b.anchor) occupied.delete(b.anchor.id);
    b.anchor = anchor; occupied.set(anchor.id, b);
    b.mode = 'perch';
    const p = anchor.pos;
    b.obj.position.set(p[0], p[1], p[2]);
    b.yaw = anchor.yaw + rnd(-0.28, 0.28);
    b.pitch = 0; b.roll = 0;
    b.obj.rotation.set(0, b.yaw, 0);
    b.wings.visible = false;
    b.perching = 0;
    playAction(b, Math.random() < 0.55 ? 'Idle' : (Math.random() < 0.5 ? 'LookAround' : 'Eat'), 0.2);
    b.nextCall = simT + rnd(1.2, 5.5) / Math.max(0.25, activity);
    b.nextMove = simT + rnd(6, 16) / Math.max(0.3, activity);
    if (!snap) b.mixer.update(0);
  }
  function freeAnchorFor(b, fromPos, avoidGroup, minD = 2.2, maxD = 12, roostOnly = false) {
    const cands = [];
    for (const a of ANCHORS) {
      if (occupied.has(a.id)) continue;
      if (avoidGroup && a.group === avoidGroup) continue;
      if (roostOnly && !a.roost) continue;
      const dx = a.pos[0] - fromPos.x, dy = a.pos[1] - fromPos.y, dz = a.pos[2] - fromPos.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < minD || d > maxD) continue;
      cands.push({ a, d });
    }
    if (!cands.length) return null;
    // prefer a mix of nearby & varied perches
    cands.sort((p, q) => p.d + Math.random() * 4 - (q.d + Math.random() * 4));
    return cands.find(c => c.d < 7)?.a || cands[0].a;
  }
  // ------------------------------------------------------------------ flight --
  function startFlight(b, toAnchor, opts = {}) {
    if (!toAnchor || toAnchor === b.anchor) return false;
    if (b.anchor) occupied.delete(b.anchor.id);
    const p0 = b.obj.position.clone();
    const p2 = new THREE.Vector3(...toAnchor.pos);
    const dist = p0.distanceTo(p2);
    const lift = opts.lift ?? clamp(0.55 + dist * 0.1, 0.55, 1.9);
    const p1 = p0.clone().add(p2).multiplyScalar(0.5); p1.y = Math.max(p0.y, p2.y) + lift;
    const dur = opts.dur ?? clamp(dist / 6.2, 0.55, 1.9) * rnd(0.92, 1.1);
    b.mode = 'fly';
    b.flight = { p0, p1, p2, t: 0, dur, to: toAnchor, startle: !!opts.startle, quick: !!opts.quick };
    b.wings.visible = true;
    b.current && b.current.fadeOut(0.12); b.current = null;
    if (b.anchor) b.anchor = null;
    playAction(b, 'Jump', 0.05); if (b.actions.Jump) { b.actions.Jump.timeScale = opts.quick ? 1.6 : 1.25; }
    flapSound(p0, opts.startle ? 1.25 : 0.8, opts.startle ? 0.55 : 0.32);
    return true;
  }
  function finishFlight(b) {
    const to = b.flight.to;
    b.flight = null;
    setPerch(b, to, false);
  }
  // ------------------------------------------------------------------- calls --
  function doCall(b, opts = {}) {
    if (b.mode !== 'perch') return;
    const sp = SPECIES[b.sp];
    const a = playAction(b, 'Call', 0.12);
    if (a) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); }
    b.callUntil = simT + sp.callLen * rnd(0.85, 1.05);
    const clip = opts.clip || pickOne(sp.callClips);
    const rate = opts.rate || rnd(sp.callRate[0], sp.callRate[1]);
    playCall(clip, b.obj.position, rate, sp.callGain * (opts.gain ?? 1), opts.when ?? 0);
    b.nextCall = simT + (opts.cooldown ?? rnd(5, 15)) / Math.max(0.35, activity);
  }
  function endCallIfDone(b) {
    if (b.mode === 'perch' && b.callUntil && simT > b.callUntil) {
      b.callUntil = 0;
      playAction(b, Math.random() < 0.5 ? 'Idle' : 'LookAround', 0.25);
    }
  }
  // ---------------------------------------------------------------- startle ----
  function birdsInRadius(x, y, z, radius) {
    return birds.filter(b => b.obj.position.distanceTo(_v2.set(x, y, z)) <= radius);
  }
  // startle birds around a world point (tap on branch / bird / 应签 action)
  function startle(x, y, z, radius = 3.2, opts = {}) {
    if (!ready) return 0;
    const list = birdsInRadius(x, y, z, radius).sort((a, b) => a.obj.position.distanceTo(_v2.set(x, y, z)) - b.obj.position.distanceTo(_v2.set(x, y, z))).slice(0, 4);
    let moved = 0, alarmed = false;
    for (const b of list) {
      const pos = b.obj.position.clone();
      if (b.mode === 'perch') {
        let to = null;
        for (let k = 0; k < 4 && !to; k++) to = freeAnchorFor(b, pos, b.anchor ? b.anchor.group : null, 3.5, 14);
        if (!to) to = freeAnchorFor(b, pos, null, 2.5, 18);
        if (to) {
          const delay = moved * rnd(40, 110) + rnd(0, 50);
          setTimeout(() => { if (b.mode === 'perch' && ready) { if (snowInteract) snowInteract.burst(pos.x, pos.y, pos.z, 5, { radius: 0.22, up: 0.12, speed: 0.24, lift: 0.24, life: 1.2, size: 0.06 }); startFlight(b, to, { startle: true, quick: true }); } }, delay);
          moved++;
        }
      } else if (b.mode === 'fly' && b.flight && !opts.noRetarget) {
        // already airborne: nudge it to land further away
        const to = freeAnchorFor(b, pos, null, 4, 16);
        if (to) { b.flight.to = to; b.flight.p2.set(...to.pos); b.flight.p1.y += 0.35; moved++; }
      }
      if (!alarmed && b.sp !== 'mejiro') {
        alarmed = true;
        playCall('call_chatter', pos, b.sp === 'hwamei' ? 1.0 : 1.26, 0.66, 0.03);
        if (b.mode === 'perch') setTimeout(() => { if (b.mode === 'perch' && b.actions.Call) doCall(b, { clip: 'call_chatter', rate: b.sp === 'hwamei' ? 1.0 : 1.25, gain: 0.001, cooldown: rnd(6, 12) }); }, 40);
      }
    }
    if (moved && showToast && opts.toast !== false) {
      const now = performance.now(); if (now - lastTapHint > 4500) { lastTapHint = now; showToast('枝头惊鸟 · 扑翅抖落一树雪'); }
    }
    return moved;
  }
  // 应签 hook: actions used by sign_fx programs
  function signAction(kind, arg) {
    if (!ready) return;
    if (kind === 'scatter') {
      const regions = {
        maple: [-7.0, 5.6, -1.0, 6.5], pav: [3.1, 2.8, 16.6, 6.0], bridge: [0, 1.8, 11.6, 6.0],
        lantern: [-5.8, 3.3, -0.6, 5.5], temple: [0, 9.6, -11.8, 7.0], pagoda: [-17.2, 15.5, -20.8, 7.0], all: [0, 3, 8, 60]
      };
      const r = regions[arg] || regions.all;
      startle(r[0], r[1], r[2], r[3], { toast: false });
    } else if (kind === 'sing') {
      const n = Math.min(birds.length, Number(arg) || 3);
      const order = birds.slice().sort(() => Math.random() - 0.5).slice(0, n);
      order.forEach((b, i) => {
        if (b.mode !== 'perch') return;
        setTimeout(() => { if (b.mode === 'perch' && ready) { if (b.sp === 'hwamei' || b.sp === 'uguisu') doCall(b, { gain: 1.1, cooldown: rnd(4, 9), when: 0 }); else playCall('call_whistle', b.obj.position, rnd(1.38, 1.55), 0.34, 0); } }, 80 + i * rnd(140, 320));
      });
    } else if (kind === 'alight') {
      const regionAnchors = ANCHORS.filter(a => a.group === (arg === 'all' ? null : arg) || arg === 'all');
      for (const b of birds) {
        if (b.mode !== 'perch') continue;
        if (b.anchor && regionAnchors.some(a => a.id === b.anchor.id)) continue;
        const to = regionAnchors.filter(a => !occupied.has(a.id)).sort(() => Math.random() - 0.5)[0];
        if (to) { const pos = b.obj.position.clone(); setTimeout(() => { if (b.mode === 'perch' && ready) startFlight(b, to, { quick: true }); }, rnd(100, 800)); if (snowInteract) snowInteract.burst(pos.x, pos.y, pos.z, 4, { radius: 0.2, up: 0.1, speed: 0.2, lift: 0.2, life: 1.1, size: 0.055 }); }
      }
    }
  }
  // ------------------------------------------------------------------ update --
  function update(dt, t, weather = {}, mood = 'sunset') {
    if (!ready) return;
    if (frozen) { for (const b of birds) b.mixer.update(dt); return; }
    const target = debugActivity != null ? debugActivity : (ACTIVITY[mood] ?? 0.8);
    activity += (target - activity) * Math.min(1, dt * 0.8);
    simT += dt;
    const ns = simT;
    for (const b of birds) {
      if (b.mode === 'fly' && b.flight) {
        const f = b.flight; f.t += dt;
        const k = Math.min(1, f.t / f.dur);
        const s = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const u = 1 - s;
        _v.set(u * u * f.p0.x + 2 * u * s * f.p1.x + s * s * f.p2.x, u * u * f.p0.y + 2 * u * s * f.p1.y + s * s * f.p2.y, u * u * f.p0.z + 2 * u * s * f.p1.z + s * s * f.p2.z);
        // tangent for heading & pitch
        _v2.set(2 * u * (f.p1.x - f.p0.x) + 2 * s * (f.p2.x - f.p1.x), 2 * u * (f.p1.y - f.p0.y) + 2 * s * (f.p2.y - f.p1.y), 2 * u * (f.p1.z - f.p0.z) + 2 * s * (f.p2.z - f.p1.z));
        const horiz = Math.hypot(_v2.x, _v2.z) || 0.001;
        const wantYaw = Math.atan2(_v2.x, _v2.z);
        let dy = wantYaw - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        b.yaw += dy * Math.min(1, dt * 10);
        const climb = clamp(Math.atan2(_v2.y, horiz), -0.5, 0.55);
        // nose-up while climbing, then flare (nose-up) in the last fifth before landing
        const flare = k > 0.78 ? (1 - smoothstep01((k - 0.78) / 0.22)) * 0 : 0;
        const pitchT = k > 0.8 ? -0.34 * clamp((k - 0.8) / 0.14, 0, 1) + (-climb * 0.72) * (1 - clamp((k - 0.8) / 0.14, 0, 1)) : -climb * 0.72;
        b.pitch += (pitchT - b.pitch) * Math.min(1, dt * 7);
        const turn = clamp(dy * 2.2, -0.6, 0.6);
        b.roll += (turn - b.roll) * Math.min(1, dt * 5);
        b.obj.position.copy(_v);
        b.obj.rotation.set(b.pitch, b.yaw, b.roll);
        // wing flap: fast climbing flutter, brief glide over the crest, flare on landing
        const glide = clamp(Math.sin(clamp((k - 0.42) / 0.26, 0, 1) * Math.PI), 0, 1) * 0.55;
        const freq = (12.5 + (b.sp === 'mejiro' ? 3.2 : 0)) * (0.9 + (1 - glide) * 0.28);
        b.flapPhase += dt * freq * Math.PI * 2;
        const amp = 0.92 * (1 - glide) + 0.12;
        const flap = Math.sin(b.flapPhase) * amp + 0.12;
        b.wingR.rotation.z = flap; b.wingL.rotation.z = -flap;
        b.wingR.rotation.y = -0.08 * (1 - flap); b.wingL.rotation.y = 0.08 * (1 - flap);
        // tail/body bob with the strokes
        b.wings.position.y = Math.sin(b.flapPhase + 1.2) * 0.005;
        if (k >= 1) finishFlight(b);
        continue;
      }
      // perched
      endCallIfDone(b);
      if (activity > 0.55 && ns > b.nextMove) {
        b.nextMove = ns + rnd(7, 20) / Math.max(0.4, activity);
        const pos = b.obj.position;
        // hop to a nearby perch in the same group, or a short dart to another perch
        const to = freeAnchorFor(b, pos, null, 1.6, 9);
        if (to) startFlight(b, to, { quick: true });
      } else if (activity < 0.28 && ns > b.nextMove) {
        // dusk / storm: slip under shelter (roost anchors) one by one
        b.nextMove = ns + rnd(5, 12);
        if (b.anchor && !b.anchor.roost) { const to = freeAnchorFor(b, b.obj.position, null, 2.0, 26, true); if (to) startFlight(b, to, {}); }
      }
      if (ns > b.nextCall && b.mode === 'perch' && b.callUntil === 0) {
        if (activity < 0.25) { b.nextCall = ns + rnd(16, 34); }
        else { doCall(b, {}); }
      }
      // tiny idle life: subtle breathing sway while perched
      b.obj.rotation.set(0, b.yaw + Math.sin(t * 0.4 + b.seed) * 0.035, 0);
    }
    for (const b of birds) b.mixer.update(dt);
  }
  // --------------------------------------------------------------- picking -----
  function pick(clientX, clientY) {
    if (!ready) return null;
    const rect = canvas.getBoundingClientRect();
    let best = null, bestD = 1e9;
    for (const b of birds) {
      if (b.mode !== 'perch') continue;
      _v.copy(b.obj.position); _v.y += 0.08 * b.scale;
      _v.project(camera); if (_v.z > 1 || _v.z < -1) continue;
      const sx = (_v.x * 0.5 + 0.5) * rect.width, sy = (-_v.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(clientX - rect.left - sx, clientY - rect.top - sy);
      const hit = isMobile ? 34 : 26;
      if (d < hit && d < bestD) { bestD = d; best = b; }
    }
    return best;
  }
  // tap handling (bird click) — taps on branches are forwarded by snow_interact
  let tapId = null, tapX = 0, tapY = 0, tapT = 0;
  canvas.addEventListener('pointerdown', e => {
    if (!ready || (getBlocked && getBlocked())) return;
    tapId = e.pointerId; tapX = e.clientX; tapY = e.clientY; tapT = performance.now();
  }, { passive: true });
  canvas.addEventListener('pointerup', e => {
    if (!ready || tapId !== e.pointerId) { tapId = null; return; }
    const moved = Math.hypot(e.clientX - tapX, e.clientY - tapY), dtm = performance.now() - tapT;
    tapId = null;
    if (moved > 9 || dtm > 420) return;
    if (getBlocked && getBlocked()) return;
    const b = pick(e.clientX, e.clientY);
    if (b) { const p = b.obj.position; startle(p.x, p.y, p.z, 2.8); }
  }, { passive: true });
  canvas.addEventListener('pointercancel', () => { tapId = null; }, { passive: true });

  // ------------------------------------------------------------------- load ----
  // data = { glbs: { species: ArrayBuffer }, calls: { name: ArrayBuffer } }
  function load(data) {
    if (ready || !data) return;
    decodeCalls(data.calls || {});
    const keys = Object.keys(SPECIES);
    let pending = keys.length;
    for (const key of keys) {
      const buf = data.glbs && data.glbs[key]; if (!buf) { pending--; continue; }
      loader.parse(buf, '', gltf => {
        models[key] = { scene: gltf.scene, animations: gltf.animations || [] };
        if (--pending === 0) initFlock();
      }, err => { console.warn('bird model failed', key, err); if (--pending === 0) initFlock(); });
    }
  }
  function initFlock() {
    for (const [sp, anchorId] of flockDef) {
      if (!models[sp]) { console.warn('bird model missing', sp); continue; }
      const anchor = ANCHOR_BY_ID[anchorId]; if (!anchor || occupied.has(anchorId)) continue;
      buildBird(sp, anchor);
    }
    ready = birds.length > 0;
    if (!ready) return;
    // a short welcome fly-in: the flock sweeps across the courtyard and lands on its perches
    for (const step of ARRIVAL) {
      const b = birds.find(x => x.sp === step.sp && x.anchor && x.anchor.id === step.anchor);
      const to = ANCHOR_BY_ID[step.anchor];
      if (!b || !to) continue;
      setTimeout(() => {
        if (b.mode !== 'perch' || !b.anchor || b.anchor.id !== step.anchor) return;
        occupied.delete(b.anchor.id); b.anchor = null;
        b.obj.position.set(step.from[0], step.from[1], step.from[2]);
        startFlight(b, to, { quick: false, dur: step.dur, lift: step.lift });
        setTimeout(() => { if (b.mode === 'perch' && b.anchor && b.anchor.id === step.anchor) doCall(b, { gain: 1.15, cooldown: rnd(4, 9) }); }, step.delay + step.dur * 1000 + 260);
      }, 950 + step.delay);
    }
    if (onFlockReady) setTimeout(() => onFlockReady(birds.length), 900);
  }
  // pick a well-framed perched bird for the 林鸟三友 hotspot / close-up
  let spot = null;
  function inFrame(b, marginX, marginY) {
    if (b.mode !== 'perch') return false;
    _v.copy(b.obj.position); _v.y += 0.1 * b.scale; _v.project(camera);
    return _v.z < 1 && _v.z > -1 && Math.abs(_v.x) < marginX && Math.abs(_v.y) < marginY;
  }
  function spotlight() {
    if (!ready) return null;
    if (spot && inFrame(spot, 0.9, 0.82)) return spot;
    let best = null, bestScore = 1e9;
    for (const b of birds) {
      if (b.mode !== 'perch' || !b.anchor) continue;
      _v.copy(b.obj.position); _v.y += 0.1 * b.scale; _v.project(camera);
      if (_v.z > 1 || _v.z < -1 || Math.abs(_v.x) > 0.8 || Math.abs(_v.y) > 0.72) continue;
      const grp = b.anchor.group;
      const bonus = grp === 'pav' ? -2.2 : grp === 'bridge' ? -1.4 : 0;
      const score = camera.position.distanceTo(b.obj.position) + bonus + Math.abs(_v.x) * 3.0;
      if (score < bestScore) { bestScore = score; best = b; }
    }
    spot = best;
    return spot;
  }
  function dump() {
    return birds.map(b => ({ sp: b.sp, cn: SPECIES[b.sp].cn, mode: b.mode, anchor: b.anchor ? b.anchor.id : null, pos: b.obj.position.toArray().map(v => +v.toFixed(2)) }));
  }
  return {
    load, update, startle, signAction, pick, dump, spotlight,
    get ready() { return ready; }, get count() { return birds.length; },
    get activity() { return activity; }, set debugActivity(v) { debugActivity = v; },
    get flockDef() { return flockDef; }, get speciesInfo() { return SPECIES; },
    debugFreeze: v => { frozen = !!v; },
    debugSetFlightT: (sp, k) => { const b = birds.find(x => x.sp === sp && x.mode === 'fly' && x.flight); if (!b) return false; b.flight.t = b.flight.dur * clamp(k, 0, 0.98); return true; },
    debugSetFlying: (sp, toId) => { const b = birds.find(x => x.sp === sp && x.mode === 'perch'); const a = ANCHOR_BY_ID[toId]; return b && a ? startFlight(b, a, {}) : false; },
    getAll: () => birds
  };
}
