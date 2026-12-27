// ---------------------------------------------------------------------------
// Snowmelt stream — real-time interactive water for the mobile temple scene.
//   * GPU height-field wave equation (ping-pong half-float targets)
//   * refraction of the pre-water scene colour (koi, pebbles, banks, bridge)
//   * equirect sky reflection shared with the sky dome + sun glint, Fresnel
//   * tiling micro-normal cascade for wind ripple / current texture
//   * tap / long-press-drag on the surface feeds gaussian drops that also
//     disturb the koi school and the ambient snowfall dimples.
// ---------------------------------------------------------------------------
import * as THREE from './vendor_three.js';

const WATER_Y = -0.128;
const SIM_DT = 1 / 60;

const VERT = /* glsl */`
  uniform sampler2D uHeight;
  uniform vec2 uOrigin;
  uniform vec2 uSimSize;
  uniform float uDisp;
  varying vec3 vWorld;
  varying vec2 vSimUv;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec2 suv = (wp.xz - uOrigin) / uSimSize;
    float h = texture2D(uHeight, clamp(suv, 0.002, 0.998)).r;
    wp.y += h * uDisp;
    vWorld = wp.xyz;
    vSimUv = suv;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAG = /* glsl */`
  uniform sampler2D uHeight;
  uniform sampler2D uSceneRT;
  uniform sampler2D uReflRT;
  uniform mat4 uReflMatrix;
  uniform float uReflMix;
  uniform sampler2D uSkyTex;
  uniform sampler2D uMicroNormal;
  uniform vec2 uHiTexel;
  uniform vec2 uSimSize;
  uniform vec2 uResolution;
  uniform float uAspect;
  uniform float uTime;
  uniform float uNormalBoost;
  uniform float uRefract;
  uniform float uMicroScale;
  uniform vec2 uFlowA;
  uniform vec2 uFlowB;
  uniform vec3 uWaterTint;
  uniform vec3 uScatter;
  uniform vec3 uSunColor;
  uniform float uSunSpec;
  uniform vec3 uTint;
  uniform float uBright;
  uniform float uSat;
  uniform float uSkyMix;
  uniform vec3 uSkyGlow;
  uniform float uGlowStrength;
  uniform vec3 uFogColor;
  uniform vec3 uSunDir;
  varying vec3 vWorld;
  varying vec2 vSimUv;

  const float PI = 3.14159265359;

  vec3 skyLookup(vec3 dir) {
    float u = atan(dir.x, -dir.z) / 6.28318530718 + 0.5;
    float v = asin(clamp(dir.y, -1.0, 1.0)) / PI + 0.5;
    vec3 tex = texture2D(uSkyTex, vec2(u, clamp(v, 0.545, 0.995))).rgb;
    tex = pow(max(tex, vec3(0.0)), vec3(2.2));
    float lum = dot(tex, vec3(0.2126, 0.7152, 0.0722));
    tex = mix(vec3(lum), tex, uSat);
    vec3 col = tex * uTint * uBright;
    float veil = 1.0 - smoothstep(-0.01, 0.10, dir.y);
    vec3 haze = mix(uFogColor, uSkyGlow * 0.4, 0.3) * (0.72 + 0.28 * uBright);
    col = mix(col, haze, veil * 0.80);
    col = mix(col, uFogColor * (0.85 + 0.30 * uBright), uSkyMix);
    float g = pow(max(dot(dir, uSunDir), 0.0), 56.0) * (1.0 - smoothstep(0.0, 0.24, clamp(dir.y, 0.0, 1.0)));
    col += uSkyGlow * g * uGlowStrength * 0.55;
    return col;
  }

  void main() {
    vec2 uv = clamp(vSimUv, 0.003, 0.997);
    float hC = texture2D(uHeight, uv).r;
    float hL = texture2D(uHeight, uv - vec2(uHiTexel.x, 0.0)).r;
    float hR = texture2D(uHeight, uv + vec2(uHiTexel.x, 0.0)).r;
    float hD = texture2D(uHeight, uv - vec2(0.0, uHiTexel.y)).r;
    float hU = texture2D(uHeight, uv + vec2(0.0, uHiTexel.y)).r;
    float dx = uSimSize.x * uHiTexel.x * 2.0;
    float dz = uSimSize.y * uHiTexel.y * 2.0;
    float gx = (hR - hL) / dx;
    float gz = (hU - hD) / dz;

    // scrolling micro ripple cascade (two decorrelated octaves)
    vec2 mA = texture2D(uMicroNormal, vWorld.xz * uMicroScale + uFlowA * uTime).rg * 2.0 - 1.0;
    vec2 mB = texture2D(uMicroNormal, vWorld.xz * uMicroScale * 1.63 + uFlowB * uTime).rg * 2.0 - 1.0;
    vec2 micro = (mA + mB) * 0.5;

    vec3 N = normalize(vec3(-gx * uNormalBoost - micro.x * 0.09, 1.0, -gz * uNormalBoost - micro.y * 0.09));
    vec3 V = normalize(cameraPosition - vWorld);
    float NdV = clamp(dot(N, V), 0.0, 1.0);
    float F = 0.022 + 0.978 * pow(1.0 - NdV, 5.0);

    // reflections + sun glint use the smooth swell normal only: micro-normal jitter across the
    // HDRI sun glow turned into per-pixel glitter noise, while the swell gives silky light bands
    vec3 Ns = normalize(vec3(-gx * uNormalBoost, 1.0, -gz * uNormalBoost));
    vec3 R = reflect(-V, Ns);
    R.y = max(abs(R.y), 0.045);
    vec3 refl = skyLookup(R);
    float sd = max(dot(R, uSunDir), 0.0);
    refl += uSunColor * (pow(sd, 90.0) * uSunSpec * 0.55 + pow(sd, 10.0) * uSunSpec * 0.05);
    // planar mirror: stone bridge, snow banks & temple reflected in the stream (ripple-wobbled)
    vec4 ruv4 = uReflMatrix * vec4(vWorld, 1.0);
    vec2 ruv = ruv4.xy / max(ruv4.w, 1e-4);
    ruv += vec2(N.x / uAspect, N.z * 0.9) * 0.058;
    vec4 mir = texture2D(uReflRT, clamp(ruv, vec2(0.002), vec2(0.998)));
    float mirMask = clamp(mir.a, 0.0, 1.0) * uReflMix;
    refl = mix(refl, mir.rgb, mirMask);

    // refraction: bend the screen-space lookup of the already rendered dry scene
    vec2 screenUV = gl_FragCoord.xy / uResolution;
    vec2 off = vec2(N.x / uAspect, N.z) * uRefract;
    vec2 suv = clamp(screenUV + off, vec2(0.0015), vec2(0.9985));
    // keep dispersion subtle: the koi & pebbles stay crisp, only a hairline of prism colour at edges
    vec2 blurB = vec2(0.00095, 0.00065);
    vec3 underR = texture2D(uSceneRT, clamp(suv + off * 0.018 + blurB, vec2(0.0015), vec2(0.9985))).rgb;
    vec3 underG = texture2D(uSceneRT, suv).rgb;
    vec3 underB = texture2D(uSceneRT, clamp(suv - off * 0.022 - blurB, vec2(0.0015), vec2(0.9985))).rgb;
    vec3 under = vec3(underR.r, underG.g, underB.b) * uWaterTint;
    under *= clamp(1.0 + micro.x * 0.05 + micro.y * 0.032, 0.82, 1.16);   // gentle caustic shimmer over pebbles & koi
    // wave faces tilted toward the sky catch sky reflection: what makes fresh ripples
    // read from above without additive white-out
    float slope = length(vec2(gx, gz));
    float crest = smoothstep(0.026, 0.12, slope) * smoothstep(-0.002, 0.018, hC);
    vec3 col = mix(under, refl, clamp(F + crest * 0.40 + mirMask * 0.15, 0.0, 1.0));
    // jade body scatter lifts the troughs so deep water never reads as bare glass
    col += uScatter * (1.0 - F) * (0.045 + 0.05 * (1.0 - crest));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createWaterSystem(opts) {
  const { renderer, scene, camera, controls, canvas, skyUniforms, streamCenter, streamHalf, onDisturb, showToast } = opts;
  const getLowQuality = opts.getLowQuality || (() => false);
  const isMobile = !!opts.isMobile;
  const getSnowDensity = opts.getSnowDensity || (() => 0);

  const X0 = -34, X1 = 34;
  const sizeX = X1 - X0;
  // stream rect in Z from the same generative stream curve the GLB water used
  let zMin = 1e9, zMax = -1e9;
  for (let i = 0; i <= 400; i++) {
    const x = X0 + (X1 - X0) * i / 400;
    const c = streamCenter(x), hw = streamHalf(x) + 0.40;
    zMin = Math.min(zMin, c - hw); zMax = Math.max(zMax, c + hw);
  }
  zMin -= 0.25; zMax += 0.25;
  const sizeZ = zMax - zMin;

  // ---------------------------------------------------------------- textures
  // Tileable wind-ripple normal built from periodic value noise octaves (no visible
  // lattice / plaid, unlike summed sines). Stretched along X so gusts read as streaks.
  function makeMicroNormal() {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d'); const img = ctx.createImageData(S, S);
    const rnd = (x, y, seed) => {
      let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
      return (h >>> 0) / 4294967295;
    };
    const vnoise = (u, v, fx, fy, seed) => {
      const x = u * fx, y = v * fy, x0 = Math.floor(x), y0 = Math.floor(y);
      const tx = x - x0, ty = y - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const w = (a, b) => rnd(((a % fx) + fx) % fx, ((b % fy) + fy) % fy, seed);
      const top = w(x0, y0) * (1 - sx) + w(x0 + 1, y0) * sx;
      const bot = w(x0, y0 + 1) * (1 - sx) + w(x0 + 1, y0 + 1) * sx;
      return top * (1 - sy) + bot * sy;
    };
    const octaves = [[4, 8, 0.50, 11], [8, 16, 0.26, 23], [16, 24, 0.13, 37], [32, 48, 0.035, 53]];
    const H = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S; let h = 0;
      for (const [fx, fy, amp, seed] of octaves) h += amp * (vnoise(u, v, fx, fy, seed) - 0.5);
      H[y * S + x] = h;
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const hl = H[y * S + ((x - 1 + S) % S)], hr = H[y * S + ((x + 1) % S)];
      const hd = H[((y - 1 + S) % S) * S + x], hu = H[((y + 1) % S) * S + x];
      let nx = -(hr - hl) * 115.0, nz = -(hu - hd) * 115.0, ny = 1.0;
      const l = Math.hypot(nx, ny, nz); nx /= l; nz /= l;
      const i = (y * S + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (nz * 0.5 + 0.5) * 255; img.data[i + 2] = 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function makeRingTexture() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.30, S / 2, S / 2, S * 0.5);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.82, 'rgba(255,255,255,0.16)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    return new THREE.CanvasTexture(c);
  }
  const microTex = makeMicroNormal();
  const ringTex = makeRingTexture();

  // ------------------------------------------------------------------ sim
  const canHalf = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float'));
  const HDR_TYPE = canHalf ? THREE.HalfFloatType : THREE.UnsignedByteType;

  function makeRT(w, h, depth) {
    return new THREE.WebGLRenderTarget(w, h, {
      type: HDR_TYPE, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: !!depth, stencilBuffer: false, generateMipmaps: false
    });
  }

  const simScene = new THREE.Scene();
  const simCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const simQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  simQuad.frustumCulled = false;
  simScene.add(simQuad);

  const dropVecs = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1));
  const stepUniforms = {
    uPrev: { value: null },
    uTexel: { value: new THREE.Vector2(1 / 256, 1 / 64) },
    uSimSize: { value: new THREE.Vector2(sizeX, sizeZ) },
    uRetain: { value: 0.9940 },
    uKx: { value: 0.02 },
    uKz: { value: 0.03 },
    uDrops: { value: dropVecs },
    uDropCount: { value: 0 }
  };
  const stepMat = new THREE.ShaderMaterial({
    uniforms: stepUniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uPrev; uniform vec2 uTexel; uniform vec2 uSimSize;
      uniform float uRetain; uniform float uKx; uniform float uKz;
      uniform vec4 uDrops[4]; uniform int uDropCount;
      varying vec2 vUv;
      void main(){
        vec2 uv = vUv;
        float hC = texture2D(uPrev, uv).r;
        float hP = texture2D(uPrev, uv).g;
        float hL = texture2D(uPrev, uv - vec2(uTexel.x, 0.0)).r;
        float hR = texture2D(uPrev, uv + vec2(uTexel.x, 0.0)).r;
        float hD = texture2D(uPrev, uv - vec2(0.0, uTexel.y)).r;
        float hU = texture2D(uPrev, uv + vec2(0.0, uTexel.y)).r;
        float newH = hC + (hC - hP) * uRetain + uKx * (hL + hR - 2.0 * hC) + uKz * (hD + hU - 2.0 * hC);
        for (int i = 0; i < 4; i++) {
          if (i < uDropCount) {
            vec4 dr = uDrops[i];
            vec2 wd = (uv - dr.xy) * uSimSize;
            float g = exp(-dot(wd, wd) / max(0.0004, dr.w * dr.w) * 1.9);
            newH += g * dr.z;
          }
        }
        newH = clamp(newH, -0.22, 0.22);
        gl_FragColor = vec4(newH, hC, 0.0, 1.0);
      }`
  });

  let simW = 0, simH = 0, simA = null, simB = null, rtScene = null, rtRefl = null;
  const queue = [];
  let ready = false;
  let simAcc = 0, ambientT = 0.6;

  // -------------------------------------------------------------- water mesh
  function buildRibbonGeometry(segX, segV) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= segX; i++) {
      const x = X0 + (X1 - X0) * i / segX;
      const half = streamHalf(x) + 0.40, c = streamCenter(x);
      for (let j = 0; j <= segV; j++) {
        const v = j / segV * 2 - 1;
        const z = c + half * v;
        pos.push(x, WATER_Y, z);
        uv.push((x - X0) / sizeX, (z - zMin) / sizeZ);
      }
    }
    for (let i = 0; i < segX; i++) for (let j = 0; j < segV; j++) {
      const a = i * (segV + 1) + j, b = (i + 1) * (segV + 1) + j, c = a + 1, d = b + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }
  const waterUniforms = {
    uHeight: { value: null },
    uSceneRT: { value: null },
    uReflRT: { value: null },
    uReflMatrix: { value: new THREE.Matrix4() },
    uReflMix: { value: 1.0 },
    uSkyTex: skyUniforms.uSkyTex,
    uMicroNormal: { value: microTex },
    uHiTexel: { value: new THREE.Vector2(1 / 256, 1 / 64) },
    uSimSize: { value: new THREE.Vector2(sizeX, sizeZ) },
    uOrigin: { value: new THREE.Vector2(X0, zMin) },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uAspect: { value: 1.5 },
    uTime: { value: 0 },
    uDisp: { value: 1.20 },
    uNormalBoost: { value: 5.0 },
    uRefract: { value: 0.036 },
    uMicroScale: { value: 0.19 },
    uFlowA: { value: new THREE.Vector2(0.016, 0.005) },
    uFlowB: { value: new THREE.Vector2(-0.009, 0.013) },
    uWaterTint: { value: new THREE.Color(0.38, 0.56, 0.52) },
    uScatter: { value: new THREE.Color(0.07, 0.125, 0.115) },
    uSunColor: { value: new THREE.Color(1.0, 0.78, 0.58) },
    uSunSpec: { value: 1.6 },
    uTint: skyUniforms.uTint,
    uBright: skyUniforms.uBright,
    uSat: skyUniforms.uSat,
    uSkyMix: skyUniforms.uSkyMix,
    uSkyGlow: skyUniforms.glowColor,
    uGlowStrength: skyUniforms.glowStrength,
    uFogColor: skyUniforms.fogColor,
    uSunDir: skyUniforms.sunDirection
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms, vertexShader: VERT, fragmentShader: FRAG,
    transparent: false, depthWrite: true, depthTest: true, fog: false
  });
  const waterMesh = new THREE.Mesh(buildRibbonGeometry(180, 8), waterMat);
  waterMesh.name = 'Interactive snowmelt water';
  waterMesh.frustumCulled = false;
  waterMesh.renderOrder = 0;
  // re-tessellate more finely on desktop
  scene.add(waterMesh);
  waterMesh.visible = false;      // shown once the sim targets exist

  // ------------------------------------------------------------ splash rings
  const rings = [];
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.SpriteMaterial({ map: ringTex, color: 0xe8f3f4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const sp = new THREE.Sprite(mat);
    sp.visible = false; sp.renderOrder = 6;
    scene.add(sp);
    rings.push({ sprite: sp, mat, life: 0, active: false, size: 1 });
  }
  function splashRing(x, z, size) {
    const r = rings.find(o => !o.active) || rings[0];
    r.active = true; r.life = 0; r.size = size;
    r.sprite.position.set(x, WATER_Y + 0.045, z);
    r.sprite.visible = true;
  }
  function updateRings(dt) {
    for (const r of rings) {
      if (!r.active) continue;
      r.life += dt;
      const k = Math.min(1, r.life / 0.85);
      const e = 1 - Math.pow(1 - k, 3);
      r.sprite.scale.setScalar(0.20 + r.size * e);
      r.mat.opacity = 0.12 * Math.pow(1 - k, 2.0);
      if (k >= 1) { r.active = false; r.sprite.visible = false; }
    }
  }

  // ---------------------------------------------------------------- audio
  let actx = null, lastPlop = 0;
  function playPlop(strength) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === 'suspended') actx.resume();
      const now = actx.currentTime;
      if (now - lastPlop < 0.05) return;
      lastPlop = now;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(460 + Math.random() * 140, now);
      o.frequency.exponentialRampToValueAtTime(150 + Math.random() * 30, now + 0.15);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.06 * strength, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
      o.connect(g); g.connect(actx.destination);
      o.start(now); o.stop(now + 0.32);
    } catch (e) { /* audio is optional */ }
  }

  // ---------------------------------------------------------------- sizing
  function initTargets() {
    const low = getLowQuality();
    const nw = low ? 240 : 480, nh = Math.max(36, Math.round(nw * sizeZ / sizeX));
    if (nw !== simW || !simA) {
      if (simA) { simA.dispose(); simB.dispose(); }
      simW = nw; simH = nh;
      simA = makeRT(simW, simH, false); simB = makeRT(simW, simH, false);
      stepUniforms.uTexel.value.set(1 / simW, 1 / simH);
      stepUniforms.uSimSize.value.set(sizeX, sizeZ);
      // explicit wave equation is stable while kx + kz < 1; pick k from a ~1.6 m/s shallow-water
      // gravity-wave speed so rings expand at a natural pace regardless of grid size.
      const dxw = sizeX / simW, dzw = sizeZ / simH, cWave = 1.62;
      stepUniforms.uKx.value = Math.pow(cWave * SIM_DT / dxw, 2);
      stepUniforms.uKz.value = Math.pow(cWave * SIM_DT / dzw, 2);
      waterUniforms.uHiTexel.value.set(1 / simW, 1 / simH);
      const prevTarget = renderer.getRenderTarget();
      const prevColor = renderer.getClearColor(new THREE.Color()); const prevAlpha = renderer.getClearAlpha();
      renderer.setClearColor(0x000000, 1);
      renderer.setRenderTarget(simA); renderer.clear(true, false, false);
      renderer.setRenderTarget(simB); renderer.clear(true, false, false);
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(prevColor, prevAlpha);
    }
    const scale = low ? (isMobile ? 0.8 : 0.55) : 0.62;
    const rw = Math.max(160, Math.floor(innerWidth * scale)), rh = Math.max(120, Math.floor(innerHeight * scale));
    if (!rtScene || rtScene.width !== rw || rtScene.height !== rh) {
      if (rtScene) rtScene.dispose();
      rtScene = makeRT(rw, rh, true);
    }
    waterUniforms.uSceneRT.value = rtScene.texture;
    const mw = Math.max(160, Math.round(rw * 0.62)), mh = Math.max(100, Math.round(rh * 0.62));
    if (!rtRefl || rtRefl.width !== mw || rtRefl.height !== mh) {
      if (rtRefl) rtRefl.dispose();
      rtRefl = makeRT(mw, mh, true);
      waterUniforms.uReflRT.value = rtRefl.texture;
    }
    ready = true;
    waterMesh.visible = true;
  }

  // ---------------------------------------------------- planar reflection pass (E3)
  const mirrorCam = new THREE.PerspectiveCamera();
  const _reflMat = new THREE.Matrix4(), _plane = new THREE.Plane(), _planeN = new THREE.Vector3(0, 1, 0), _planeP = new THREE.Vector3(0, WATER_Y, 0);
  const _clipVec = new THREE.Vector4(), _clipQ = new THREE.Vector4();
  const _mPos = new THREE.Vector3(), _mDir = new THREE.Vector3(), _mTgt = new THREE.Vector3(), _mUp = new THREE.Vector3();
  const _frustum = new THREE.Frustum(), _projView = new THREE.Matrix4();
  const streamBox = new THREE.Box3(new THREE.Vector3(X0, WATER_Y - 0.2, zMin), new THREE.Vector3(X1, WATER_Y + 0.14, zMax));
  const _hidden = [];
  function renderMirror() {
    if (!rtRefl) return;
    // skip the extra pass whenever the stream is outside the view (fortune close-ups, pagoda …)
    _projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projView);
    if (!_frustum.intersectsBox(streamBox)) { waterUniforms.uReflMix.value = 0; return; }
    waterUniforms.uReflMix.value = 1;
    const h = WATER_Y;
    mirrorCam.fov = camera.fov; mirrorCam.aspect = camera.aspect; mirrorCam.near = camera.near; mirrorCam.far = camera.far;
    _mPos.copy(camera.position); _mPos.y = 2 * h - _mPos.y;
    camera.getWorldDirection(_mDir);
    _mTgt.copy(camera.position).add(_mDir); _mTgt.y = 2 * h - _mTgt.y;
    _mUp.set(0, 1, 0).applyQuaternion(camera.quaternion); _mUp.y = -_mUp.y;
    mirrorCam.position.copy(_mPos); mirrorCam.up.copy(_mUp); mirrorCam.lookAt(_mTgt);
    mirrorCam.updateMatrixWorld(true);
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    // bias * projection * viewInverse — water fragments look up their reflected pixel with this
    _reflMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    _reflMat.multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    waterUniforms.uReflMatrix.value.copy(_reflMat);
    // oblique near plane on the water surface: nothing below the surface leaks into the mirror pass
    _plane.setFromNormalAndCoplanarPoint(_planeN, _planeP);
    _plane.applyMatrix4(mirrorCam.matrixWorldInverse);
    _clipVec.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    const pm = mirrorCam.projectionMatrix;
    _clipQ.x = (Math.sign(_clipVec.x) + pm.elements[8]) / pm.elements[0];
    _clipQ.y = (Math.sign(_clipVec.y) + pm.elements[9]) / pm.elements[5];
    _clipQ.z = -1.0;
    _clipQ.w = (1.0 + pm.elements[10]) / pm.elements[14];
    _clipVec.multiplyScalar(2.0 / _clipVec.dot(_clipQ));
    pm.elements[2] = _clipVec.x; pm.elements[6] = _clipVec.y; pm.elements[10] = _clipVec.z + 1.0 - 0.003; pm.elements[14] = _clipVec.w;
    // hide particles / sprites / water / sky / koi for the mirror pass
    _hidden.length = 0;
    scene.traverse(o => {
      if (!o.visible) return;
      if (o.isPoints || o.isSprite || o === waterMesh) { o.visible = false; _hidden.push(o); }
    });
    const extra = opts.mirrorHidden ? opts.mirrorHidden() : null;
    if (extra) for (const o of extra) if (o && o.visible) { o.visible = false; _hidden.push(o); }
    const prevRT = renderer.getRenderTarget();
    const prevHex = renderer.getClearColor(new THREE.Color()).getHex(), prevAlpha = renderer.getClearAlpha();
    renderer.setRenderTarget(rtRefl);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setClearColor(prevHex, prevAlpha);
    renderer.setRenderTarget(prevRT);
    for (const o of _hidden) o.visible = true;
    _hidden.length = 0;
  }

  // ------------------------------------------------------------ sim helpers
  function pushDrop(x, z, strength, radius) {
    const u = (x - X0) / sizeX, v = (z - zMin) / sizeZ;
    if (u < 0.03 || u > 0.97 || v < 0.03 || v > 0.97) return false;
    queue.push({ x, z, strength, radius });
    if (queue.length > 22) queue.splice(0, queue.length - 22);
    return true;
  }

  function stepSim() {
    const n = Math.min(4, queue.length);
    for (let i = 0; i < 4; i++) {
      if (i < n) {
        const d = queue.shift();
        dropVecs[i].set((d.x - X0) / sizeX, (d.z - zMin) / sizeZ, d.strength, d.radius);
      } else {
        dropVecs[i].set(0, 0, 0, 1);
      }
    }
    stepUniforms.uDropCount.value = n;
    stepUniforms.uPrev.value = simA.texture;
    simQuad.material = stepMat;
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(simB);
    renderer.render(simScene, simCam);
    renderer.setRenderTarget(prevTarget);
    const tmp = simA; simA = simB; simB = tmp;
  }

  // -------------------------------------------------------------- public api
  function resize() { if (ready) initTargets(); }

  function setMood(mood, moonishMood) {
    const color = moonishMood ? 0xa9c0f2 : 0xffc08a;
    waterUniforms.uSunColor.value.setHex(color);
    waterUniforms.uSunSpec.value = 1.1 + (mood && mood.sunPower ? mood.sunPower : 2.2) * 0.42;
    if (mood) {
      // deeper jade at night, clearer snowmelt at noon
      const night = moonishMood;
      waterUniforms.uWaterTint.value.setRGB(night ? 0.27 : 0.38, night ? 0.36 : 0.56, night ? 0.43 : 0.52);
      waterUniforms.uScatter.value.setRGB(night ? 0.04 : 0.07, night ? 0.06 : 0.125, night ? 0.09 : 0.115);
    }
  }

  function disturb(worldX, worldZ, radius, power) {
    if (onDisturb) onDisturb(worldX, worldZ, radius, power);
  }

  // small ripple without scaring the whole school (koi nibbling / surfacing, poke splashes)
  function rippleAt(x, z, strength = 0.02, radius = 0.2, splash = false) {
    if (!pushDrop(x, z, strength, radius)) return false;
    if (splash) { splashRing(x, z, 0.9); playPlop(0.55); }
    return true;
  }

  function spawnDrop(x, z, strength, radius, isTap) {
    if (!pushDrop(x, z, strength, radius)) return false;
    if (isTap) {
      splashRing(x, z, 1.25);
      playPlop(Math.min(1, strength / 0.05));
      disturb(x, z, 2.05, Math.min(1, strength / 0.05));
    } else {
      disturb(x, z, 0.85, 0.35);
    }
    return true;
  }

  function step(dt, t) {
    if (!ready) return;
    simAcc += dt;
    let guard = 0;
    while (simAcc >= SIM_DT && guard < 2) { stepSim(); simAcc -= SIM_DT; guard++; }
    if (simAcc > SIM_DT) simAcc = 0;

    // ambient snowflakes dimpling the stream
    ambientT -= dt;
    if (ambientT <= 0) {
      ambientT = 0.16 + Math.random() * 0.34;
      const density = getSnowDensity();
      if (density > 0.02) {
        const x = -17 + Math.random() * 34;
        const z = streamCenter(x) + (Math.random() * 2 - 1) * (streamHalf(x) + 0.1);
        pushDrop(x, z, 0.004 + Math.random() * 0.003, 0.085 + Math.random() * 0.04);
        // every so often a flake lands close to a calm koi → it rises to inspect (B4 落雪探水)
        if (opts.onSnowSpeck && density > 0.16 && Math.random() < 0.03) opts.onSnowSpeck(x, z);
      }
    }

    const buf = renderer.getDrawingBufferSize(_v2);
    waterUniforms.uResolution.value.set(Math.max(1, buf.x), Math.max(1, buf.y));
    waterUniforms.uAspect.value = Math.max(0.1, buf.x / Math.max(1, buf.y));
    waterUniforms.uHeight.value = simA.texture;
    waterUniforms.uTime.value = t;
    updateRings(dt);
  }

  function renderRefraction() {
    if (!ready) return;
    waterMesh.visible = false;
    for (const r of rings) { r._vis = r.sprite.visible; r.sprite.visible = false; }
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(rtScene);
    renderer.render(scene, camera);
    renderer.setRenderTarget(prevTarget);
    waterMesh.visible = true;
    for (const r of rings) r.sprite.visible = r._vis;
    renderMirror();
  }

  // ------------------------------------------------------ surface interaction
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hitP = new THREE.Vector3();
  function pickWater(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.set((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObject(waterMesh, false);
    if (hits.length) { hitP.copy(hits[0].point); return hitP; }
    return null;
  }

  let activeId = null, downX = 0, downY = 0, downT = 0, waterDown = false, painting = false, feedFired = false, holdTimer = 0, feedTimer = 0;
  let lastX = 0, lastZ = 0, tapHintShown = false, curX = 0, curY = 0;

  function fireFeed(clientX, clientY) {
    feedFired = true;
    const hit = pickWater(clientX, clientY);
    const fx = hit ? hit.x : lastX, fz = hit ? hit.z : lastZ;
    pushDrop(fx, fz, 0.030, 0.30);
    splashRing(fx, fz, 0.55);
    playPlop(0.8);
    if (opts.onFeed) opts.onFeed(fx, fz);
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (activeId !== null) return;
    if (opts.isInteractionBlocked && opts.isInteractionBlocked()) return;
    activeId = event.pointerId; downX = curX = event.clientX; downY = curY = event.clientY; downT = performance.now();
    const hit = pickWater(downX, downY);
    waterDown = !!hit; painting = false; feedFired = false;
    clearTimeout(holdTimer); clearTimeout(feedTimer);
    if (hit) {
      lastX = hit.x; lastZ = hit.z;
      const pid = event.pointerId;
      // 0.24 s: begin a fingertip trail — paints ripples & shy koi tag along as you move (B2)
      holdTimer = setTimeout(() => {
        if (activeId === pid && waterDown && !painting && !feedFired) {
          painting = true;
          if (controls) controls.enabled = false;
          pushDrop(lastX, lastZ, 0.026, 0.24);
        }
      }, 240);
      // 0.62 s held still: scatter a pinch of fish food instead (B1 撒饵)
      feedTimer = setTimeout(() => {
        if (activeId !== pid || !waterDown || feedFired) return;
        if (Math.hypot(curX - downX, curY - downY) < 10) fireFeed(curX, curY);   // only if the finger stayed put
      }, 620);
    }
  }, true);

  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== activeId) return;
    curX = event.clientX; curY = event.clientY;
    const moved = Math.hypot(curX - downX, curY - downY);
    if (!painting && moved > 9) { clearTimeout(holdTimer); clearTimeout(feedTimer); waterDown = false; }
    if (moved > 9 && !feedFired) clearTimeout(feedTimer);          // dragging means trail, never feed
    if (painting && !feedFired) {
      const hit = pickWater(event.clientX, event.clientY);
      if (hit) {
        const ddx = hit.x - lastX, ddz = hit.z - lastZ;
        const dist = Math.hypot(ddx, ddz);
        if (dist > 0.17) {
          const steps = Math.min(4, Math.ceil(dist / 0.17));
          for (let s = 1; s <= steps; s++) {
            pushDrop(lastX + ddx * s / steps, lastZ + ddz * s / steps, 0.015, 0.19);
          }
          lastX = hit.x; lastZ = hit.z;
          if (opts.onWaterTrail) opts.onWaterTrail(lastX, lastZ);
        }
      }
    }
  }, { passive: true });

  function endPointer(event) {
    if (event.pointerId !== activeId) return;
    clearTimeout(holdTimer); clearTimeout(feedTimer);
    const held = performance.now() - downT;
    const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
    if (feedFired) {
      if (painting) { painting = false; setTimeout(() => { if (controls) controls.enabled = true; }, 0); }
      activeId = null; waterDown = false; return;
    }
    if (painting) {
      painting = false;
      setTimeout(() => { if (controls) controls.enabled = true; }, 0);
    } else if (waterDown && held < 420 && moved < 9) {
      // tap: first see whether the finger landed on a koi (B3 点鱼惊散)
      const fish = opts.onTapFish ? opts.onTapFish(event.clientX, event.clientY) : null;
      if (fish) {
        pushDrop(fish.x, fish.z, 0.048, 0.28);
        splashRing(fish.x, fish.z, 0.95);
        playPlop(0.9);
      } else {
        const hit = pickWater(event.clientX, event.clientY);
        if (hit) {
          spawnDrop(hit.x, hit.z, 0.038, 0.29, true);
          if (!tapHintShown) {
            tapHintShown = true;
            if (showToast) showToast('指尖点水成漪 · 锦鲤受惊，摆尾潜入深处');
          }
        }
      }
    }
    activeId = null; waterDown = false;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  const _v2 = new THREE.Vector2();

  return {
    mesh: waterMesh,
    get ready() { return ready; },
    init: initTargets,
    resize,
    step,
    renderRefraction,
    setMood,
    spawnDrop,
    get queueLength() { return queue.length; },
    get debugPointer() { return { activeId, painting, feedFired, waterDown }; },
    rippleAt,
    debugDropAt: (x, z, s = 0.05, r = 0.3) => spawnDrop(x, z, s, r, true),
    // dev-only: dump the planar-reflection target to a PNG data URL (for QA screenshots)
    debugReflImage: () => {
      if (!rtRefl) return null;
      const w = rtRefl.width, h = rtRefl.height, buf = new Uint16Array(w * h * 4);
      renderer.readRenderTargetPixels(rtRefl, 0, 0, w, h, buf);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h);
      const hf = v => { const s = (v & 0x8000) ? -1 : 1, e = (v >> 10) & 0x1f, f = v & 0x3ff; return e === 0 ? s * Math.pow(2, -14) * (f / 1024) : e === 31 ? (f ? NaN : s * Infinity) : s * Math.pow(2, e - 15) * (1 + f / 1024); };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const si = ((h - 1 - y) * w + x) * 4, di = (y * w + x) * 4;
        const r = hf(buf[si]), g = hf(buf[si + 1]), b = hf(buf[si + 2]), al = Math.min(1, hf(buf[si + 3]));
        const tone = c => Math.max(0, Math.min(255, Math.round(Math.pow(Math.min(4, c), 1 / 2.2) * 200)));
        img.data[di] = tone(r) * al + 24 * (1 - al); img.data[di + 1] = tone(g) * al + 24 * (1 - al); img.data[di + 2] = tone(b) * al + 32 * (1 - al); img.data[di + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return cv.toDataURL('image/png');
    }
  };
}
