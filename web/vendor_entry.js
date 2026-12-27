// Vendor surface for the Snowveil app: three.js core + the few addons the scene uses.
// Built separately and left un-obfuscated (three.js is MIT open source); the app bundle
// that imports this module is the part that gets protected.
export * from 'three';
export { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
export * as CANNON from 'cannon-es';
