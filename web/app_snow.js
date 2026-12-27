import * as THREE from './vendor_three.js';
import { OrbitControls, GLTFLoader, MeshoptDecoder } from './vendor_three.js';
import { createKoiSchool } from './koi_school.js';
import { createWaterSystem } from './water_system.js';
import { createPavilion } from './pavilion.js';
import { createFortuneUI } from './fortune_ui_v2.js';
import { createAltar } from './altar.js';
import { createAtmosphere } from './atmosphere.js';
import { createSnowInteract } from './snow_interact.js';
import { createSignFX } from './sign_fx.js';
import { createBirds } from './birds.js';
import { FORTUNES, dailyFortune, dateKey } from './fortune_data.js';

const canvas = document.querySelector('#scene');
const loaderEl = document.querySelector('#loader');
const loadFill = document.querySelector('#loadFill');
const loadPercent = document.querySelector('#loadPercent');
const loadStatus = document.querySelector('#loadStatus');
const loadError = document.querySelector('#loadError');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lockQuality = /[?&]hq=1/.test(location.search);   // ?hq=1: keep full quality for 4K stills / capture
const isMobile = matchMedia('(max-width: 960px)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  loadStatus.textContent = '无法启动 WebGL';
  loadError.textContent = '请使用支持硬件加速的 Edge、Chrome 或 Firefox 浏览器。';
  throw error;
}
const gpuInfo = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
const gpuName = gpuInfo ? renderer.getContext().getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL) : '';
const softwareGPU = /SwiftShader|llvmpipe|Basic Render|Software/i.test(gpuName);
let lowQuality = softwareGPU || isMobile;
const pixelCap = () => lowQuality ? (isMobile ? 1.2 : 0.85) : (reduceMotion ? 1.0 : (isMobile ? 1.25 : 1.25));
renderer.setPixelRatio(Math.min(devicePixelRatio, pixelCap()));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !lowQuality;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x8d99a8, 0.0135);
const isPortraitMobile = () => isMobile && innerHeight > innerWidth;
const camera = new THREE.PerspectiveCamera(isPortraitMobile() ? 52 : 45, innerWidth / innerHeight, 0.1, 320);
camera.position.set(0.55, 6.0, 27.5);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 4.2, -4.8);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 3.0;
controls.maxDistance = isMobile ? 105 : 72;
controls.maxPolarAngle = Math.PI * 0.492;
controls.minPolarAngle = 0.14;
controls.autoRotateSpeed = 0.28;
controls.zoomToCursor = !isMobile;
controls.rotateSpeed = isMobile ? 0.62 : 1.0;
controls.zoomSpeed = isMobile ? 0.82 : 1.0;
controls.panSpeed = 0.8;
controls.update();

const pmrem = new THREE.PMREMGenerator(renderer);
const skyLoader = new THREE.TextureLoader();
const skyTexture = skyLoader.load('./assets/sky_winter_dusk.jpg', () => { skyUniforms.uSkyReady.value = 1; });
skyTexture.wrapS = THREE.RepeatWrapping;
skyTexture.wrapT = THREE.ClampToEdgeWrapping;
skyTexture.colorSpace = THREE.NoColorSpace;
const skyEnvSource = skyLoader.load('./assets/sky_winter_dusk.jpg', tex => {
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const envRT = pmrem.fromEquirectangular(tex);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.45;
  tex.dispose();
});
scene.environmentIntensity = 0.45;

// ---------------------------------------------------------------------------
// Winter dusk sky dome — real Poly Haven Winter Lake 01 equirect, graded per mood
// ---------------------------------------------------------------------------
function rawColor(hex) { return new THREE.Color(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255); }
const skyUniforms = {
  uSkyTex: { value: skyTexture },
  uSkyReady: { value: 0 },
  topColor: { value: rawColor(0x2c4767) },
  bottomColor: { value: rawColor(0xd8a37c) },
  glowColor: { value: rawColor(0xffbb80) },
  fogColor: { value: rawColor(0x8b97a7) },
  uTint: { value: new THREE.Vector3(1.0, 0.97, 0.94) },
  uBright: { value: 0.90 },
  uSat: { value: 0.92 },
  uSkyMix: { value: 0.0 },
  sunDirection: { value: new THREE.Vector3(0.577, 0.127, -0.805).normalize() },
  glowStrength: { value: 0.45 }
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(190, 48, 28),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `varying vec3 vWorld; void main(){ vec4 w=modelMatrix*vec4(position,1.); vWorld=normalize(w.xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vWorld; uniform sampler2D uSkyTex; uniform float uSkyReady;
      uniform vec3 topColor; uniform vec3 bottomColor; uniform vec3 glowColor; uniform vec3 fogColor;
      uniform vec3 sunDirection; uniform vec3 uTint; uniform float glowStrength; uniform float uBright; uniform float uSat; uniform float uSkyMix;
      void main(){
        vec3 dir=normalize(vWorld);
        float u=atan(dir.x,-dir.z)/6.28318530718+0.5;
        float v=asin(clamp(dir.y,-1.0,1.0))/3.14159265359+0.5;
        vec3 tex=texture2D(uSkyTex, vec2(u, clamp(v,0.502,0.995))).rgb;
        tex=pow(max(tex,vec3(0.0)),vec3(2.2));
        float lum=dot(tex,vec3(.2126,.7152,.0722));
        tex=mix(vec3(lum),tex,uSat);
        vec3 col=tex*uTint*uBright;
        // Blend the HDRI's far snow-field & treeline into a mottled dusk haze at ~horizon.
        float veil=1.0-smoothstep(-.01,.10,dir.y);
        vec3 haze=bottomColor*(0.72+0.28*uBright);
        float ripple=0.92+0.08*sin(u*57.0+1.3)*sin(u*23.0);
        col=mix(col, haze*ripple, veil*0.80);
        // Overcast whiteout for the blizzard mood.
        col=mix(col, fogColor*(0.85+0.30*uBright), uSkyMix);
        // Subtle extra glow toward the low winter sun.
        float g=pow(max(dot(dir,sunDirection),0.0),56.0)*(1.0-smoothstep(0.0,0.24,clamp(dir.y,0.0,1.0)));
        col+=glowColor*g*glowStrength*.55;
        col=mix(col, topColor, 0.0);
        gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
      }`
  })
);
scene.add(sky);

// Stars and a pale winter moon for the night moods.
const starGeo = new THREE.BufferGeometry();
{
  const n = 700, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const az = Math.random() * Math.PI * 2, el = Math.asin(Math.random() * 0.92 + 0.04);
    const r = 170;
    arr[i * 3] = Math.cos(az) * Math.cos(el) * r;
    arr[i * 3 + 1] = Math.sin(el) * r;
    arr[i * 3 + 2] = Math.sin(az) * Math.cos(el) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
}
const starMat = new THREE.PointsMaterial({ color: 0xdfe9ff, size: 0.72, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, fog: false });
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);
const moon = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 16), new THREE.MeshBasicMaterial({ color: 0xe9eef7, transparent: true, opacity: 0, fog: false }));
moon.position.set(-58, 48, -118);
scene.add(moon);

// ---------------------------------------------------------------------------
// Lights
// ---------------------------------------------------------------------------
const hemi = new THREE.HemisphereLight(0xbcd2ee, 0x4a4d58, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffb579, 3.1);
sun.position.set(27.5, 6.2, -37.0);
sun.target.position.set(-1.0, 2.0, -2.0);
sun.castShadow = !lowQuality;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -42;
sun.shadow.camera.right = 42;
sun.shadow.camera.top = 46;
sun.shadow.camera.bottom = -30;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 140;
sun.shadow.bias = -0.00022;
sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0x9bb9e4, 0.5);
fill.position.set(-10, 9, 13);
scene.add(fill);

const lanternLights = [];
// Standard stone lanterns, bridge-landing lanterns, bronze censer, pagoda, rear hall and the two bridge newels.
for (const [x, y, z, power, scale] of [
  [-5.78, 2.42, -0.55, 28, 1.0], [5.76, 2.48, -1.35, 28, 1.0], [-6.35, 1.60, -7.15, 15, .66], [6.48, 1.56, -7.3, 15, .64],
  [-4.15, 1.95, 2.55, 30, 1.0], [-18.4, 3.3, -18.9, 24, 1.0], [7.9, 4.4, -22.9, 24, 1.0],
  [-1.92, 1.72, 12.92, 16, .8], [1.92, 1.72, 12.92, 16, .8]
]) {
  const light = new THREE.PointLight(0xff8a3c, power, 10.5, 1.8);
  light.position.set(x, y, z);
  scene.add(light);
  lanternLights.push({ light, base: power * Math.pow(scale, 1.2), phase: Math.random() * Math.PI * 2 });
}

