// ---------------------------------------------------------------------------
// Koi school — CC0 rigged koi (mint.gg "Koi Fish": 18,828 tris, 6-bone armature,
// 8 baked clips). Each fish is a SkeletonUtils clone with a colour-variant atlas.
//   * calm orbit      : each fish circles its own pool patch
//   * fright / dart   : water ripples or a poke make nearby fish bolt & dive
//   * feed (B)        : a pinch of pellets dropped on the surface draws the
//                       nearest fish in; they crowd, circle & nibble the bait
//   * follow (B)      : a slow finger trail on the water makes a few fish tag
//                       along shyly, keeping just outside the fingertip
//   * rise (B)        : a snowflake dimpling the stream tempts a calm fish up
//                       to the surface to inspect it, then it sinks back
// ---------------------------------------------------------------------------
import * as THREE from './vendor_three.js';
const cloneSkeleton = THREE.skeletonClone;

const WATER_SURFACE_Y = -0.128;
const KOI_HEIGHT = 0.365;      // asset height at scale 1 (metres, Y up)
const KOI_LENGTH = 0.6;        // asset nose-to-tail at scale 1

export function createKoiSchool({ scene, streamCenterZ, getLowQuality, isMobile, anisotropy = 2, camera, canvas, onRipple }) {
  const group = new THREE.Group();
  group.name = 'Koi school beneath the snow bridge';
  scene.add(group);

  const list = [];
  const VARIANTS = ['kohaku', 'hi', 'ogon'];
  const VARIANT_FOR = { kohaku: 'kohaku', tancho: 'hi', sanke: 'kohaku', showa: 'hi', ogon: 'ogon', verm: 'hi' };
  // Pool / meander orbits measured against streamCenterZ(x): cx, rx, rz in metres, speed in rad/s.
  const CONFIGS = [
    { cx: -5.4, rx: 1.75, rz: 0.60, speed: 0.32, phase: 0.0, L: 0.60, kind: 'kohaku' },
    { cx: -6.5, rx: 1.20, rz: 0.76, speed: -0.27, phase: 1.7, L: 0.50, kind: 'tancho' },
    { cx: -4.2, rx: 1.35, rz: 0.54, speed: 0.30, phase: 3.1, L: 0.54, kind: 'ogon' },
    { cx: -7.4, rx: 0.95, rz: 0.80, speed: -0.33, phase: 0.7, L: 0.44, kind: 'showa' },
    { cx: 4.2, rx: 1.85, rz: 0.58, speed: 0.30, phase: 0.4, L: 0.58, kind: 'kohaku' },
    { cx: 5.6, rx: 1.25, rz: 0.78, speed: -0.28, phase: 2.2, L: 0.52, kind: 'tancho' },
    { cx: 6.9, rx: 0.95, rz: 0.54, speed: 0.34, phase: 4.0, L: 0.48, kind: 'ogon' },
    { cx: 3.1, rx: 1.05, rz: 0.72, speed: -0.35, phase: 5.1, L: 0.42, kind: 'sanke' },
    { cx: 8.5, rx: 0.92, rz: 0.60, speed: 0.27, phase: 1.0, L: 0.46, kind: 'showa' },
    { cx: -3.15, rx: 0.72, rz: 0.60, speed: 0.31, phase: 2.9, L: 0.40, kind: 'sanke' },
    { cx: 9.8, rx: 0.76, rz: 0.54, speed: -0.30, phase: 3.7, L: 0.44, kind: 'kohaku' },
    { cx: -9.4, rx: 0.96, rz: 0.58, speed: 0.26, phase: 5.5, L: 0.45, kind: 'sanke' }
  ];

  let sourceScene = null, baseMaterial = null, clips = null, built = false;
  const textures = {};
  const texLoader = new THREE.TextureLoader();

  function load(gltf) {
    if (built) return;
    sourceScene = gltf.scene;
    clips = {};
    for (const clip of gltf.animations) clips[clip.name] = clip;
    gltf.scene.traverse(o => { if (o.isSkinnedMesh && !baseMaterial) baseMaterial = o.material; });
    if (!baseMaterial || !clips.Swim || !clips.SwimFast) { console.warn('koi asset missing rig/clips'); return; }
    for (const v of VARIANTS) {
      const t = texLoader.load(`./assets/koi/koi_${v}.jpg`);
      t.flipY = false;                       // glTF UV convention
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = anisotropy;
      textures[v] = t;
    }
    build();
  }

  function build() {
    if (built || !sourceScene) return;
    built = true;
    const count = getLowQuality() ? (isMobile ? 7 : 8) : CONFIGS.length;
    CONFIGS.slice(0, count).forEach((cfg, idx) => {
      const obj = cloneSkeleton(sourceScene);
      let skinned = null;
      obj.traverse(o => {
        if (o.isSkinnedMesh || o.isMesh) {
          o.frustumCulled = false;
          o.castShadow = false;
          o.receiveShadow = false;
          const mat = baseMaterial.clone();
          const variant = VARIANT_FOR[cfg.kind] || 'kohaku';
          if (textures[variant]) mat.map = textures[variant];
          mat.metalness = 0.0;                 // let the ORM roughness drive gloss only
          mat.envMapIntensity = 0.85;
          if (mat.normalScale) mat.normalScale.set(1.2, 1.2);
          mat.side = THREE.FrontSide;
          o.material = mat;
          if (o.isSkinnedMesh) skinned = o;
        }
      });
      const scale = cfg.L * 1.85;
      obj.scale.setScalar(scale);
      const cz = streamCenterZ(cfg.cx);
      obj.position.set(cfg.cx, WATER_SURFACE_Y - KOI_HEIGHT * scale - 0.055, cz);
      group.add(obj);

      const mixer = new THREE.AnimationMixer(obj);
      const swim = mixer.clipAction(clips.Swim);
      const fast = mixer.clipAction(clips.SwimFast);
      swim.play(); fast.play();
      swim.time = Math.random() * 0.76; fast.time = swim.time;
      swim.timeScale = 0.92 + Math.abs(cfg.speed) * 0.7;
      fast.timeScale = 1.3;
      swim.weight = 1; fast.weight = 0;

      list.push({
        ...cfg, idx, cz, obj, mixer, swim, fast, skinned, scale,
        ang: cfg.phase, x: cfg.cx, z: cz, px: NaN, pz: NaN, vx: 0, vz: 0,
        yaw: Math.atan2(cfg.speed * cfg.rz, -cfg.speed * cfg.rx), lean: 0,
        alert: 0, dx: 0, dz: 0, dirX: 0, dirZ: 1, bob: Math.random() * 6.283,
        attract: null, excite: 0, rise: 0
      });
    });
  }

  // ---- interaction state -----------------------------------------------------
  let simT = 0;
  let baits = [];                         // { x, z, until, ripT }
  const PELLET_N = 12;
  const pelletLive = new Array(PELLET_N).fill(null);
  let pellets = null, pelletCursor = 0;
  const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pv = new THREE.Vector3(), _ps = new THREE.Vector3();
  function ensurePellets() {
    if (pellets) return;
    const geo = new THREE.SphereGeometry(0.014, 6, 4);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8f5a2b, roughness: 0.86, metalness: 0, emissive: 0x2a1405, emissiveIntensity: 0.3, envMapIntensity: 0.3 });
    pellets = new THREE.InstancedMesh(geo, mat, PELLET_N);
    pellets.frustumCulled = false; pellets.castShadow = false; pellets.receiveShadow = false; pellets.visible = false;
    pellets.name = 'Koi pellets';
    for (let i = 0; i < PELLET_N; i++) { _pm.makeScale(0, 0, 0); pellets.setMatrixAt(i, _pm); }
    pellets.instanceMatrix.needsUpdate = true;
    group.add(pellets);
  }
  function spawnPellet(x, z) {
    ensurePellets();
    const i = pelletCursor; pelletCursor = (pelletCursor + 1) % PELLET_N;
    pelletLive[i] = { x, z, vx: (Math.random() - 0.5) * 0.05, vz: (Math.random() - 0.5) * 0.035, life: 9.5 + Math.random() * 4 };
    pellets.visible = true;
  }
  function nibblePellet(x, z) {
    let bi = -1, bd = 0.22;
    for (let i = 0; i < PELLET_N; i++) {
      const p = pelletLive[i]; if (!p) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi >= 0) pelletLive[bi].life = Math.min(pelletLive[bi].life, 0.14);
  }

  // Give up to maxN nearest fish an "attract" goal (they leave their orbit patch & gather).
  function assignAttract(mode, x, z, opt = {}) {
    const t = simT, reach = opt.reach ?? 6.5, maxN = opt.maxN ?? 5;
    const cands = [];
    for (const k of list) {
      const busyFeed = k.attract && k.attract.until > t && k.attract.mode === 'feed';
      if (mode === 'trail' && busyFeed) continue;
      if (mode === 'rise' && ((k.attract && k.attract.until > t) || k.alert > 0.22)) continue;
      cands.push({ k, d: Math.hypot(k.x - x, k.z - z) + (mode === 'trail' ? Math.random() * 0.35 : 0) });
    }
    cands.sort((a, b) => a.d - b.d);
    let n = 0;
    for (const c of cands) {
      if (n >= maxN) break;
      if (c.d > reach) break;
      if (mode === 'trail' && c.k.attract && c.k.attract.until > t && c.k.attract.mode === 'feed') continue;
      c.k.attract = {
        mode, x, z, until: opt.until ?? (t + 1.2), ring: opt.ring ?? 0.26, spread: opt.spread ?? 0.10, speed: opt.speed ?? 1.0
      };
      n++;
    }
    return n;
  }

  // B1 撒饵: drop a pinch of pellets; nearby koi converge, circle and nibble for ~11 s.
  function feed(x, z) {
    ensurePellets();
    const t = simT;
    baits = baits.filter(b => b.until > t);
    if (baits.length >= 3) baits.shift();
    const bait = { x, z, until: t + 11, ripT: 0.15 };
    baits.push(bait);
    for (let i = 0; i < 6; i++) spawnPellet(x + (Math.random() - 0.5) * 0.36, z + (Math.random() - 0.5) * 0.26);
    assignAttract('feed', x, z, { reach: 8.0, maxN: isMobile ? 4 : 6, until: bait.until, ring: 0.20, spread: 0.14, speed: 1.05 });
    for (const k of list) {
      const d = Math.hypot(k.x - x, k.z - z);
      if (d < 4.2) k.alert = Math.min(0.45, k.alert + 0.08 * (1 - d / 4.2));   // far fish only stir a little
    }
    if (onRipple) onRipple(x, z, 0.030, 0.30, false);
    return true;
  }

  // B2 指尖慢划尾随: the finger trail refreshes a soft target a few fish tag behind, shyly.
  function trail(x, z) {
    const t = simT;
    assignAttract('trail', x, z, { reach: 4.4, maxN: 3, until: t + 0.95, ring: 0.40, spread: 0.09, speed: 0.8 });
    // fish already following just re-aim (keeps the shy offset from the fingertip)
    for (const k of list) {
      if (k.attract && k.attract.mode === 'trail' && Math.hypot(k.x - x, k.z - z) < 4.5) { k.attract.x = x; k.attract.z = z; k.attract.until = t + 0.90; }
    }
  }

  // B3 点鱼惊散: pick the fish under the finger (projected screen distance) and make it bolt.
  const _v3 = new THREE.Vector3(), _v3b = new THREE.Vector3(), _right = new THREE.Vector3();
  function pokeAt(clientX, clientY) {
    if (!camera || !canvas || !list.length) return null;
    const rect = canvas.getBoundingClientRect();
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    let best = null, bestScore = 1e9;
    for (const k of list) {
      const cy = WATER_SURFACE_Y - KOI_HEIGHT * k.scale - 0.03;
      _v3.set(k.x, cy, k.z).project(camera);
      if (_v3.z > 1 || Math.abs(_v3.x) > 1.05 || Math.abs(_v3.y) > 1.05) continue;
      const sx = (_v3.x * 0.5 + 0.5) * rect.width + rect.left, sy = (-_v3.y * 0.5 + 0.5) * rect.height + rect.top;
      // projected radius of roughly half a body length, with a comfortable finger target
      const rw = 0.34 * k.scale;
      _v3b.set(k.x + _right.x * rw, cy + _right.y * rw, k.z + _right.z * rw).project(camera);
      const rpx = Math.max(20, Math.abs(_v3b.x - _v3.x) * 0.5 * rect.width * 1.25);
      const d = Math.hypot(clientX - sx, clientY - sy);
      const score = d / rpx + Math.abs(_v3.z - 0.5) * 0.2;
      if (d < rpx && score < bestScore) { best = k; bestScore = score; }
    }
    if (!best) return null;
    best.attract = null;
    best.alert = 1.0;
    const a = Math.atan2(best.z - best.cz, best.x - best.cx) + (Math.random() - 0.5) * 1.4 + 0.85;
    best.dirX = Math.cos(a); best.dirZ = Math.sin(a) * 0.72;
    // splashes out a little ripple & startles the neighbours slightly
    if (onRipple) onRipple(best.x, best.z, 0.050, 0.30, true);
    for (const o of list) {
      if (o === best) continue;
      const d = Math.hypot(o.x - best.x, o.z - best.z);
      if (d < 1.5) {
        o.alert = Math.min(1, o.alert + 0.45 * (1 - d / 1.5));
        if (o.attract && o.attract.mode !== 'feed') o.attract = null;
        const n = Math.max(0.05, d);
        o.dirX = (o.x - best.x) / n; o.dirZ = (o.z - best.z) / n * 0.8;
      }
    }
    return { x: best.x, z: best.z, idx: best.idx };
  }

  // B4 落雪探水: a snowflake dimple tempts one calm fish up to the surface to peek, then sink.
  function snowDot(x, z) {
    const t = simT;
    let best = null, bd = 3.6;
    for (const k of list) {
      if ((k.attract && k.attract.until > t && k.attract.mode !== 'rise') || k.alert > 0.18) continue;
      const d = Math.hypot(k.x - x, k.z - z);
      if (d < bd) { bd = d; best = k; }
    }
    if (!best) return false;
    best.attract = { mode: 'rise', x, z, until: t + 1.55, ring: 0.06, spread: 0.02, speed: 0.45 };
    if (onRipple) onRipple(x, z, 0.012, 0.11, false);
    return true;
  }

  function update(dt, t, weather) {
    simT = t;
    const now = t;
    if (baits.length) baits = baits.filter(b => b.until > now);
    for (const k of list) {
      const attract = (k.attract && k.attract.until > now) ? k.attract : null;
      if (!attract) k.attract = null;
      const exciteTarget = attract ? (attract.mode === 'feed' ? 1.0 : attract.mode === 'trail' ? 0.65 : 0.45) : 0;
      k.excite += (exciteTarget - k.excite) * Math.min(1, dt * 2.8);
      const wantRise = attract && attract.mode === 'rise' ? 1 : 0;
      k.rise += (wantRise - k.rise) * Math.min(1, dt * (wantRise ? 4.2 : 2.0));
      k.alert = Math.max(0, k.alert - dt * 0.42);
      const ak = Math.min(1, Math.max(0, (k.alert - 0.06) * 1.55));   // dart intensity 0..1
      // orbit advance slows while attending a bait / finger / snowflake
      const orbitRate = attract ? (attract.mode === 'feed' ? 0.12 : 0.24) : (1 + ak * 2.3);
      k.ang += k.speed * dt * orbitRate;
      const bx = k.cx + k.rx * Math.cos(k.ang);
      const bz = k.cz + k.rz * Math.sin(k.ang);
      if (attract) {
        const a = attract;
        const ang = k.idx * 2.399963 + t * a.speed * (a.mode === 'feed' ? 1.15 : 0.55);
        const wob = 0.5 + 0.5 * Math.sin(t * 1.35 + k.idx * 1.9);
        const rad = a.ring + a.spread * wob;
        const tx = a.x + Math.cos(ang) * rad * (a.mode === 'trail' ? 1.0 : 1.25);
        const tz = a.z + Math.sin(ang) * rad * 0.72;
        const f = Math.min(1, dt * (a.mode === 'rise' ? 1.5 : 2.2));
        k.dx += (tx - bx - k.dx) * f;
        k.dz += (tz - bz - k.dz) * f;
      } else if (ak > 0.02) {
        // frightened dart away from the ripple, easing back once calm
        k.dx += k.dirX * dt * (1.1 + 1.2 * ak);
        k.dz += k.dirZ * dt * (1.1 + 1.2 * ak);
      }
      const dl = Math.hypot(k.dx, k.dz);
      const maxDl = attract ? 3.2 : 0.9;
      if (dl > maxDl) { k.dx *= maxDl / dl; k.dz *= maxDl / dl; }
      else if (!attract && ak < 0.05 && dl > 0.0005) { const nd = Math.max(0, dl - dt * 1.25); k.dx *= nd / dl; k.dz *= nd / dl; }
      const x = bx + k.dx, z = bz + k.dz;
      if (!Number.isNaN(k.px)) {
        const ivx = (x - k.px) / Math.max(dt, 0.001), ivz = (z - k.pz) / Math.max(dt, 0.001);
        const f = Math.min(1, dt * 6.5);
        k.vx += (ivx - k.vx) * f; k.vz += (ivz - k.vz) * f;
      }
      k.px = x; k.pz = z; k.x = x; k.z = z;
      if (Math.hypot(k.vx, k.vz) > 0.025) {
        const target = Math.atan2(k.vx, k.vz);
        let d = target - k.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        k.yaw += d * Math.min(1, dt * 5.5);
        k.lean += (d * 0.55 - k.lean) * Math.min(1, dt * 3.5);
      }
      const riseLift = k.rise * 0.094, feedLift = k.excite * 0.022;
      const y = WATER_SURFACE_Y - KOI_HEIGHT * k.scale - 0.055 - 0.060 * ak + riseLift + feedLift + Math.sin(t * 1.0 + k.bob) * (0.013 + 0.014 * k.rise);
      k.obj.position.set(x, y, z);
      k.obj.rotation.set(0, k.yaw, -k.lean * 0.3);
      const fastW = Math.max(ak, k.excite * 0.55);
      k.swim.weight = 1 - fastW;
      k.fast.weight = fastW;
      k.mixer.update(dt * (1 + ak * 0.85 + k.excite * 0.45));
    }
    // nibbling ripples & pellet consumption around live baits
    for (const b of baits) {
      b.ripT -= dt;
      if (b.ripT <= 0) {
        b.ripT = 0.52 + Math.random() * 0.46;
        const px = b.x + (Math.random() - 0.5) * 0.46, pz = b.z + (Math.random() - 0.5) * 0.32;
        nibblePellet(px, pz);
        if (onRipple) onRipple(px, pz, 0.011, 0.10, false);
      }
    }
    // pellets bobbing on the surface
    ensurePellets();
    let alive = 0;
    for (let i = 0; i < PELLET_N; i++) {
      const p = pelletLive[i];
      if (p) {
        p.life -= dt;
        if (p.life <= 0) pelletLive[i] = null;
      }
      if (!pelletLive[i]) { _pm.makeScale(0, 0, 0); pellets.setMatrixAt(i, _pm); continue; }
      const q = pelletLive[i]; alive++;
      q.x += q.vx * dt; q.z += q.vz * dt; q.vx *= Math.exp(-dt * 0.9); q.vz *= Math.exp(-dt * 0.9);
      const sc = Math.min(1, q.life / 0.7) * (0.85 + 0.15 * Math.sin(t * 3.1 + i));
      _pv.set(q.x, WATER_SURFACE_Y + 0.010 + Math.sin(t * 2.4 + i * 1.7) * 0.006, q.z);
      _ps.set(sc, sc * 0.55, sc);
      _pm.compose(_pv, _pq, _ps);
      pellets.setMatrixAt(i, _pm);
    }
    pellets.instanceMatrix.needsUpdate = true;
    pellets.visible = alive > 0;
  }

  // Water disturbance at (x, z): fish inside radius dart away; nearer fish react harder.
  function disturb(x, z, radius, power) {
    for (const k of list) {
      const dx = k.x - x, dz = k.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist < radius) {
        const f = 1 - dist / Math.max(0.001, radius);
        k.alert = Math.min(1, k.alert + 0.30 + f * 0.85 * Math.min(1, power * 14));
        if (k.attract && k.attract.mode !== 'feed') k.attract = null;
        const n = Math.max(0.05, dist);
        k.dirX = dx / n; k.dirZ = dz / n;
      }
    }
  }

  // Auspicious sign revealed: the whole school swirls in a startled circle, then settles
  function celebrate(power = 0.5) {
    for (const k of list) {
      k.alert = Math.min(1, k.alert + 0.22 + power * 0.42);
      k.attract = null;
      const a = Math.atan2(k.z - k.cz, k.x - k.cx) + 0.45;
      k.dirX = Math.cos(a); k.dirZ = Math.sin(a);
    }
  }

  return {
    load, update, disturb, celebrate, feed, trail, pokeAt, snowDot,
    group, get count() { return list.length; }, get fish() { return list; },
    get baits() { return baits.length; }, get pelletsAlive() { return pelletLive.filter(Boolean).length; }
  };
}
