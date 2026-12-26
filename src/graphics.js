// Procedural PBR textures, golden-hour sky, post-processing and the spawn yard.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const S = 256, lerp = THREE.MathUtils.lerp, ease = t => t * t * (3 - 2 * t);
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
// Tileable value noise.
function noise(x, y, f) {
  const u = x / S * f, v = y / S * f, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j);
  const h = (p, q) => hash(p % f, q % f);
  return lerp(lerp(h(i, j), h(i + 1, j), a), lerp(h(i, j + 1), h(i + 1, j + 1), a), b);
}
const fbm = (x, y) => noise(x, y, 4) * .5 + noise(x, y, 16) * .3 + noise(x, y, 64) * .2;
function texture(pixel, repeat, srgb) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), d = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) d.data.set([...pixel(x, y), 255], (y * S + x) * 4);
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const normals = (height, depth, repeat) => texture((x, y) => {
  const at = (p, q) => height((p + S) % S, (q + S) % S);
  const n = new THREE.Vector3((at(x - 1, y) - at(x + 1, y)) * depth, (at(x, y + 1) - at(x, y - 1)) * depth, 1).normalize();
  return [n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128];
}, repeat);
const grey = v => [v, v, v];

export function dressGround(sand, road) {
  const r = [250, 200], grit = (x, y) => fbm(x, y) + (hash(x, y) > .985 ? .5 : 0);
  sand.map = texture((x, y) => { const v = 175 + 80 * fbm(x, y) - (hash(x, y) > .985 ? 60 : 0); return [v, v * .97, v * .92]; }, r, true);
  sand.normalMap = normals(grit, 1.5, r); sand.color.set(0xc39a68);
  const wet = (x, y) => THREE.MathUtils.smoothstep(noise(x, y, 4) * .7 + noise(x, y, 8) * .3, .58, .66);
  const crack = (x, y) => Math.abs(noise(x, y, 8) - .5) < .012 ? 1 : 0;
  road.map = texture((x, y) => grey((150 + 90 * fbm(x, y) - 70 * crack(x, y)) * (1 - .5 * wet(x, y))), [1, 1], true);
  road.roughnessMap = texture((x, y) => grey(lerp(225, 10, wet(x, y))), [1, 1]);
  road.normalMap = normals((x, y) => (grit(x, y) - crack(x, y)) * (1 - wet(x, y)), 2.5, [1, 1]);
  road.roughness = 1; road.color.set(0x8a7a68); road.envMapIntensity = 1.6; road.needsUpdate = sand.needsUpdate = true;
}

// Sky doubles as the reflection map, so puddles and paint mirror it.
export function goldenSky(scene, sunDir) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 512);
  [[0, '#5478a8'], [.35, '#c9a58c'], [.5, '#ffc27a'], [.53, '#b98a5c'], [1, '#6a5038']].forEach(s => sky.addColorStop(...s));
  g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
  const d = sunDir.clone().normalize(), x = (Math.atan2(d.z, d.x) / (2 * Math.PI) + .5) * 1024, y = (.5 - Math.asin(d.y) / Math.PI) * 512;
  const glow = g.createRadialGradient(x, y, 4, x, y, 90);
  glow.addColorStop(0, '#fff6dd'); glow.addColorStop(.12, '#ffdf9ecc'); glow.addColorStop(1, '#ffb05000');
  g.fillStyle = glow; g.fillRect(0, 0, 1024, 512);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  scene.background = scene.environment = t;
}