// Soft warm light shafts through the snow haze.
const beamMaterials = [];
function makeBeam(start, end, radius, opacity, color = 0xffd7a4) {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
  const length = a.distanceTo(b);
  const geo = new THREE.CylinderGeometry(0.12, radius, length, 28, 1, true);
  const c = document.createElement('canvas');
  c.width = 8; c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.22, 'rgba(255,255,255,.5)');
  grad.addColorStop(0.68, 'rgba(255,255,255,.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 8, 128);
  const alpha = new THREE.CanvasTexture(c);
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, alphaMap: alpha,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
  mesh.renderOrder = 3;
  scene.add(mesh);
  beamMaterials.push({ material, base: opacity, color });
}
makeBeam([8.2, 14.6, 8.0], [-3.0, 0.2, 3.0], 2.6, 0.034);
makeBeam([1.4, 11.6, 13.2], [-2.4, 0.2, 1.6], 1.5, 0.032);
makeBeam([-7.8, 12.0, 8.5], [1.2, 0.2, -0.6], 1.4, 0.022);

// ---------------------------------------------------------------------------
// Ground mist sprites
// ---------------------------------------------------------------------------
function makeSoftTexture(inner = 0.86) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  g.addColorStop(0, `rgba(255,255,255,${inner})`);
  g.addColorStop(0.45, 'rgba(255,255,255,.34)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
const mistTex = makeSoftTexture();
const mistSprites = [];
for (let i = 0; i < 7; i++) {
  const mat = new THREE.SpriteMaterial({ map: mistTex, color: 0xe9edf4, transparent: true, opacity: 0.08, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  const bx = -18 + i * 6.2;
  sp.position.set(bx, 1.1 + (i % 3) * 0.65, -4 - (i % 4) * 2.6);
  sp.scale.set(17 + (i % 3) * 3.4, 4.2 + (i % 2) * 1.2, 1);
  sp.renderOrder = 2;
  scene.add(sp);
  mistSprites.push({ sprite: sp, mat, baseX: bx, phase: i * 1.7, baseOp: 0.055 + (i % 3) * 0.018 });
}

// ---------------------------------------------------------------------------
// Snowfall — GPU-animated point cloud
// ---------------------------------------------------------------------------
const SNOW_MAX = reduceMotion ? 900 : (isMobile ? 2200 : 3400);
const snowGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(SNOW_MAX * 3), seed = new Float32Array(SNOW_MAX);
  for (let i = 0; i < SNOW_MAX; i++) {
    pos[i * 3] = THREE.MathUtils.randFloatSpread(60);
    pos[i * 3 + 1] = Math.random() * 26;
    pos[i * 3 + 2] = -34 + Math.random() * 48;
    seed[i] = Math.random() * 100;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
}
const snowUniforms = {
  uTime: { value: 0 },
  uWind: { value: 1.0 },
  uDpr: { value: Math.min(devicePixelRatio, isMobile ? 1.2 : 1.5) },
  uColor: { value: new THREE.Color(0xfff3e2) },
  uOpacity: { value: 0.96 },
  uSquall: { value: 0.0 }
};
const snowMaterial = new THREE.ShaderMaterial({
  uniforms: snowUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.NormalBlending,
  vertexShader: `
    attribute float aSeed;
    uniform float uTime; uniform float uWind; uniform float uDpr; uniform float uSquall;
    varying float vFade;
    void main(){
      vec3 p = position;
      float k = fract(aSeed * .371);
      float fall = (1.15 + k * 1.8) * (1.0 + uSquall * 1.7);
      float y = mod(p.y - uTime * fall, 26.0);
      p.y = y;
      float drift = uWind * (uTime * (1.4 + uSquall * 3.2) + (26.0 - y) * (0.20 + uSquall * .22));
      p.x += sin(uTime * (.42 + k * .5) + aSeed * 7.3) * (1.0 + uSquall * .8) + drift;
      p.x = mod(p.x + 30.0, 60.0) - 30.0;
      p.z += cos(uTime * .38 + aSeed * 3.1) * .75;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = max(2.2, -mv.z);
      gl_PointSize = clamp((11.0 + fract(aSeed * .73) * 22.0) * uDpr * (13.0 / dist), 1.4, 52.0);
      vFade = smoothstep(48.0, 9.0, dist) * (.42 + .58 * fract(aSeed * .53));
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 uColor; uniform float uOpacity;
    varying float vFade;
    void main(){
      vec2 c = gl_PointCoord - .5;
      float d = length(c);
      float a = smoothstep(.5, .05, d);
      gl_FragColor = vec4(mix(uColor, vec3(1.0), .35), a * uOpacity * vFade);
    }`
});
const snowfall = new THREE.Points(snowGeo, snowMaterial);
snowfall.frustumCulled = false;
snowfall.renderOrder = 4;
scene.add(snowfall);

// ---------------------------------------------------------------------------
// Stream details: drifting vapour over the open water + live koi under the bridge
// ---------------------------------------------------------------------------
function streamCenterZ(x) {
  const base = 9.305 - 1.10 * Math.sin(.11 * x + .4) - .45 * Math.sin(.27 * x - .8);
  return base + 4.0 * Math.exp(-Math.pow((x - 7.2) / 4.0, 2)) + 2.8 * Math.exp(-Math.pow((x + 7.2) / 3.9, 2));
}
function streamHalfWidth(x) {
  let w = 2.18 + .46 * Math.sin(.17 * x + 2.2) + .18 * Math.sin(.41 * x + .3);
  w -= Math.max(0, Math.abs(x) - 30) * .045;
  return Math.max(1.55, w);
}
const streamMist = [];
for (let i = 0; i < 6; i++) {
  const mat = new THREE.SpriteMaterial({ map: mistTex, color: 0xe6eef8, transparent: true, opacity: 0.05, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  const bx = -18 + i * 7.2;
  sp.position.set(bx, 0.42, streamCenterZ(bx) + (i % 2 ? -0.4 : 0.5));
  sp.scale.set(12 + (i % 3) * 2.4, 1.5 + (i % 2) * 0.55, 1);
  sp.renderOrder = 2;
  scene.add(sp);
  streamMist.push({ sprite: sp, mat, baseX: bx, phase: i * 1.37, baseOp: 0.042 + (i % 3) * 0.012, zOff: (i % 2 ? -0.4 : 0.5) });
}

// The koi school is a CC0 rigged asset (mint.gg: 18.8k tris, 6 bones, 8 clips).
// The interactive water system owns the stream surface, ripples, refraction and the koi's fright response.
const koiHint = { trail: false, snow: false };
const koiSchool = createKoiSchool({
  scene, streamCenterZ, isMobile, camera, canvas,
  anisotropy: Math.min(4, renderer.capabilities.getMaxAnisotropy()),
  getLowQuality: () => lowQuality,
  // koi nibbles / surfacing / poke splashes push small ripples into the live water
  onRipple: (x, z, s, r, splash) => waterSystem.rippleAt(x, z, s, r, splash)
});
const waterSystem = createWaterSystem({
  renderer, scene, camera, controls, canvas, skyUniforms,
  streamCenter: streamCenterZ, streamHalf: streamHalfWidth, isMobile, showToast,
  getLowQuality: () => lowQuality,
  getSnowDensity: () => snowEnabled ? snowDensity : 0,
  onDisturb: (x, z, radius, power) => koiSchool.disturb(x, z, radius, power),
  mirrorHidden: () => [sky, koiSchool.group],
  isInteractionBlocked: () => (altar && altar.ritualActive) || (fortune && fortune.isOpen),
  // B 锦鲤互动：戳鱼 / 撒饵 / 划水尾随 / 雪点探水
  onTapFish: (cx, cy) => {
    const hit = koiSchool.pokeAt(cx, cy);
    if (hit) showToast('轻戳锦鲤 · 猛摆尾窜开，溅起一簇水花');
    return hit;
  },
  onFeed: (x, z) => { koiSchool.feed(x, z); showToast('撒下一撮鱼食 · 锦鲤逐食而来，围抢成圈'); },
  onWaterTrail: (x, z) => {
    koiSchool.trail(x, z);
    if (!koiHint.trail) { koiHint.trail = true; showToast('指尖划水 · 几尾锦鲤好奇尾随，却不敢贴手'); }
  },
  onSnowSpeck: (x, z) => {
    if (koiSchool.snowDot(x, z) && !koiHint.snow) { koiHint.snow = true; showToast('雪点落水 · 一尾锦鲤浮上水面探头'); }
  }
});
// Grade layer, sun halo & lens bokeh flakes (see web/atmosphere.js).
const atmosphere = createAtmosphere({ scene, camera, canvas, skyUniforms });

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let model = null;
let waterMaterial = null;
let snowEnabled = true;
let snowDensity = 0.62;
let snowQualityFactor = 1;
let fogSlider = 0.48;
let exposureUser = 1.0;
let activeMood = 'sunset';
let transition = null;
let lowQualitySettled = lowQuality || reduceMotion;
let modelLoadedAt = 0;
let perfAccum = 0, perfFrames = 0, slowFrames = 0, lastFrameTime = performance.now();
let mistAmount = 0.09;
let snowWind = 1.0;
const clock = new THREE.Clock();

const moods = {
  sunset: { top: 0x2c4767, bottom: 0xc98f6c, glow: 0xffbb80, fog: 0x8b97a7, sun: 0xffc08a, sunPower: 3.35, hemiSky: 0xc3d7ee, hemiGround: 0x5b5e66, hemi: 1.08, fill: 0.54, env: 0.48, sky: 0.42, lantern: 1.05, beams: 1.0, snow: 0xfff3e2, snowOp: 0.88, stars: 0, moon: 0, fogDensity: 0.0115, exposure: 1.2, wind: 1.0, squall: 0, mist: 0xe9edf4, mistAmt: 0.07, tint: [1.03, 0.965, 0.92], skyBright: 0.88, skySat: 0.96, skyMix: 0.0, toast: '雪霁夕照 · 暖阳斜照雪瓦、溪桥与红枫' },
  morning: { top: 0x4a79a8, bottom: 0xefdcc8, glow: 0xffe6c6, fog: 0xb4c3d2, sun: 0xffe6c6, sunPower: 2.7, hemiSky: 0xd3e2f4, hemiGround: 0x6b6d76, hemi: 1.18, fill: 0.66, env: 0.56, sky: 0.34, lantern: 0.35, beams: 0.42, snow: 0xffffff, snowOp: 0.82, stars: 0, moon: 0, fogDensity: 0.016, exposure: 1.0, wind: 0.8, squall: 0, mist: 0xf4f6fa, mistAmt: 0.085, tint: [0.97, 1.01, 1.06], skyBright: 1.04, skySat: 1.0, skyMix: 0.0, toast: '晨雪初晴 · 清冷天光照亮石桥与游鱼' },
  bluehour: { top: 0x1a2a4c, bottom: 0x52648a, glow: 0x8096c6, fog: 0x34445f, sun: 0x93aad9, sunPower: 1.0, hemiSky: 0x6f8ec4, hemiGround: 0x2a3040, hemi: 0.74, fill: 0.3, env: 0.38, sky: 0.34, lantern: 1.72, beams: 0.25, snow: 0xc6d6f2, snowOp: 0.82, stars: 0.35, moon: 0.25, fogDensity: 0.019, exposure: 1.12, wind: 1.05, squall: 0, mist: 0xaab9d6, mistAmt: 0.08, tint: [0.34, 0.43, 0.69], skyBright: 0.64, skySat: 0.72, skyMix: 0.03, toast: '蓝调暮雪 · 桥灯与石灯次第亮起' },
  night: { top: 0x070d1d, bottom: 0x182640, glow: 0xa4b8e2, fog: 0x121c2e, sun: 0xa9c0f2, sunPower: 0.72, hemiSky: 0x5877b4, hemiGround: 0x1b2233, hemi: 0.46, fill: 0.22, env: 0.28, sky: 0.28, lantern: 2.15, beams: 0.14, snow: 0xb4caef, snowOp: 0.82, stars: 1, moon: 0.9, fogDensity: 0.018, exposure: 1.08, wind: 0.95, squall: 0, mist: 0x8aa1c8, mistAmt: 0.065, tint: [0.15, 0.22, 0.45], skyBright: 0.36, skySat: 0.45, skyMix: 0.12, toast: '月夜雪寺 · 长明灯映着桥下流水' },
  blizzard: { top: 0x58616e, bottom: 0xa9abae, glow: 0xd9c7ae, fog: 0x8e959d, sun: 0xd9d2c6, sunPower: 1.5, hemiSky: 0xc9d2dc, hemiGround: 0x60646c, hemi: 1.1, fill: 0.56, env: 0.5, sky: 0.16, lantern: 1.6, beams: 0.18, snow: 0xf3f6fb, snowOp: 0.97, stars: 0, moon: 0, fogDensity: 0.030, exposure: 1.04, wind: 2.0, squall: 1, mist: 0xe6ebf2, mistAmt: 0.14, tint: [0.64, 0.67, 0.72], skyBright: 0.56, skySat: 0.3, skyMix: 0.72, toast: '风雪迷寺 · 飞雪遮蔽远山与石桥' }
};
function setMood(name) {
  const m = moods[name];
  if (!m) return;
  activeMood = name;
  skyUniforms.topColor.value.copy(rawColor(m.top));
  skyUniforms.bottomColor.value.copy(rawColor(m.bottom));
  skyUniforms.glowColor.value.copy(rawColor(m.glow));
  skyUniforms.fogColor.value.copy(rawColor(m.fog));
  skyUniforms.uTint.value.set(m.tint[0], m.tint[1], m.tint[2]);
  skyUniforms.uBright.value = m.skyBright;
  skyUniforms.uSat.value = m.skySat;
  skyUniforms.uSkyMix.value = m.skyMix;
  skyUniforms.glowStrength.value = m.sky;
  scene.fog.color.setHex(m.fog);
  sun.color.setHex(m.sun); sun.intensity = m.sunPower;
  hemi.color.setHex(m.hemiSky); hemi.groundColor.setHex(m.hemiGround); hemi.intensity = m.hemi;
  fill.intensity = m.fill;
  scene.environmentIntensity = m.env;
  starMat.opacity = m.stars;
  moon.material.opacity = m.moon;
  beamMaterials.forEach(({ material, base, color }) => { material.opacity = base * m.beams; material.color.setHex(moonish(name) ? 0xc7d8f2 : 0xffd7a4); });
  snowUniforms.uColor.value.setHex(m.snow);
  snowUniforms.uOpacity.value = m.snowOp;
  snowUniforms.uSquall.value = m.squall;
  snowWind = m.wind;
  mistAmount = m.mistAmt;
  mistSprites.forEach(({ mat }) => mat.color.setHex(m.mist));
  emissiveMats.forEach(({ mat, base }) => { mat.emissiveIntensity = base * m.lantern; });
  waterSystem.setMood(m, moonish(name));
  atmosphere.applyMood(name);
  document.querySelectorAll('.mood').forEach(btn => btn.classList.toggle('active', btn.dataset.mood === name));
  if (m.toast) showToast(m.toast);
}
function moonish(name) { return name === 'night' || name === 'bluehour' || name === 'blizzard'; }

const emissiveMats = [];
let toastTimer;
function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3400);
}
function setProgress(value, label) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  loadFill.style.width = `${pct}%`;
  loadPercent.textContent = `${pct}%`;
  if (label) loadStatus.textContent = label;
}

// ---------------------------------------------------------------------------
// Load snow temple model
// ---------------------------------------------------------------------------
const PACK_CONFIG = typeof __SNOW_PACK__ !== 'undefined' ? __SNOW_PACK__ : null;
if (PACK_CONFIG) {
  // Protected build: deter casual scraping / asset extraction.
  document.addEventListener('contextmenu', event => {
    if (!/^(INPUT|TEXTAREA)$/.test(event.target && event.target.tagName || '')) event.preventDefault();
  }, { passive: false });
  document.addEventListener('keydown', event => {
    const key = (event.key || '').toUpperCase();
    if (event.key === 'F12' || (event.ctrlKey && event.shiftKey && ['I', 'J', 'C'].includes(key)) || (event.ctrlKey && ['U', 'S'].includes(key))) event.preventDefault();
  }, true);
}
const modelLoader = new GLTFLoader();
modelLoader.setMeshoptDecoder(MeshoptDecoder);
const handleModelProgress = event => {
  if (event.total) setProgress(event.loaded / event.total * 94, '正在载入溪桥、游鱼与古寺');
  else setProgress(Math.min(92, event.loaded / 52000000 * 90), '正在载入雪院');
};
const handleModelError = error => {
  console.error(error);
  loadStatus.textContent = '模型未能载入';
  loadError.innerHTML = PACK_CONFIG ? '场景资源未能解锁，请刷新重试；若仍失败请检查网络。' : '请通过本地服务器打开本页面，并确认 assets/crimson_sanctuary_snow_v4.glb 存在。<br>不要直接双击 HTML 使用 file:// 协议。';
};
// The rigged koi school is loaded alongside the temple (inside the same protected pack when built).
let koiBuffer = null, koiGltfLoaded = false;
let birds = null, birdsLoaded = false, birdsLoading = false;
const BIRD_GLBS = ['hwamei', 'uguisu', 'mejiro'];
const BIRD_CALLS = ['call_hwamei_a', 'call_hwamei_b', 'call_whistle', 'call_chatter'];
let altarBuffer = null, altarGltf = null;
let pavilion = null, fortune = null, snowInteract = null, altar = null, fortuneOpenTimer = 0, lastFortuneView = null;
let lastTier = '', lastSign = null, encoreTimer = 0, blessingToken = 0, signFX = null, lastResponse = null;
const onKoiLoaded = gltf => { koiGltfLoaded = true; koiLoading = false; koiSchool.load(gltf); };
const handleKoiError = error => { koiLoading = false; console.warn('koi school asset unavailable', error); };
// XOR/LCG stream shared by every protected pack (scene, koi).
function snowDecrypt(bytes, key, seedIn) {
  let seed = (seedIn >>> 0) || 1;
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223 + key[i & (key.length - 1)]) >>> 0;
    bytes[i] ^= (seed >>> 24) & 255;
  }
  return bytes;
}
function fetchPack(url, onProgress) {
  // same-origin credentials: hosted share links authorise sub-resources with a cookie
  return fetch(url, { credentials: 'same-origin' }).then(response => {
    if (!response.ok) throw new Error('pack request ' + response.status);
    const total = Number(response.headers.get('content-length')) || 0;
    if (!response.body || !response.body.getReader) return response.arrayBuffer();
    const reader = response.body.getReader(); const chunks = []; let received = 0;
    return (async () => {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); received += value.length;
        if (onProgress) onProgress(received, total);
      }
      const merged = new Uint8Array(received); let offset = 0;
      for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length; }
      return merged.buffer;
    })();
  });
}
let koiLoading = false;
function loadKoiNow() {
  if (koiGltfLoaded || koiLoading) return;
  koiLoading = true;
  if (PACK_CONFIG && PACK_CONFIG.koiUrl && !koiBuffer) {
    // Progressive load: the rigged koi have their own small pack, fetched after the first paint.
    fetchPack(PACK_CONFIG.koiUrl).then(buffer => {
      const bytes = snowDecrypt(new Uint8Array(buffer), PACK_CONFIG.key || [], PACK_CONFIG.seed >>> 0);
      if (bytes.length < 4 || bytes[0] !== 0x67 || bytes[1] !== 0x6C || bytes[2] !== 0x54 || bytes[3] !== 0x46) throw new Error('koi pack header');
      modelLoader.parse(bytes.buffer, './assets/', onKoiLoaded, handleKoiError);
    }).catch(handleKoiError);
    return;
  }
  if (koiBuffer) modelLoader.parse(koiBuffer, './assets/', onKoiLoaded, handleKoiError);
  else if (!PACK_CONFIG) modelLoader.load('./assets/koi/koi_anim_cc0.glb', onKoiLoaded, undefined, handleKoiError);
  else koiLoading = false;
}
function startKoiLoad() { if (koiBuffer || !PACK_CONFIG) loadKoiNow(); }   // legacy packs that still embed the koi
// Let the scene, pavilion and 求签台 paint first; the school swims in a beat later.
function scheduleKoiLoad() {
  if (koiGltfLoaded || koiBuffer) { if (koiBuffer) loadKoiNow(); return; }
  const delay = reduceMotion ? 120 : (isMobile ? 620 : 480);
  setTimeout(() => { if (!koiGltfLoaded) loadKoiNow(); }, delay);
}
// 林鸟 (画眉 / 日本树莺 / 暗绿绣眼): own small pack (3 rigged GLBs + 4 call clips cut from the
// same CC0 bamboo recording as the score), fetched a beat after the koi so the first paint stays light.
function parseBirdPack(bytes) {
  const data = { glbs: {}, calls: {} };
  if (bytes.length < 8 || bytes[0] !== 0x53 || bytes[1] !== 0x4E || bytes[2] !== 0x56 || bytes[3] !== 0x42) throw new Error('bird pack header');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = dv.getUint32(4, true); let off = 8;
  const dec = new TextDecoder();
  for (let i = 0; i < n; i++) {
    const nl = dv.getUint16(off, true); off += 2;
    const name = dec.decode(bytes.subarray(off, off + nl)); off += nl;
    const len = dv.getUint32(off, true); off += 4;
    const blob = bytes.buffer.slice(bytes.byteOffset + off, bytes.byteOffset + off + len); off += len;
    const [kind, key] = name.split(':');
    if (kind === 'glb') data.glbs[key] = blob; else if (kind === 'call') data.calls[key] = blob;
  }
  return data;
}
function loadBirdsNow() {
  if (birdsLoaded || birdsLoading || !birds) return;
  birdsLoading = true;
  const finish = data => { birdsLoaded = true; birdsLoading = false; try { birds.load(data); } catch (e) { console.warn('birds init failed', e); } };
  if (PACK_CONFIG && PACK_CONFIG.birdUrl) {
    fetchPack(PACK_CONFIG.birdUrl).then(buffer => {
      const bytes = snowDecrypt(new Uint8Array(buffer), PACK_CONFIG.key || [], PACK_CONFIG.seed >>> 0);
      finish(parseBirdPack(bytes));
    }).catch(error => { birdsLoading = false; console.warn('bird pack unavailable', error); });
    return;
  }
  // dev build: plain files under ./assets/birds/
  Promise.all([
    ...BIRD_GLBS.map(k => fetch(`./assets/birds/${k}.glb`).then(r => { if (!r.ok) throw new Error('bird ' + k); return r.arrayBuffer(); })),
    ...BIRD_CALLS.map(k => fetch(`./assets/birds/calls/${k}.mp3`).then(r => { if (!r.ok) throw new Error('call ' + k); return r.arrayBuffer(); }))
  ]).then(bufs => {
    const data = { glbs: {}, calls: {} };
    BIRD_GLBS.forEach((k, i) => { data.glbs[k] = bufs[i]; });
    BIRD_CALLS.forEach((k, i) => { data.calls[k] = bufs[BIRD_GLBS.length + i]; });
    finish(data);
  }).catch(error => { birdsLoading = false; console.warn('bird assets unavailable', error); });
}
function scheduleBirdsLoad() {
  if (birdsLoaded || birdsLoading) return;
  setTimeout(() => { if (!birdsLoaded && !birdsLoading) loadBirdsNow(); }, isMobile ? 2300 : 1500);
}
// Altar & physical 签筒 (altar.glb, Meshopt-compressed; packed with the other assets when built)
const onAltarLoaded = gltf => {
  altarGltf = gltf;
  if (!pavilion || !fortune || !snowInteract) return;
  altar = createAltar({ pavilion, gltf, renderer, camera, controls, canvas, isMobile, fortune, koiSchool, snowInteract, showToast });
  if (new URLSearchParams(location.search).get('view') === 'fortune') { lastFortuneView = resolveView('fortune'); setTimeout(enterFortuneRitual, 900); }
};
const handleAltarError = error => { console.warn('altar asset unavailable', error); };
function startAltarLoad() {
  if (altar) return;
  if (altarBuffer) modelLoader.parse(altarBuffer, './assets/', onAltarLoaded, handleAltarError);
  else if (!PACK_CONFIG) modelLoader.load('./assets/altar/altar.glb', onAltarLoaded, undefined, handleAltarError);
}
const onModelLoaded = gltf => {
  model = gltf.scene;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  model.traverse(obj => {
    if (!obj.isMesh) return;
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const material of materials) {
      if (!material) continue;
      const name = material.name || '';
      if (/MapleSpray/i.test(name)) {
        material.transparent = false;
        material.alphaTest = 0.36;
        material.depthWrite = true;
        material.depthTest = true;
        material.side = THREE.DoubleSide;
        material.roughness = /forest/i.test(name) ? 0.74 : 0.64;
        material.metalness = 0.0;
        material.envMapIntensity = 0.5;
        material.shadowSide = THREE.DoubleSide;
      }
      if (/Snow/i.test(name)) {
        material.metalness = 0.0;
        material.roughness = /fresh roof/i.test(name) ? 0.84 : 0.88;
        material.envMapIntensity = 0.35;
      }
      if (/Frozen path/i.test(name)) {
        material.roughness = 0.06; material.metalness = 0.3; material.envMapIntensity = 1.9;
      }
      if (/Icicles/i.test(name)) {
        material.roughness = 0.08; material.metalness = 0.15; material.envMapIntensity = 1.7;
      }
      if (/Pine • deep needles/i.test(name)) {
        material.roughness = 0.86; material.envMapIntensity = 0.25;
      }
      if (/RiverWater/i.test(name)) {
        // Static baked water ribbon is retired: the live water system renders the stream instead.
        waterMaterial = material;
      }
      if (/RiverBed/i.test(name)) {
        // The riverbed is only ever seen through the live water: keep it matte and dark so
        // its scan highlights do not turn into glittering specks under refraction.
        material.color.setRGB(0.115, 0.135, 0.155);
        material.roughness = 0.80;
        material.metalness = 0.0;
        material.envMapIntensity = 0.08;
      }
      if (/Reed /i.test(name)) { material.roughness = 0.9; material.envMapIntensity = 0.15; }
      if (/Koi/i.test(name)) { material.envMapIntensity = 0.8; }
      if (material.emissive && (material.emissive.r + material.emissive.g + material.emissive.b) > 0.05) {
        emissiveMats.push({ mat: material, base: material.emissiveIntensity ?? 1 });
      }
      material.needsUpdate = true;
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
        if (material[key]) material[key].anisotropy = anisotropy;
      }
    }
    const mn = (obj.material && obj.material.name) || '';
    // Static koi and the baked water ribbon inside the GLB are replaced by the live
    // skinned koi school and the real-time interactive water surface.
    obj.visible = !/Koi|RiverWater/i.test(mn);
    obj.castShadow = !/MapleSpray|Snow|Frozen path|Icicles|Lantern|Shoji|Sanctuary|Frozen|Koi|RiverWater|RiverBed/i.test(mn);
    obj.receiveShadow = !/Frozen path|Icicles|Koi|RiverWater/i.test(mn);
  });
  scene.add(model);
  modelLoadedAt = performance.now();
  // 雪隐签亭 beside the east bridge landing + snow-ground interaction layer
  pavilion = createPavilion({ scene, model, renderer, isMobile, position: { x: 3.35, y: 0.10, z: 15.7 }, rotationY: -0.233 });
  fortune = createFortuneUI({
    showToast,
    onReveal: (sign, meta) => { lastTier = sign.tier; lastSign = sign; if (altar) altar.celebrate(sign.tier, meta); },
    onClose: ({ again, readOnly, respond, sign } = {}) => {
      if (altar) altar.endRitual();
      if (again) return;                        // 再摇一签: keep the ritual framing, just go straight back in
      const s = sign || lastSign;
      if (respond) {                            // 应签 button on the card (fresh or from 藏签册): replay the sign's scene answer
        document.body.classList.remove('fortune-focus');
        playSignResponse(s);
        return;
      }
      if (readOnly) {                           // just flicking through 藏签册 / 今日已签: no response replay
        cancelBlessing();
        document.body.classList.remove('fortune-focus');
        if (lastFortuneView) flyCamera(lastFortuneView, 700);
        return;
      }
      // Closing a freshly drawn card: every sign — including 上上 / 大吉 / 特签 — answers in the scene (应签).
      playSignResponse(s);
    },
    onBarClose: () => {
      cancelBlessing();
      document.body.classList.remove('fortune-focus');
      if (altar) altar.endRitual();
      if (lastFortuneView) flyCamera(lastFortuneView, 850);
    },
    onAgain: () => { cancelBlessing(); clearTimeout(encoreTimer); lastTier = ''; lastSign = null; if (altar) altar.endRitual(); setTimeout(enterFortuneRitual, 260); },
    onDailyDraw: () => {
      if (altar && altar.dailyDraw && altar.dailyDraw()) return;
      if (fortune && fortune.openDailyCard && fortune.openDailyCard()) return;
      showToast('签筒正在布置，请稍候再取今日签');
    }
  });
  birds = createBirds({
    scene, camera, canvas, snowInteract, showToast, isMobile,
    getBlocked: () => (altar && altar.ritualActive) || (fortune && fortune.isOpen) || document.body.classList.contains('blessing-focus'),
    onFlockReady: () => {
      setTimeout(() => showToast('林鸟三友已至 · 画眉 / 日本树莺 / 暗绿绣眼 — 点鸟、点枝或点「林鸟三友」近观'), 3300);
    }
  });
  snowInteract = createSnowInteract({
    scene, model, camera, canvas, controls, pavilion,
    streamCenter: streamCenterZ, streamHalf: streamHalfWidth, isMobile,
    getLowQuality: () => lowQuality, showToast, openFortune: () => goToView('fortune'),
    isBlocked: () => (altar && altar.ritualActive) || (fortune && fortune.isOpen),
    onBranchTap: p => (birds && birds.ready) ? birds.startle(p.x, p.y, p.z, 3.8) > 0 : false
  });
  scheduleKoiLoad();
  scheduleBirdsLoad();
  startAltarLoad();
  setMood(activeMood);
  applyExposure();
  if (lowQuality) applyLowQuality();
  else renderer.shadowMap.needsUpdate = true;
  setProgress(100, '溪桥雪院已就绪');
  loaderEl.classList.add('done');
  setTimeout(() => loaderEl.remove(), 950);
  if (isMobile) {
    setTimeout(() => { if (!transition) showToast('轻点水面 · 泛起涟漪惊散锦鲤'); }, 1600);
    setTimeout(() => { if (!transition) showToast('单指拖动环视 · 双指捏合缩放'); }, 5600);
    setTimeout(() => { if (!transition) showToast('点右上「氛围设置」切换五种雪天光线 · 底部可换镜头'); }, 9600);
  } else {
    showToast('轻点水面起涟漪 · 长按拖动划出水痕，锦鲤会摆尾躲开');
    setTimeout(() => { if (!transition) showToast('溪桥、游鱼与雪瓦红枫已载入 · 拖动环视，或点右上角听《雪落古寺》'); }, 4600);
  }
};
if (PACK_CONFIG) {
  const pack = PACK_CONFIG;
  const key = pack.key || [];
  fetchPack(pack.sceneUrl || pack.url, (loaded, total) => handleModelProgress({ loaded, total: total || 7000000 }))
    .then(buffer => {
      const bytes = snowDecrypt(new Uint8Array(buffer), key, pack.seed >>> 0);
      let sceneBuffer = bytes.buffer;
      const dv = new DataView(bytes.buffer);
      if (bytes.length > 12 && bytes[0] === 0x53 && bytes[1] === 0x4E && bytes[2] === 0x56 && bytes[3] === 0x37) {
        // Pack v4 (progressive): "SNV7" | u32 sceneLen | u32 altarLen | scene GLB | altar GLB
        // The rigged koi travel in their own pack (PACK_CONFIG.koiUrl) and load after first paint.
        const sceneLen = dv.getUint32(4, true), altarLen = dv.getUint32(8, true);
        if (12 + sceneLen + altarLen > bytes.length) throw new Error('pack length');
        sceneBuffer = bytes.buffer.slice(12, 12 + sceneLen);
        altarBuffer = bytes.buffer.slice(12 + sceneLen, 12 + sceneLen + altarLen);
      } else if (bytes.length > 12 && bytes[0] === 0x53 && bytes[1] === 0x4E && bytes[2] === 0x56 && bytes[3] === 0x36) {
        // legacy v3: "SNV6" | u32 sceneLen | u32 koiLen | scene | koi | altar
        const sceneLen = dv.getUint32(4, true), koiLen = dv.getUint32(8, true);
        if (12 + sceneLen + koiLen > bytes.length) throw new Error('pack length');
        sceneBuffer = bytes.buffer.slice(12, 12 + sceneLen);
        koiBuffer = bytes.buffer.slice(12 + sceneLen, 12 + sceneLen + koiLen);
        altarBuffer = bytes.buffer.slice(12 + sceneLen + koiLen);
      } else if (bytes.length > 8 && bytes[0] === 0x53 && bytes[1] === 0x4E && bytes[2] === 0x56 && bytes[3] === 0x35) {
        const sceneLen = dv.getUint32(4, true);
        if (8 + sceneLen > bytes.length) throw new Error('pack length');
        sceneBuffer = bytes.buffer.slice(8, 8 + sceneLen);
        koiBuffer = bytes.buffer.slice(8 + sceneLen);
      } else if (bytes.length < 4 || bytes[0] !== 0x67 || bytes[1] !== 0x6C || bytes[2] !== 0x54 || bytes[3] !== 0x46) {
        throw new Error('pack header');
      }
      modelLoader.parse(sceneBuffer, './assets/', onModelLoaded, handleModelError);
    }).catch(handleModelError);
} else {
  modelLoader.load('./assets/crimson_sanctuary_snow_v4.glb?v=4', onModelLoaded, handleModelProgress, handleModelError);
}

// ---------------------------------------------------------------------------
// Camera views
// ---------------------------------------------------------------------------
const views = {
  main: { position: [0.55, 6.0, 27.5], target: [0, 4.2, -4.8], label: '参考构图 · 雪暮中的石桥古寺与红枫' },
  stroll: { position: [0.25, 2.95, 11.4], target: [0.4, 5.2, -8.6], label: '庭院漫游 · 立雪桥望重檐山门' },
  overview: { position: [23.5, 16.6, 26.5], target: [-1.2, 4.4, -10.8], label: '建筑鸟瞰 · 溪桥、回廊、角楼与宝塔' },
  bridge: { position: [8.8, 1.85, 16.2], target: [2.2, 0.45, 12.0], label: '溪桥锦鲤 · 石拱桥下流水游鱼与雪岸' },
  pagoda: { position: [1.8, 6.8, 4.6], target: [-17.0, 12.0, -21.0], label: '雪塔回廊 · 四重宝塔与朱墙雪檐' },
  temple: { position: [1.4, 5.2, -1.8], target: [0, 8.2, -13.2], label: '重檐山寺 · 雪瓦、冰凌、脊兽与斗拱' },
  maple: { position: [-4.9, 1.95, 3.1], target: [-8.4, 7.6, -1.5], label: '雪中古枫 · 白雪红枫与枝干积雪' },
  lantern: { position: [-4.6, 2.6, 3.6], target: [-5.78, 2.3, -0.55], label: '长明石灯 · 暖光落在雪径上' },
  fortune: { position: [2.05, 2.50, 22.48], target: [3.246, 2.05, 16.138], label: '雪隐签亭 · 摇一支丁未开年签' }
};
function resolveView(name) {
  const view = views[name];
  if (!view) return null;
  if (!isMobile || !isPortraitMobile()) return { position: [...view.position], target: [...view.target], label: view.label };
  // Portrait hero: step just above the snow bridge landing so the pools sit right above the dock
  // and the mountain gate fills the vertical center instead of leaving a wide empty snow foreground.
  if (name === 'main') return { position: [0.55, 5.5, 27.2], target: [0, 5.05, -3.8], label: view.label };
  // Other portrait views see a narrow horizontal slice at desktop distance, so pull their camera
  // back along its own sight line (and lift low eye-level views above the snow).
  // Portrait establishing shot: far enough back to hold the whole snow roof plus the trail-signpost.
  if (name === 'fortune') return { position: [1.417, 2.70, 24.80], target: [3.289, 2.10, 16.045], label: view.label };
  const factors = { main: 1.55, stroll: 1.38, overview: 1.55, bridge: 1.6, pagoda: 1.5, temple: 2.1, maple: 2.35, lantern: 2.1 };
  const t = new THREE.Vector3(...view.target);
  const p = new THREE.Vector3(...view.position);
  const p2 = t.clone().add(p.clone().sub(t).multiplyScalar(factors[name] || 1.5));
  if (name !== 'overview' && name !== 'bridge') p2.y = Math.max(p2.y, 2.6);
  return { position: p2.toArray(), target: t.toArray(), label: view.label };
}
function flyCamera(view, duration = 950) {
  transition = {
    start: performance.now(), duration: reduceMotion ? 50 : duration,
    fromPosition: camera.position.clone(), toPosition: new THREE.Vector3(...view.position),
    fromTarget: controls.target.clone(), toTarget: new THREE.Vector3(...view.target)
  };
}
// Ritual framing: step in from the wide pavilion shot to the altar so the tube shake and the
// stick's arc onto the tabletop read clearly. Portrait phones get a centre on the tube.
function ritualView() {
  if (!pavilion) return null;
  const P = pavilion.group; P.updateMatrixWorld();
  const portrait = isMobile && innerHeight > innerWidth;
  const camLocal = portrait ? [0.15, 1.62, 2.55] : [0.03, 1.66, 2.25];
  const tgtLocal = portrait ? [0.15, 1.36, 0.46] : [0.04, 1.32, 0.46];
  return {
    position: new THREE.Vector3(...camLocal).applyMatrix4(P.matrixWorld).toArray(),
    target: new THREE.Vector3(...tgtLocal).applyMatrix4(P.matrixWorld).toArray()
  };
}
function enterFortuneRitual() {
  if (!altar || !fortune || fortune.isOpen) return;
  cancelBlessing(); clearTimeout(encoreTimer);
  document.body.classList.add('fortune-focus');
  const rv = ritualView();
  if (rv) flyCamera(rv, 1100);
  altar.startRitual();
}
// ---- 应签 · sign response -------------------------------------------------
// Every one of the 64 signs answers in the live scene: the camera moves to the place the
// sign speaks of (pavilion, bridge, stream, maple, stone lantern, pagoda, temple gate…),
// the caption names the sign, sign_fx.js runs that sign's choreography, and for
// 上上 / 大吉 / 特签 the staged blessing is layered on top. From 藏签册 the same show can
// be replayed with the 应签 button on any collected card.
function ensureSignFX() {
  if (!signFX) signFX = createSignFX({
    scene, pavilion, waterSystem, koiSchool, snowInteract, getAltar: () => altar, getBirds: () => birds
  });
  return signFX;
}
// ---- 上上 / 大吉 / 特签 专属机位: slow push-in on the pavilion, lanterns lighting in sequence.
function blessingView() {
  if (!pavilion) return null;
  const P = pavilion.group; P.updateMatrixWorld();
  const portrait = isMobile && innerHeight > innerWidth;
  const camLocal = portrait ? [0.95, 2.15, 6.6] : [-0.55, 2.02, 5.3];
  const tgtLocal = portrait ? [0.02, 2.18, 0.2] : [0.0, 2.02, 0.3];
  return {
    position: new THREE.Vector3(...camLocal).applyMatrix4(P.matrixWorld).toArray(),
    target: new THREE.Vector3(...tgtLocal).applyMatrix4(P.matrixWorld).toArray()
  };
}
function showBlessCap(sign, tier, on, caption = '') {
  let el = document.getElementById('blessCap');
  if (!el) { el = document.createElement('div'); el.id = 'blessCap'; el.className = 'bless-cap'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  if (on && sign) {
    const rank = {
      ss: '上上 · SUPREME FORTUNE', dj: '大吉 · GREAT FORTUNE', ji: '吉 · AUSPICIOUS FORTUNE',
      xj: '小吉 · MINOR FORTUNE', ping: '平 · STILL FORTUNE', sp: '特签 · SPECIAL FORTUNE'
    }[tier] || '';
    const verse = sign.poem && sign.poem.length >= 4 ? `<span class="bc-verse">${sign.poem[2]}　·　${sign.poem[3]}</span>` : '';
    el.innerHTML = `<div class="bc-overline"><i></i>应签 · SIGN ANSWERED<i></i></div>`
      + `<div class="bc-tier">${rank}</div>`
      + `<div class="bc-title">${sign.title}</div>`
      + `<div class="bc-line"></div>`
      + `<div class="bc-sub">${caption}${verse}</div>`;
    el.classList.add('on');
  } else el.classList.remove('on');
}
function cancelBlessing() {
  blessingToken++;
  document.body.classList.remove('blessing-focus');
  const el = document.getElementById('blessCap'); if (el) el.classList.remove('on');
  if (signFX) signFX.stop();
}
function playSignResponse(sign, opts = {}) {
  if (!sign || !pavilion) return;
  cancelBlessing();
  const token = ++blessingToken;
  const fx = ensureSignFX();
  const prog = fx.program(sign);
  const tier = sign.tier || 'ping';
  const high = tier === 'ss' || tier === 'dj' || tier === 'sp';
  const baseDur = prog.dur || 4500;
  const dur = high && prog.view !== 'show' ? baseDur + 600 : baseDur;
  document.body.classList.add('blessing-focus');
  document.body.classList.remove('fortune-focus');
  showBlessCap(sign, tier, true, prog.caption);
  const view = (prog.view === 'show' ? blessingView() : resolveView(prog.view)) || lastFortuneView || resolveView('fortune');
  if (view) flyCamera(view, 1500);
  lastResponse = { title: sign.title, view: prog.view, caption: prog.caption, dur, at: performance.now() };
  setTimeout(() => {
    if (token !== blessingToken) return;
    if (high && altar && altar.blessingShow) altar.blessingShow(tier === 'sp' ? 'ss' : tier);
    fx.run(sign);
  }, 640);
  setTimeout(() => { if (token === blessingToken) showBlessCap(null, tier, false); }, Math.max(1600, dur - 950));
  setTimeout(() => {
    if (token !== blessingToken) return;
    document.body.classList.remove('blessing-focus');
    const wide = lastFortuneView || resolveView('fortune'); if (wide) flyCamera(wide, 1200);
    showToast(`应签 · 「${sign.title}」｜${prog.caption}`);
  }, dur);
}
const BIRD_CN = { hwamei: '画眉', uguisu: '日本树莺', mejiro: '暗绿绣眼' };
// 林鸟三友 hotspot: glide in to a close-up of whichever songbird is best framed right now.
function focusBird() {
  if (!birds || !birds.ready) { showToast('林鸟三友 · 正掠过檐角，稍候片刻'); return; }
  if ((fortune && fortune.isOpen) || (altar && altar.ritualActive)) return;
  const b = birds.spotlight();
  if (!b) { showToast('林鸟三友 · 正在枝头歇息，转一转镜头找找'); return; }
  const p = b.obj.position.clone();
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
  const camPos = new THREE.Vector3(p.x + fx * 1.55 + fz * 0.8, p.y + 0.34, p.z + fz * 1.55 - fx * 0.8);
  const tgt = p.clone(); tgt.y += 0.1 * b.scale;
  cancelBlessing(); clearTimeout(encoreTimer); lastTier = ''; lastSign = null;
  document.body.classList.remove('fortune-focus', 'blessing-focus');
  controls.minDistance = 0.8;
  flyCamera({ position: camPos.toArray(), target: tgt.toArray() }, 1100);
  document.querySelectorAll('.view-btn').forEach(btn => btn.classList.remove('active'));
  showToast(`林鸟三友 · ${BIRD_CN[b.sp] || '林鸟'} — 轻点栖鸟或树枝可惊飞，再点「林鸟三友」换一只`);
  birds.signAction('sing', 1);
}
document.querySelector('#hotspotBirds').addEventListener('click', e => { e.stopPropagation(); focusBird(); });
function goToView(name) {
  const view = resolveView(name);
  if (!view) return;
  if (name === 'fortune') lastFortuneView = view;
  controls.minDistance = name === 'fortune' ? 1.15 : 3.0;   // allow the ritual push-in close to the altar
  transition = {
    start: performance.now(), duration: reduceMotion ? 50 : (isMobile ? 1250 : 1600),
    fromPosition: camera.position.clone(), toPosition: new THREE.Vector3(...view.position),
    fromTarget: controls.target.clone(), toTarget: new THREE.Vector3(...view.target)
  };
  document.querySelectorAll('.view-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.view === name));
  clearTimeout(fortuneOpenTimer);
  if (altar && name !== 'fortune') altar.endRitual();
  if (name !== 'fortune') { cancelBlessing(); document.body.classList.remove('fortune-focus'); clearTimeout(encoreTimer); lastTier = ''; lastSign = null; }
  if (name === 'fortune') {
    fortuneOpenTimer = setTimeout(() => {
      if (altar && fortune && !fortune.isOpen) enterFortuneRitual();
      else if (!altar) showToast('签亭正在布置，请稍候再摇签');
    }, reduceMotion ? 80 : (isMobile ? 1000 : 1200));
  }
  showToast(view.label);
}
document.querySelectorAll('[data-view]').forEach(btn => btn.addEventListener('click', () => goToView(btn.dataset.view)));

// ---------------------------------------------------------------------------
// Controls & UI
// ---------------------------------------------------------------------------
document.querySelector('#snowfall').addEventListener('input', event => {
  snowDensity = Number(event.target.value) / 100;
  document.querySelector('#snowOut').textContent = `${event.target.value}%`;
  updateSnowCount();
});
function updateSnowCount() {
  const active = Math.round(SNOW_MAX * snowDensity * snowQualityFactor);
  snowGeo.setDrawRange(0, Math.max(0, active));
  snowfall.visible = snowEnabled && active > 0;
}
document.querySelector('#snowToggle').addEventListener('click', event => {
  snowEnabled = !snowEnabled;
  event.currentTarget.classList.toggle('on', snowEnabled);
  updateSnowCount();
});
document.querySelector('#fog').addEventListener('input', event => {
  fogSlider = Number(event.target.value) / 100;
  document.querySelector('#fogOut').textContent = `${event.target.value}%`;
});
function applyExposure() {
  renderer.toneMappingExposure = moods[activeMood].exposure * exposureUser;
}
document.querySelector('#exposure').addEventListener('input', event => {
  exposureUser = Number(event.target.value) / 100;
  document.querySelector('#exposureOut').textContent = exposureUser.toFixed(2);
  applyExposure();
});
document.querySelectorAll('.mood').forEach(btn => btn.addEventListener('click', () => { setMood(btn.dataset.mood); applyExposure(); }));

// ---------------------------------------------------------------------------
// Original score "雪落古寺" — audio control
// ---------------------------------------------------------------------------
const audio = document.querySelector('#bgm');
const musicBtn = document.querySelector('#musicBtn');
const musicSwitch = document.querySelector('#musicToggle');
let musicEnabled = true;
let musicVolume = 0.6;
let musicUnlocked = false;
let musicWarned = false;
audio.volume = 0;

function syncMusicUI() {
  const playing = musicEnabled && !audio.paused;
  musicBtn.classList.toggle('playing', playing);
  musicBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
  musicSwitch.classList.toggle('on', musicEnabled);
}
function startMusic() {
  if (!musicEnabled || !audio.paused) { syncMusicUI(); return; }
  const p = audio.play();
  if (p && p.catch) p.catch(() => { syncMusicUI(); });
  else syncMusicUI();
  setTimeout(syncMusicUI, 60);
}
function stopMusic() {
  audio.pause();
  syncMusicUI();
}
function setMusicEnabled(state) {
  musicEnabled = state;
  if (musicEnabled) startMusic(); else stopMusic();
  syncMusicUI();
}
function unlockMusic() {
  if (musicUnlocked) return;
  musicUnlocked = true;
  if (musicEnabled && audio.paused) {
    startMusic();
    if (!musicWarned) showToast('原创配乐《雪落古寺》 · 雪落无声，钟声入心');
  }
}
addEventListener('pointerdown', unlockMusic, { once: true, capture: true });
addEventListener('keydown', event => { if (event.key.toLowerCase() === 'm') { setMusicEnabled(!musicEnabled); } }, false);
audio.addEventListener('play', syncMusicUI);
audio.addEventListener('pause', syncMusicUI);
audio.addEventListener('error', () => { document.querySelector('#musicLabel').textContent = '配乐未找到'; musicWarned = true; });
musicBtn.addEventListener('click', event => { event.stopPropagation(); setMusicEnabled(!musicEnabled); });
musicSwitch.addEventListener('click', () => setMusicEnabled(!musicEnabled));
document.querySelector('#volume').addEventListener('input', event => {
  musicVolume = Number(event.target.value) / 100;
  document.querySelector('#volumeOut').textContent = `${event.target.value}%`;
});

const aboutModal = document.querySelector('#aboutModal');
document.querySelector('#aboutBtn').addEventListener('click', () => aboutModal.classList.add('open'));
document.querySelector('#closeModal').addEventListener('click', () => aboutModal.classList.remove('open'));
aboutModal.addEventListener('click', event => { if (event.target === aboutModal) aboutModal.classList.remove('open'); });
const panelEl = document.querySelector('#panel');
const panelToggle = document.querySelector('#panelToggle');
const sheetBackdrop = document.querySelector('#sheetBackdrop');
const panelClose = document.querySelector('#panelClose');
function setSheetOpen(open) {
  panelEl.classList.toggle('collapsed', !open);
  if (isMobile) {
    sheetBackdrop.classList.toggle('show', open);
    panelToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    panelToggle.textContent = open ? '收起面板' : '氛围设置';
  }
}
if (isMobile) {
  setSheetOpen(false);
} else {
  panelEl.classList.remove('collapsed');
  panelToggle.setAttribute('aria-expanded', 'true');
}
panelToggle.addEventListener('click', event => {
  event.stopPropagation();
  setSheetOpen(panelEl.classList.contains('collapsed'));
});
panelClose.addEventListener('click', () => setSheetOpen(false));
sheetBackdrop.addEventListener('click', () => setSheetOpen(false));
canvas.addEventListener('contextmenu', event => event.preventDefault());

addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    aboutModal.classList.remove('open');
    if (isMobile && !panelEl.classList.contains('collapsed')) setSheetOpen(false);
  }
  if (event.key.toLowerCase() === 'r') goToView('main');
  if (event.code === 'Space' && !aboutModal.classList.contains('open')) {
    event.preventDefault(); controls.autoRotate = !controls.autoRotate;
    showToast(controls.autoRotate ? '自动环游已开启' : '自动环游已暂停');
  }
  if (event.key.toLowerCase() === 'h') {
    const hidden = document.body.classList.toggle('hide-ui');
    document.querySelectorAll('.topbar,.hero,.panel,.dock-wrap,.hint,.compass,.panel-toggle,#hotspots').forEach(el => el.style.display = hidden ? 'none' : '');
  }
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
canvas.addEventListener('dblclick', event => {
  if (!model) return;
  if (fortune && fortune.isOpen) return;
  pointer.set(event.clientX / innerWidth * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(model, true);
  if (hits.length) {
    transition = { start: performance.now(), duration: 900, fromPosition: camera.position.clone(), toPosition: camera.position.clone(),
      fromTarget: controls.target.clone(), toTarget: hits[0].point.clone() };
    showToast('观察中心已移至所选位置');
  }
});

const hotspotConfig = [
  { el: document.querySelector('#hotspotFortune'), position: new THREE.Vector3(3.170, 3.55, 16.459) },
  { el: document.querySelector('[data-view="temple"]'), position: new THREE.Vector3(0, 11.6, -13.5) },
  { el: document.querySelector('[data-view="maple"]'), position: new THREE.Vector3(-8.4, 7.8, 0.6) },
  { el: document.querySelector('[data-view="lantern"]'), position: new THREE.Vector3(-5.78, 3.2, -0.55) },
  { el: document.querySelector('[data-view="bridge"]'), position: new THREE.Vector3(0.0, 2.35, 9.15) },
  { el: document.querySelector('[data-view="pagoda"]'), position: new THREE.Vector3(-18.4, 16.2, -21.8) },
  { el: document.querySelector('#hotspotBirds'), spot: true }
];
const projected = new THREE.Vector3();
function updateHotspots() {
  for (const h of hotspotConfig) {
    if (!h.el) continue;
    let visible;
    if (h.spot) {
      const b = (birds && birds.ready) ? birds.spotlight() : null;
      const quiet = document.body.classList.contains('fortune-focus') || document.body.classList.contains('blessing-focus') || (fortune && fortune.isOpen);
      if (!b || quiet) { h.el.style.display = 'none'; continue; }
      projected.copy(b.obj.position); projected.y += 0.17 * b.scale; projected.project(camera);
      visible = projected.z < 1 && projected.z > -1 && Math.abs(projected.x) < 0.9 && Math.abs(projected.y) < 0.82;
      const lab = h.el.querySelector('.hotspot-label'), txt = `林鸟 · ${BIRD_CN[b.sp] || ''}`;
      if (lab && lab.textContent !== txt) lab.textContent = txt;
    } else {
      projected.copy(h.position).project(camera);
      visible = projected.z < 1 && projected.z > -1 && Math.abs(projected.x) < 0.94 && Math.abs(projected.y) < 0.9;
    }
    h.el.style.display = visible ? 'flex' : 'none';
    if (!visible) continue;
    h.el.style.left = `${(projected.x * 0.5 + 0.5) * innerWidth}px`;
    h.el.style.top = `${(-projected.y * 0.5 + 0.5) * innerHeight}px`;
  }
}

// ---------------------------------------------------------------------------
// Adaptive quality
// ---------------------------------------------------------------------------
function applyLowQuality(message) {
  const changed = !lowQuality;
  lowQuality = true;
  lowQualitySettled = true;
  renderer.shadowMap.enabled = false;
  sun.castShadow = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.2 : 0.85));
  renderer.setSize(innerWidth, innerHeight);
  snowUniforms.uDpr.value = Math.min(devicePixelRatio, isMobile ? 1.2 : 0.9);
  waterSystem.resize();
  snowQualityFactor = isMobile ? 0.55 : 0.5;
  updateSnowCount();
  mistSprites.forEach((m, i) => { m.sprite.visible = i < 4; });
  streamMist.forEach((m, i) => { m.sprite.visible = i < 3; });
  if (lanternLights.length > 8) lanternLights.forEach((l, i) => { if (i >= 8) l.light.intensity = 0; });
  if (changed && model) model.traverse(obj => { if (obj.isMesh && obj.material) obj.material.needsUpdate = true; });
  const badge = document.querySelector('.live');
  if (badge) badge.textContent = isMobile ? '手机优化 · 轻量实时' : '性能模式 · 轻量实时';
  if (message) showToast(message);
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
const snowColorTmp = new THREE.Color();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
  const t = clock.elapsedTime;
  const frameNow = performance.now();
  const rawDt = Math.max(0.001, (frameNow - lastFrameTime) / 1000);
  lastFrameTime = frameNow;
  if (model && !lowQualitySettled && !lockQuality && frameNow - modelLoadedAt > 1000) {
    if (rawDt < 0.24) {
      perfAccum += rawDt; perfFrames++;
      if (perfAccum > 1.7) {
        const fps = perfFrames / perfAccum;
        if (fps < 40) applyLowQuality(`当前约 ${Math.round(fps)} 帧，已自动切换性能模式`);
        else lowQualitySettled = true;
      }
    } else {
      slowFrames++;
      if (slowFrames >= 4) applyLowQuality('检测到持续卡顿，已自动切换性能模式');
    }
  }
  if (transition) {
    const raw = Math.min(1, (performance.now() - transition.start) / transition.duration);
    const k = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
    camera.position.lerpVectors(transition.fromPosition, transition.toPosition, k);
    controls.target.lerpVectors(transition.fromTarget, transition.toTarget, k);
    if (raw >= 1) transition = null;
  }
  controls.update();

  const m = moods[activeMood];
  // fog eases toward mood base * slider
  const targetFog = m.fogDensity * (0.35 + fogSlider * 1.35);
  scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetFog, 0.04);

  // snowfall
  snowUniforms.uTime.value += dt * (0.85 + 0.15 * snowWind) * (m.squall ? 1.25 : 1);
  snowUniforms.uWind.value = 0.25 + snowWind * 0.55;

  const weather = {
    wind: m.wind, squall: m.squall, lantern: m.lantern, sun: Math.min(1, m.sunPower / 3.2),
    snow: snowEnabled ? snowDensity : 0, snowColor: m.snow, fog: scene.fog.density, night: moonish(activeMood)
  };
  // rigged koi school (skinned clips + orbit + dart-away) and the live water simulation
  koiSchool.update(dt, t, weather);
  if (birds) birds.update(dt, t, weather, activeMood);
  waterSystem.step(dt, t, weather);
  if (pavilion) pavilion.update(dt, t, weather);
  if (snowInteract) snowInteract.update(dt);
  if (altar) altar.update(dt, t);
  if (signFX) signFX.update(dt, t);
  atmosphere.update(dt, t, weather);

  // lantern flicker
  lanternLights.forEach(({ light, base, phase }) => {
    light.intensity = base * m.lantern * (0.94 + Math.sin(t * 5 + phase) * 0.045 + Math.sin(t * 11 + phase) * 0.018);
  });

  // drifting ground mist
  mistSprites.forEach(({ sprite, mat, baseX, phase, baseOp }) => {
    sprite.position.x = baseX + Math.sin(t * 0.035 + phase) * 5.5 + Math.sin(t * 0.017 + phase * 2) * 2.4;
    mat.opacity = baseOp * (mistAmount / 0.085) * (0.8 + 0.2 * Math.sin(t * 0.22 + phase));
  });
  // vapour lifting off the snowmelt and sliding under the arch
  streamMist.forEach(({ sprite, mat, baseX, phase, baseOp, zOff }) => {
    const x = baseX + Math.sin(t * 0.055 + phase) * 2.6;
    sprite.position.set(x, 0.42 + Math.sin(t * 0.21 + phase) * 0.06, streamCenterZ(x) + zOff);
    mat.opacity = baseOp * (mistAmount / 0.085) * (0.72 + 0.28 * Math.sin(t * 0.24 + phase));
  });

  // audio fade
  const targetVol = musicEnabled && !audio.paused ? musicVolume : 0;
  audio.volume += (targetVol - audio.volume) * Math.min(1, dt * 1.8);
  if (audio.paused && audio.volume > 0.002) audio.volume = Math.max(0, audio.volume - dt * 0.9);

  document.querySelector('#needle').style.transform = `rotate(${-controls.getAzimuthalAngle() * 180 / Math.PI}deg)`;
  updateHotspots();
  // pass 1: the dry scene is rendered into the refraction target, pass 2: water shades over it
  waterSystem.renderRefraction();
  renderer.render(scene, camera);
}