export function yard(scene, world, R, floor) {
  const rib = (x, y) => Math.sin(x / S * Math.PI * 24), rust = (x, y) => THREE.MathUtils.smoothstep(fbm(x, y), .5, .68);
  const nm = normals((x, y) => rib(x, y) * 2 + fbm(x, y), 1.5, [1, 1]);
  const paint = hex => {
    const base = [hex >> 16, hex >> 8 & 255, hex & 255], r = [128, 62, 30];
    return new THREE.MeshStandardMaterial({normalMap: nm, map: texture((x, y) => base.map((v, i) => lerp(v, r[i] * (.6 + noise(x, y, 64)), rust(x, y))), [1, 1], true),
      metalness: .35, roughnessMap: texture((x, y) => grey(lerp(110, 235, rust(x, y))), [1, 1])});
  };
  const box = (w, h, d, x, z, mat, lift = 0) => {
    const y = floor(x, z) + h / 2 + lift, m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    return {m, y};
  };
  const solid = (w, h, d, x, z, mat, lift) => {
    const {y} = box(w, h, d, x, z, mat, lift);
    world.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z));
  };
  const concrete = new THREE.MeshStandardMaterial({color: 0x8d857a, roughness: .9}), line = new THREE.MeshStandardMaterial({color: 0xd9a62e, roughness: .7});
  const red = paint(0x8c3b2e), teal = paint(0x2f6670);
  // Positions are fixed up before anything is added, so floor() only sees the ground.
  solid(2.5, 2.6, 6, 57, 211, red); solid(2.5, 2.6, 6, 57, 218, teal);
  for (const z of [203, 207, 211, 215]) solid(.6, .8, 2.4, 26, z, concrete);
  for (const x of [35.5, 44.5]) box(.2, .02, 11, x, 210, line);
  const steel = new THREE.MeshStandardMaterial({color: 0x333333, metalness: .8, roughness: .4});
  const bulb = new THREE.MeshStandardMaterial({color: 0x000000, emissive: 0xffb45a, emissiveIntensity: 6});
  for (const [x, z] of [[32, 223], [53, 202]]) {
    solid(.25, 6, .25, x, z, steel);
    box(.7, .35, .7, x + .01, z + .01, bulb);
    scene.children.at(-1).position.y += .2;
    const l = new THREE.PointLight(0xffb45a, 40, 30); l.position.copy(scene.children.at(-1).position); scene.add(l);
  }
}

export function post(renderer, scene, camera, touch) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, samples: touch ? 0 : 4}));
  composer.addPass(new RenderPass(scene, camera));
  let ao;
  if (!touch) { ao = new GTAOPass(scene, camera, innerWidth, innerHeight); ao.updateGtaoMaterial({radius: .6, thickness: 1}); composer.addPass(ao); ao.enabled = false; }
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .3, .4, .92));
  const blur = new ShaderPass({uniforms: {tDiffuse: {value: null}, amount: {value: 0}},
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float amount; varying vec2 v; void main() { vec2 d = (v - .5) * amount; vec4 c = vec4(0.); for (int i = 0; i < 6; i++) c += texture2D(tDiffuse, v - d * float(i) / 5.); gl_FragColor = c / 6.; }'});
  composer.addPass(blur); composer.addPass(new OutputPass());
  // Screen-space ambient occlusion is off by default: it rendered vehicles black in testing. G toggles it.
  addEventListener('keydown', e => { if (e.code === 'KeyG' && ao) ao.enabled = !ao.enabled; });
  const size = () => { composer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1 : 1.5)); composer.setSize(innerWidth, innerHeight); };
  addEventListener('resize', size); size();
  return speed => { blur.uniforms.amount.value = THREE.MathUtils.clamp((Math.abs(speed) - 10) / 12, 0, 1) * .025; blur.enabled = blur.uniforms.amount.value > 0; composer.render(); };
}

// Soft contact shadow under a vehicle: cheap, and works on every device.
const soft = texture((x, y) => grey(255 * Math.max(0, 1 - Math.hypot(x - 128, y - 128) / 128) ** .6), [1, 1]);
export function contact(root, size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.5, size.z * 1.25).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({color: 0, alphaMap: soft, transparent: true, opacity: .6, depthWrite: false}));
  m.position.y = -size.y / 2 + .06; root.add(m);
}