updateSnowCount();
waterSystem.init();
const urlParams = new URLSearchParams(location.search);
const urlMood = urlParams.get('mood');
setMood(moods[urlMood] ? urlMood : 'sunset');
applyExposure();
const urlView = urlParams.get('view');
const startViewName = urlView && views[urlView] ? urlView : 'main';
const startView = resolveView(startViewName);
camera.position.set(...startView.position);
controls.target.set(...startView.target);
if (startViewName === 'fortune') { controls.minDistance = 1.15; lastFortuneView = startView; }
controls.update();
document.querySelectorAll('.view-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.view === startViewName));
if (!PACK_CONFIG) window.__snowDebug = { THREE, scene, camera, renderer, controls, waterSystem, koiSchool, goToView, setMood, moods, get model() { return model; }, get pavilion() { return pavilion; }, get snowInteract() { return snowInteract; }, get fortune() { return fortune; }, get altar() { return altar; }, get birds() { return birds; }, focusBird, birdSpot: () => (birds && birds.ready && birds.spotlight()) ? { sp: birds.spotlight().sp, anchor: birds.spotlight().anchor ? birds.spotlight().anchor.id : null } : null, atmosphere, playBlessing: (tier, sign) => { if (sign) playSignResponse(sign); }, playResponse: playSignResponse, flyCamera, resolveView, get lastResponse() { return lastResponse; }, get signFX() { return signFX; }, ensureFX: () => ensureSignFX(), fortunes: FORTUNES, dailyFortune, dateKey, view: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z, tx: controls.target.x, ty: controls.target.y, tz: controls.target.z }) };
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = isPortraitMobile() ? 52 : 45;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, pixelCap()));
  renderer.setSize(innerWidth, innerHeight);
  snowUniforms.uDpr.value = Math.min(devicePixelRatio, lowQuality ? (isMobile ? 1.2 : 0.9) : 1.5);
  waterSystem.resize();
});
