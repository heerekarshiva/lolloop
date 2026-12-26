import {createView} from './view.js';
import * as THREE from 'three';
import R from '@dimforge/rapier3d-compat';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import roads from './roads.json';
import {createSurvival} from './survival.js';
let survival, net;
import {openRoom} from './net.js';
import {showGear} from './gear.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
const mates = new Map();
// Show teammates, and move the vehicle each one is driving.
function syncPeers() {
  const p = car ? car.root.position : hero.position, d = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  if (performance.now() - (net.sent || 0) > 90) {
    net.sent = performance.now();
    net.send({t: 'pos', x: p.x, y: p.y, z: p.z, fx: d.x, fz: d.z, h: hero.rotation.y, car: car ? cars.indexOf(car) : -1});
    if (car) { const q = car.root.quaternion; net.send({t: 'car', q: [q.x, q.y, q.z, q.w]}); }
  }
  for (const c of cars) c.taken = false;
  for (const [id, o] of Object.entries(net.peers)) {
    if (id === net.id) continue;
    let v = mates.get(id);
    if (!v) { v = clone(hero); scene.add(v); mates.set(id, v); }
    const c = cars[o.car];
    const st = net.state?.players[id]; if (st) showGear(v, st.w, st.flash);
    v.visible = !c; v.position.set(o.x, o.y, o.z); v.rotation.y = o.h;
    if (c && c !== car) {
      c.taken = true; c.body.setTranslation(o, true); c.body.setLinvel({x: 0, y: 0, z: 0}, true); c.body.setAngvel({x: 0, y: 0, z: 0}, true);
      if (o.q) c.body.setRotation({x: o.q[0], y: o.q[1], z: o.q[2], w: o.q[3]}, true);
    }
  }
  for (const [id, v] of mates) if (!net.peers[id]) { scene.remove(v); mates.delete(id); }
}
import {createHud} from './mobilehud.js';
import {createEcosystem} from './ecosystem.js';
import {dressGround, goldenSky, yard, post, contact} from './graphics.js';
import {playIntro, playAfterDeliveries, playEnding} from './cinematics.js';

const touch = matchMedia('(pointer: coarse)').matches, $ = s => document.querySelector(s);
const renderer = new THREE.WebGLRenderer({antialias: !touch, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.25 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = !touch;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .3, 4000);
scene.fog = new THREE.Fog(0xc9a67a, 200, touch ? 2200 : 2800);
goldenSky(scene, new THREE.Vector3(80, 32, 40));
const draw = post(renderer, scene, camera, touch);
const hemi = new THREE.HemisphereLight(0xbfd0ff, 0x8a5a35, .7), sun = new THREE.DirectionalLight(0xffb46a, 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -60, right: 60, top: 60, bottom: -60, far: 300});
scene.add(hemi, sun, sun.target);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

await R.init();
const world = new R.World({x: 0, y: -9.81, z: 0});
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const load = async n => (await loader.loadAsync(`/models/${n}.glb`)).scene;

// Each region's model is centred on its own spot so they don't overlap.
const regions = [
  {name: 'Open desert', file: 'desert_map', col: 'desert_map_collision', x: 0, z: 0, off: [9, 153]},
  {name: 'Ruined city', file: 'ruined_city', col: 'ruined_city_col', x: 0, z: -490, off: [0, -210]},
  {name: 'Ironveil', file: 'iron_foundry_fortress', col: 'iron_foundry_fortress_col', x: 660, z: 0, off: [660, 37.5]},
  {name: 'Dustfall refinery', file: 'desert_refinery', col: 'desert_refinery_col', x: -390, z: 0, off: [-384.5, 19.5]},
  {name: 'Dustfall scrapyard', file: 'desert_scrapyard', col: 'desert_scrapyard_col', x: -420, z: 370, off: [-420, 430]}
];

// Two islands: water between WEST and EAST, crossed by the bridge along the road at BZ.
const WEST = 232, EAST = 518, BZ = 89, wet = x => x > WEST && x < EAST;
for (const road of roads) for (const q of road) if (q[0] >= 300) q[0] += 230;
const smooth = THREE.MathUtils.smoothstep;
// Distance to the nearest road, stamped into a 2 m grid.
const GW = 800, GH = 700, dist = new Float32Array(GW * GH).fill(99);
for (const road of roads) for (let k = 1; k < road.length; k++) {
  const [ax, az] = road[k - 1], [bx, bz] = road[k], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
  for (let i = 0; i <= n; i++) {
    const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, cx = Math.round((x + 640) / 2), cz = Math.round((z + 800) / 2);
    for (let u = -22; u <= 22; u++) for (let w = -22; w <= 22; w++) {
      const j = (cz + w) * GW + cx + u, d = Math.hypot((cx + u) * 2 - 640 - x, (cz + w) * 2 - 800 - z);
      if (d < dist[j]) dist[j] = d;
    }
  }
}
const roadDist = (x, z) => dist[Math.round((z + 800) / 2) * GW + Math.round((x + 640) / 2)] ?? 99;
const label = m => m.name + ' ' + m.parent?.name;
// Flattens only natural ground: under roads and toward each map's outer edge, so there are no walls or steps.
function carve(root, g) {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  root.traverse(m => {
    if (!m.isMesh) return;
    if (/gate_/i.test(label(m))) { m.visible = false; return; }
    if (!/terrain|rock|sand|mesa|escarp|ledge|butte/i.test(label(m)) && wet(new THREE.Box3().setFromObject(m).getCenter(v).x)) { m.visible = false; return; }
    if (!/terrain|rock|sand|mesa|escarp|ledge|butte/i.test(label(m))) return;
    const p = m.geometry.attributes.position, a = new Float32Array(p.count * 3), inv = m.matrixWorld.clone().invert();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      v.y *= Math.min(smooth(roadDist(v.x, v.z), 7, 24), smooth(Math.min(g.hx - Math.abs(v.x - g.x), g.hz - Math.abs(v.z - g.z)), 0, 35));
      if (wet(v.x)) v.y = -8;
      v.applyMatrix4(inv).toArray(a, i * 3);
    }
    m.geometry = m.geometry.clone();
    m.geometry.setAttribute('position', new THREE.BufferAttribute(a, 3));
    m.geometry.deleteAttribute('normal'); m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
  });
}
function addCollider(root) {
  const v = new THREE.Vector3();
  root.traverse(m => {
    if (!m.isMesh || !m.visible) return;
    const p = m.geometry.attributes.position, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(a, i * 3);
    const idx = m.geometry.index ? Uint32Array.from(m.geometry.index.array) : Uint32Array.from({length: p.count}, (_, i) => i);
    world.createCollider(R.ColliderDesc.trimesh(a, idx));
  });
}

for (const g of regions) {
  const col = await load(g.col);
  g.off = new THREE.Vector3(g.off[0], 0, g.off[1]); col.position.copy(g.off);
  const box = new THREE.Box3().setFromObject(col), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  g.x = c.x; g.z = c.z; g.hx = s.x / 2; g.hz = s.z / 2;
  carve(col, g); addCollider(col);
}

// Sand terrain joins the regions: flat at their edges, dunes farther out, hidden beneath them.
const height = (x, z) => {
  if (wet(x)) return -8;
  let d = 1e9;
  for (const g of regions) {
    const dx = Math.abs(x - g.x) - g.hx, dz = Math.abs(z - g.z) - g.hz;
    d = Math.min(d, dx < 0 && dz < 0 ? Math.max(dx, dz) : Math.hypot(Math.max(dx, 0), Math.max(dz, 0)));
  }
  if (d < -12) return roadDist(x, z) < 9 ? -.15 : -7;
  return -.15 + smooth(d, 25, 130) * smooth(roadDist(x, z), 10, 40) * (5 + 5 * Math.sin(x * .021) * Math.cos(z * .017) + 2 * Math.sin((x + z) * .05));
};
const ground = new THREE.PlaneGeometry(2000, 1600, 200, 160).rotateX(-Math.PI / 2).translate(0, 0, -100);
const gp = ground.attributes.position;
for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i)));
ground.computeVertexNormals();
const sand = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({color: 0xb08a5c, roughness: 1}));
sand.receiveShadow = true; scene.add(sand);
world.createCollider(R.ColliderDesc.trimesh(gp.array, Uint32Array.from(ground.index.array)));

const tar = new THREE.MeshStandardMaterial({color: 0x6f6253, roughness: .95, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide});
for (const road of roads) {
  const a = [], idx = [];
  road.forEach(([x, z], i) => {
    const [px, pz] = road[Math.max(i - 1, 0)], [nx, nz] = road[Math.min(i + 1, road.length - 1)];
    const l = Math.hypot(nx - px, nz - pz) || 1, ox = -(nz - pz) / l * 3, oz = (nx - px) / l * 3;
    a.push(x + ox, .07, z + oz, x - ox, .07, z - oz);
    if (i && !wet((x + road[i - 1][0]) / 2)) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(a.filter((v, i) => i % 3 !== 1).map(v => v / 14), 2));
  const mesh = new THREE.Mesh(geo, tar); mesh.receiveShadow = true; scene.add(mesh);
}
const water = new THREE.Mesh(new THREE.PlaneGeometry(EAST - WEST, 1600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x35616b, roughness: .25, metalness: .3}));
water.position.set((WEST + EAST) / 2, -2.5, -100); scene.add(water);
// Invisible limits: both shorelines (open at the bridge) and the outer edge of the ground.
const wall = (x, z, hx, hz) => world.createCollider(R.ColliderDesc.cuboid(hx, 6, hz).setTranslation(x, 4, z));
for (const x of [WEST - .5, EAST + .5]) for (const [a, b] of [[-900, BZ - 10], [BZ + 10, 700]]) wall(x, (a + b) / 2, .5, (b - a) / 2);
for (const x of [-995, 995]) wall(x, -100, 1, 800);
for (const z of [-895, 695]) wall(0, z, 1000, 1);
for (const [file, solid] of [['LC_MegaBridge', false], ['LC_MegaBridge_Collision', true]]) {
  const b = await load(file); b.position.set((WEST + EAST) / 2, -26.5, BZ);
  // Wrecks, checkpoints and barriers are left out so the deck stays drivable.
  b.traverse(m => { if (/Props_Vehicles|Props_Checkpoints|Barriers|COL_Vehicles|COL_Checkpoints/.test(m.name)) m.visible = false; });
  b.updateMatrixWorld(true);
  if (solid) addCollider(b); else { b.traverse(m => { if (m.isMesh) m.receiveShadow = true; }); scene.add(b); }
}
dressGround(sand.material, tar);
// HEEREX mountain: a distant landmark beyond the north wall, so it needs no collision of its own.
{
  const lod = new THREE.LOD();
  lod.addLevel(await load('heerex_lod2'), 0);
  lod.position.set(-150, -.5, -1360); scene.add(lod);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(2600, 1100).rotateX(-Math.PI / 2), sand.material);
  apron.position.set(0, -.2, -1450); scene.add(apron);
}
const shade = o => o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
function stream(p) {
  for (const g of regions) {
    const near = Math.hypot(p.x - g.x, p.z - g.z) < Math.max(g.hx, g.hz) + (touch ? 180 : 420);
    if (near && !g.mesh && !g.busy) {
      g.busy = true;
      load(g.file).then(m => { m.position.copy(g.off); carve(m, g); shade(m); scene.add(g.mesh = m); }).finally(() => g.busy = false);
    }
    if (g.mesh) g.mesh.visible = near;
  }
}

// Ray down from the sky so spawns land on the real surface.
const floor = (x, z) => { world.step(); const h = world.castRay(new R.Ray({x, y: 80, z}, {x: 0, y: -1, z: 0}), 120, true); return h ? 80 - h.timeOfImpact : 0; };

async function vehicle(file, name, x, z, mass, power, top, zup, yaw) {
  const model = await load(file), turn = new THREE.Group(), root = new THREE.Group();
  if (zup) model.rotation.x = -Math.PI / 2;
  turn.add(model); turn.rotation.y = yaw; root.add(turn); root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  turn.position.sub(c); root.updateMatrixWorld(true); shade(root);
  const parts = [];
  root.traverse(m => {
    if (!m.isMesh) return;
    const n = m.name + ' ' + m.parent.name;
    if (file === 'water_truck' ? /(^| )Wheel_\d/.test(n) : /wheel|tire|tyre|rim|lug|tread/i.test(n) && !/fender|steer|arch|trim|perimeter/i.test(n)) {
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
      if (Math.abs(b.getCenter(new THREE.Vector3()).x) > size.x * .2) parts.push({m, c: b.getCenter(new THREE.Vector3()), r: b.getSize(new THREE.Vector3()).y / 2});
    }
  });
  const wheels = [];
  for (const p of parts.sort((a, b) => b.r - a.r)) {
    // Tyres, rims and treads that name the same axle and side are one wheel; unnamed small parts join the nearest.
    const axle = p.m.name.match(/(?:axle|tread_block_)(\d)/), key = axle && axle[1] + Math.sign(p.c.x);
    const gap = w => Math.hypot(w.c.y - p.c.y, w.c.z - p.c.z), mates = wheels.filter(w => Math.sign(w.c.x) === Math.sign(p.c.x));
    let w = key ? mates.find(w => w.key === key)
      : p.r < wheels[0]?.r * .65 ? mates.sort((a, b) => gap(a) - gap(b))[0] : mates.find(w => gap(w) < w.r);
    if (!w) { w = {key, c: p.c, r: p.r, pivot: new THREE.Group()}; w.pivot.position.copy(p.c); root.add(w.pivot); wheels.push(w); }
    w.pivot.updateMatrixWorld(); w.pivot.attach(p.m);
  }
  scene.add(root);
  const y = floor(x, z) + size.y / 2 + .8;
  const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setAngularDamping(.6).setCcdEnabled(true));
  world.createCollider(R.ColliderDesc.cuboid(size.x * .42, size.y * .22, size.z * .47).setTranslation(0, size.y * .08, 0).setMass(mass), body);
  const ctl = world.createVehicleController(body); ctl.indexUpAxis = 1; ctl.setIndexForwardAxis = 2;
  // One physics wheel per wheel in the model; dual tyres share one. The offset keeps each tyre where it was modelled at rest.
  const rest = .45, n = wheels.length, front = Math.max(...wheels.map(w => w.c.z));
  wheels.forEach((w, i) => {
    w.front = file === 'water_truck' ? w.c.z > 0 : w.c.z > front - w.r; w.pivot.rotation.order = 'YXZ'; w.hang = w.c.y + rest - 9.81 / (26 * 4);
    ctl.addWheel({x: w.c.x, y: w.hang, z: w.c.z}, {x: 0, y: -1, z: 0}, {x: -1, y: 0, z: 0}, rest, w.r);
    ctl.setWheelSuspensionStiffness(i, 26 * 4 / n); ctl.setWheelSuspensionCompression(i, 2.5); ctl.setWheelSuspensionRelaxation(i, 3.2);
    ctl.setWheelMaxSuspensionForce(i, mass * 40); ctl.setWheelFrictionSlip(i, 2);
  });
  return {name, root, body, ctl, wheels, mass, power, top, size, steer: 0, speed: 0};
}

$('#status').textContent = 'Loading vehicles…';
yard(scene, world, R, floor);
const cars = [
  await vehicle('monster_truck', 'Monster truck', 8, 185, 2500, 4200, 30, false, 0),
  await vehicle('water_truck', 'Water truck', 40, 210, 9000, 12000, 20, false, 0),
  await vehicle('salvage_truck_6x6', 'Salvage 6x6', -340, 110, 5000, 6500, 22, false, 0)
];
for (const c of cars) contact(c.root, c.size);
// The truck's own collision boxes replace the single generated one.
{
  const t = cars[1], boxes = await load('truck_colliders');
  t.root.updateMatrixWorld(true);
  const offset = t.root.worldToLocal(t.root.getObjectByName('Chassis').getWorldPosition(new THREE.Vector3()));
  while (t.body.numColliders()) world.removeCollider(t.body.collider(0), false);
  boxes.updateMatrixWorld(true);
  boxes.traverse(m => {
    if (!m.isMesh || !/UCX/.test(m.name)) return;
    const b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()).add(offset), e = b.getSize(new THREE.Vector3()).multiplyScalar(.5);
    world.createCollider(R.ColliderDesc.cuboid(e.x, e.y, e.z).setTranslation(c.x, c.y, c.z).setMass(/Chassis/.test(m.name) ? t.mass * .8 : t.mass * .05), t.body);
  });
}
// loadAsync result is needed whole here, for the animation clips.
const eco = await createEcosystem({scene, camera, world, R, roadDist, wet, regions, load: n => loader.loadAsync(`/models/${n}.glb`)});
const hero = await load('survivor'); shade(hero); scene.add(hero);
// No animation clips in the model, so legs and arms are posed in code.
const bones = ['LeftUpperLeg', 'RightUpperLeg', 'LeftLowerLeg', 'RightLowerLeg', 'LeftUpperArm', 'RightUpperArm']
  .map(n => { const b = hero.getObjectByName(n); return {b, rest: b.quaternion.clone()}; });
const swing = new THREE.Quaternion(), parentQ = new THREE.Quaternion(), side = new THREE.Vector3();
let blend = 0;
function pose(angles) {
  side.set(Math.cos(hero.rotation.y), 0, -Math.sin(hero.rotation.y));
  bones.forEach(({b, rest}, i) => {
    b.parent.getWorldQuaternion(parentQ);
    swing.setFromAxisAngle(side, angles[i]).multiply(parentQ);
    b.quaternion.copy(parentQ.invert()).multiply(swing).multiply(rest);
  });
}
const blob = new THREE.Mesh(new THREE.CircleGeometry(.4, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0, transparent: true, opacity: .35, depthWrite: false}));
blob.position.y = .02; blob.visible = touch; hero.add(blob);
const man = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
const manCol = world.createCollider(R.ColliderDesc.capsule(.55, .35), man);
const walker = world.createCharacterController(.05);
walker.enableAutostep(.45, .2, true); walker.enableSnapToGround(.4); walker.setMaxSlopeClimbAngle(.9);

const cans = [[-12, 180], [25, 160], [-30, 205]].map(([x, z]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .7, .3), new THREE.MeshStandardMaterial({color: 0xa33a22, roughness: .6}));
  m.position.set(x, floor(x, z) + .35, z); scene.add(m); return m;
});
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 80, 16, 1, true), new THREE.MeshBasicMaterial({color: 0xffc35c, transparent: true, opacity: .25, side: 2, depthWrite: false}));
scene.add(beacon);

const keys = {}; let mode, car = null, s, vy = 0, last = 0, note = '';
const posts = [
  {name: 'Aquaris', x: 0, z: 260, good: 'fuel', give: 'water'},
  {name: 'Ironveil', x: 660, z: 150, good: 'water', give: 'ammo'},
  {name: 'Dustfall', x: -390, z: 140, good: 'scrap', give: 'fuel'}
];
renderer.domElement.addEventListener('pointerup', () => { if (touch && mode && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); });
let paused = false;
const saveKey = () => mode === 'story' ? 'lastrun-story-v2' : 'lastrun-free';
const save = () => { try { localStorage.setItem(saveKey(), JSON.stringify(s)); } catch {} };

async function start(m) {
  mode = m;
  s = {step: 0, fuel: 45, water: 100, health: 100, scrap: 5, ammo: 0};
  try { Object.assign(s, JSON.parse(localStorage.getItem(saveKey()))); } catch {}
  // Story: beside the water truck in the Water Kingdom. Free: outside Ironveil, facing it.
  const [sx, sz, tx, tz] = m === 'story' ? [33, 210, 40, 210] : [31, 197, 40, 210];
  yaw = Math.atan2(tx - sx, tz - sz); pitch = .05; heading = yaw;
  man.setTranslation({x: sx, y: floor(sx, sz) + 1.2, z: sz}, true); hero.position.set(sx, man.translation().y - .9, sz);
  cans.forEach((c, i) => c.visible = !(s.got ||= [])[i]);
  $('#menu').remove();
  if (touch) {
    document.querySelectorAll('.pad').forEach(p => p.style.display = 'flex'); $('#joy').style.display = 'block';
    document.documentElement.requestFullscreen?.({navigationUI: 'hide'}).then(() => screen.orientation.lock?.('landscape')).catch(() => {});
    if (!document.fullscreenEnabled && !navigator.standalone) note = 'iPhone full screen: Share → Add to Home Screen.';
  }
  if (m === 'story' && s.step === 0) await playIntro();
  else if (m === 'story' && s.step === 4 && !s.seen) { await playAfterDeliveries(); s.seen = true; save(); }
  if (m === 'story' && s.step < 4) note = 'MISSION 01: THE WATER RUN';
  last = performance.now(); renderer.setAnimationLoop(tick);
}
// Stops the game while videos 6 and 7 play.
async function afterDeliveries() {
  paused = true; renderer.setAnimationLoop(null);
  for (const k in keys) keys[k] = false;
  drop(); look = null;
  await playAfterDeliveries();
  s.seen = true; save(); paused = false; last = performance.now(); renderer.setAnimationLoop(tick);
}

function use() {
  if (car) {
    if (Math.abs(car.speed) > 3) return note = 'Slow down to get out.';
    const p = view.exitSpot(car);
    if (!p) return note = 'No room to get out here.';
    man.setTranslation(p, true); hero.position.set(p.x, p.y - .9, p.z); manCol.setEnabled(true); yaw = heading = headingOf(car); vy = 0; car = null; pitch = .05; return;
  }
  const p = man.translation();
  const near = cars.find(c => !c.taken && Math.hypot(c.root.position.x - p.x, c.root.position.z - p.z) < c.size.z / 2 + 2.5);
  if (near) { car = near; hero.visible = false; manCol.setEnabled(false); yaw = headingOf(near); pitch = .25; looked = 0; note = 'Driving: ' + car.name; return; }
  const post = posts.find(t => Math.hypot(t.x - p.x, t.z - p.z) < 14);
  if (post) {
    if (s[post.good] < 5) return note = `${post.name} wants 5 ${post.good}.`;
    s[post.good] -= 5; s[post.give] = Math.min(100, s[post.give] + 15); note = `Traded 5 ${post.good} for 15 ${post.give}.`;
  }
}
const press = (k, on) => {
  // E picks up or interacts; F only gets in or out of a vehicle.
  if (on && !keys[k] && s && !paused) {
    if (k === 'KeyE' && !survival?.grab()) use();
    const p = man.translation();
    if (k === 'KeyF' && (car || cars.some(c => !c.taken && Math.hypot(c.root.position.x - p.x, c.root.position.z - p.z) < c.size.z / 2 + 2.5))) use();
  }
  keys[k] = on;
};
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); press(e.code, true); });
addEventListener('keyup', e => press(e.code, false));
document.querySelectorAll('[data-k]').forEach(b => {
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); press(b.dataset.k, true); };
  b.onpointerup = b.onpointercancel = () => press(b.dataset.k, false);
});
const joy = {x: 0, y: 0, id: null}, stick = $('#joy'), knob = stick.firstElementChild;
const move = e => {
  if (e.pointerId !== joy.id) return;
  const r = stick.getBoundingClientRect(), h = r.width / 2;
  let x = (e.clientX - r.left - h) / h, y = (e.clientY - r.top - h) / h; const l = Math.max(1, Math.hypot(x, y));
  joy.x = x / l; joy.y = y / l; knob.style.transform = `translate(${joy.x * 40}px, ${joy.y * 40}px)`;
};
const drop = () => { joy.x = joy.y = 0; joy.id = null; knob.style.transform = ''; };
stick.onpointerdown = e => { joy.id = e.pointerId; stick.setPointerCapture(e.pointerId); move(e); };
stick.onpointermove = move; stick.onpointerup = stick.onpointercancel = drop;
addEventListener('blur', () => { for (const k in keys) keys[k] = false; drop(); });
const view = createView({THREE, R, world, camera, manCol});
const headingOf = c => { const f = new THREE.Vector3(0, 0, 1).applyQuaternion(c.root.quaternion); return Math.atan2(f.x, f.z); };
let yaw = Math.PI, pitch = .05, look = null, looked = 0;
const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => { look = {id: e.pointerId, x: e.clientX, y: e.clientY}; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (look?.id !== e.pointerId) return;
  yaw -= (e.clientX - look.x) * .006; pitch = THREE.MathUtils.clamp(pitch + (e.clientY - look.y) * .004, car ? .05 : -1.2, 1.2);
  look.x = e.clientX; look.y = e.clientY; looked = performance.now();
});
addEventListener('mouseup', e => { if (e.button === 0) keys.Mouse0 = false; });
cv.addEventListener('mousedown', e => { if (e.button === 0 && document.pointerLockElement === cv) keys.Mouse0 = true; });
cv.addEventListener('click', () => { if (!touch && mode) cv.requestPointerLock?.()?.catch?.(() => {}); });
addEventListener('mousemove', e => {
  if (document.pointerLockElement !== cv) return;
  yaw -= e.movementX * .0025; pitch = THREE.MathUtils.clamp(pitch + e.movementY * .002, car ? .05 : -1.2, 1.2); looked = performance.now();
});
cv.addEventListener('wheel', e => { if (car) { e.preventDefault(); view.wheel(e.deltaY); } }, {passive: false});
cv.addEventListener('pointerup', () => look = null); cv.addEventListener('pointercancel', () => look = null);
const axis = () => ({
  x: THREE.MathUtils.clamp(((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0) + joy.x, -1, 1),
  y: THREE.MathUtils.clamp(((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0) - joy.y, -1, 1)
});

// Mission 01. Drop-off points are the ends of the existing roads.
const load1 = {x: 40, z: 210}, oil = {x: -403, z: 41}, iron = {x: 679, z: 57};
const parked = (p, t) => car === cars[1] && Math.abs(car.speed) < 1 && Math.hypot(p.x - t.x, p.z - t.z) < 14;
const goals = [
  ['Get into the water truck', () => cars[1].root.position, () => car === cars[1]],
  ['Transport water to the Oil Dynasty and stop', () => oil, p => parked(p, oil), 'DELIVERY 1/2 COMPLETED'],
  ['Deliver water to the Iron Clan: first reload at the Water Kingdom', () => load1, p => parked(p, load1), 'Water loaded'],
  ['Deliver water to the Iron Clan and stop', () => iron, p => parked(p, iron), 'ALL DELIVERIES COMPLETED']
];

const ui = (tag, css) => { const e = document.body.appendChild(document.createElement(tag)); e.style.cssText = 'position:fixed;z-index:5;' + css; return e; };
const banner = ui('div', 'top:38%;left:0;right:0;text-align:center;color:#ffe2a8;font:700 clamp(22px,5vw,48px) Georgia,serif;text-shadow:0 2px 8px #000;pointer-events:none');
const announce = text => { banner.textContent = text; setTimeout(() => banner.textContent = '', 2400); };
const arrow = ui('div', 'top:12%;left:50%;margin-left:-24px;width:48px;height:48px;background:#ffc35c;clip-path:polygon(50% 0,100% 100%,50% 75%,0 100%);pointer-events:none;display:none');
const map = ui('canvas', 'top:8px;right:8px;width:min(190px,32vw);border:1px solid #fff8;border-radius:6px;cursor:pointer;display:none');
map.width = 720; map.height = 560;
let bigMap = false;
const toggleMap = () => { bigMap = !bigMap; map.style.width = bigMap ? 'min(92vw,110vh)' : 'min(190px,32vw)'; };
map.onclick = toggleMap;
addEventListener('keydown', e => { if (e.code === 'KeyM' && mode && !e.repeat && e.target.tagName !== 'INPUT') toggleMap(); });
function guide(p, target) {
  map.style.display = 'block';
  const c = map.getContext('2d'), X = x => (x + 640) / 2, Z = z => (z + 700) / 2.5;
  c.fillStyle = '#8d7150'; c.fillRect(0, 0, 720, 560);
  c.fillStyle = '#2f5862'; c.fillRect(X(WEST), 0, X(EAST) - X(WEST), 560);
  c.strokeStyle = '#e8dcc4'; c.lineWidth = 3;
  for (const road of roads) { c.beginPath(); road.forEach(([x, z]) => c.lineTo(X(x), Z(z))); c.stroke(); }
  c.fillStyle = '#c9c4b8'; c.fillRect(X(WEST), Z(BZ) - 5, X(EAST) - X(WEST), 10);
  c.font = '20px sans-serif'; c.textAlign = 'center';
  for (const g of regions) { c.fillStyle = '#0005'; c.fillRect(X(g.x - g.hx), Z(g.z - g.hz), g.hx, g.hz * .8); c.fillStyle = '#fff'; c.fillText(g.name, X(g.x), Z(g.z)); }
  const look = car ? Math.atan2(2 * (car.root.quaternion.x * car.root.quaternion.z + car.root.quaternion.w * car.root.quaternion.y), 1 - 2 * (car.root.quaternion.x ** 2 + car.root.quaternion.y ** 2)) : yaw;
  c.save(); c.translate(X(p.x), Z(p.z)); c.rotate(Math.PI - look);
  c.fillStyle = '#4df'; c.beginPath(); c.moveTo(0, -16); c.lineTo(10, 10); c.lineTo(-10, 10); c.fill(); c.restore();
  arrow.style.display = target ? 'block' : 'none';
  if (!target) return;
  c.fillStyle = '#ffc35c'; c.beginPath(); c.arc(X(target.x), Z(target.z), 10, 0, 7); c.fill();
  // Across the water, point at the near end of the bridge first, then the far end.
  let t = target;
  const east = target.x > EAST, onBridge = wet(p.x);
  if (onBridge || (p.x < WEST) === east) {
    const near = {x: east ? WEST : EAST, z: BZ};
    t = onBridge || Math.hypot(p.x - near.x, p.z - near.z) < 15 ? {x: east ? EAST + 10 : WEST - 10, z: BZ} : near;
  }
  arrow.style.transform = `rotate(${yaw - Math.atan2(t.x - p.x, t.z - p.z)}rad)`;
}
// Survival chase. Pursuers follow the breadcrumbs the player leaves, so they keep to ground the truck has crossed.
const trail = [], CHASE = 300;
let chase = null, ending = false;
function record(p) {
  const l = trail[trail.length - 1];
  if (!l || Math.hypot(p.x - l.x, p.z - l.z) > 4) trail.push({x: p.x, z: p.z});
}
// Puts a pursuer about "back" metres behind the player, on the trail if it is long enough.
function place(c, p, back) {
  let i = trail.length - 1;
  while (i > 0 && Math.hypot(trail[i].x - p.x, trail[i].z - p.z) < back) i--;
  let q = trail[i];
  if (!q || Math.hypot(q.x - p.x, q.z - p.z) < back * .6) {
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(cars[1].root.quaternion);
    q = {x: p.x - f.x * back, z: p.z - f.z * back};
  }
  const h = Math.atan2(p.x - q.x, p.z - q.z);
  c.body.setTranslation({x: q.x, y: floor(q.x, q.z) + c.size.y / 2 + .8, z: q.z}, true);
  c.body.setRotation({x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2)}, true);
  c.body.setLinvel({x: 0, y: 0, z: 0}, true); c.body.setAngvel({x: 0, y: 0, z: 0}, true);
  c.ai = {i: Math.max(i, 0), stuck: 0, back: 0, fwd: 0, turn: 0};
}
async function startChase(p) {
  chase = {left: CHASE, foes: []}; s.health = 100; announce('THEY FOUND YOU. SURVIVE!');
  for (const [k, back] of [[0, 45], [1, 70]]) {
    const c = await vehicle('salvage_truck_6x6', 'Enforcer ' + (k + 1), p.x + 30 * (k + 1), p.z - 60, 5000, 9000, 18, false, 0);
    c.root.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.multiply(new THREE.Color(0xd0584a)); } });
    place(c, p, back); cars.push(c); chase.foes.push(c);
  }
}
function chaseStep(p, dt) {
  if (ending) return '';
  if (!chase) { startChase(p); return 'SURVIVE FOR 05:00'; }
  if (chase.foes.length < 2) return 'SURVIVE FOR 05:00';
  chase.left -= dt;
  let nearest = 1e9;
  for (const c of chase.foes) {
    const a = c.ai, at = c.root.position, d = Math.hypot(p.x - at.x, p.z - at.z);
    nearest = Math.min(nearest, d);
    while (a.i < trail.length - 1 && trail[a.i] && Math.hypot(trail[a.i].x - at.x, trail[a.i].z - at.z) < 11) a.i++;
    const t = d < 28 || !trail[a.i] ? p : trail[a.i], q = c.root.quaternion;
    const head = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
    const want = Math.atan2(t.x - at.x, t.z - at.z), err = Math.atan2(Math.sin(want - head), Math.cos(want - head));
    a.turn = THREE.MathUtils.clamp(err * 2, -1, 1); a.fwd = Math.abs(err) > 1.2 ? .5 : 1;
    a.stuck = Math.abs(c.speed) < 1 && d > 10 ? a.stuck + dt : 0;
    if (a.stuck > 2.5) { a.back = 1.5; a.stuck = 0; }
    if (a.back > 0) { a.back -= dt; a.fwd = -1; a.turn = -a.turn; }
    if (d > 150) place(c, p, 50);
    if (d < 9) s.health -= 5 * dt;
  }
  if (s.health <= 0) {
    announce('KAEL WAS CAUGHT. TRY AGAIN.'); s.health = 100; chase.left = CHASE;
    chase.foes.forEach((c, k) => place(c, p, 80 + k * 25));
  }
  if (chase.left <= 0) finish();
  const t = Math.max(0, Math.ceil(chase.left));
  return `SURVIVE FOR ${String(t / 60 | 0).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}\nPursuers: ${Math.round(nearest)} m`;
}
// Video and "next session" card, then back to the menu. Story progress is cleared so it starts over.
async function finish() {
  ending = true; paused = true; renderer.setAnimationLoop(null); document.exitPointerLock?.();
  for (const k in keys) keys[k] = false;
  await playEnding();
  mode = null; try { localStorage.removeItem('lastrun-story-v2'); } catch {}
  location.reload();
}
const mobile = touch && createHud({press, keys, map, use: () => use(), toggleMap, camera, THREE, nextCamera: () => view.toggle(car),
  setPaused: on => { paused = on; for (const k in keys) keys[k] = false; drop(); if (on) renderer.setAnimationLoop(null); else { last = performance.now(); renderer.setAnimationLoop(tick); } }});
addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat && e.target.tagName !== 'INPUT') view.toggle(car); });
let acc = 0, clock = 0;
const up = new THREE.Vector3(), aim = new THREE.Vector3(), want = new THREE.Vector3();
function tick(now) {
  const dt = Math.min((now - last) / 1000, .1); last = now; acc += dt; clock += dt;
  const ax = axis(), fwd = Math.abs(ax.y) > .15 ? ax.y : 0, turn = -ax.x;
  while (acc >= 1 / 60) {
    acc -= 1 / 60;
    for (const c of cars) {
      const mine = c === car, on = mine && s.fuel > 0, v = c.ctl.currentVehicleSpeed();
      const force = Math.abs(v) < (c.ai ? 16 : c.top) ? (c.ai ? c.ai.fwd : on ? fwd : 0) * c.power : 0;
      const soft = sandAt(c.root.position);
      const n = c.wheels.length, want = mine || c.ai ? (c.ai ? c.ai.turn : turn) * .5 / (1 + Math.abs(v) * .05) : 0;
      c.steer += THREE.MathUtils.clamp(want - c.steer, -1.5 / 60, 1.5 / 60);
      c.wheels.forEach((w, i) => {
        c.ctl.setWheelEngineForce(i, force * 2 / n);
        c.ctl.setWheelFrictionSlip(i, soft ? 1.2 : 2.4);
        c.ctl.setWheelBrake(i, (c.ai ? 0 : !mine ? c.mass * .03 : keys.Space ? c.mass * .04 : fwd ? 0 : c.mass * (soft ? .006 : .002)) * 4 / n);
        c.ctl.setWheelSteering(i, w.front ? c.steer : 0);
      });
      c.ctl.updateVehicle(1 / 60);
    }
    if (!car) walk(1 / 60);
    world.timestep = 1 / 60; world.step();
  }
  for (const c of cars) {
    c.root.position.copy(c.body.translation()); c.root.quaternion.copy(c.body.rotation());
    c.speed = c.ctl.currentVehicleSpeed();
    c.wheels.forEach((w, i) => {
      w.pivot.position.y = w.hang - (c.ctl.wheelSuspensionLength(i) ?? .35);
      w.pivot.rotation.y = w.front ? c.steer : 0; w.pivot.rotation.x += c.speed * dt / w.r;
    });
    up.set(0, 1, 0).applyQuaternion(c.root.quaternion);
    if (c.root.position.y < -25 || (c === car && up.y < .2 && keys.Space)) {
      const p = c.root.position; c.body.setTranslation({x: p.x, y: Math.max(p.y, 0) + 4, z: p.z}, true);
      c.body.setRotation({x: 0, y: 0, z: 0, w: 1}, true); c.body.setLinvel({x: 0, y: 0, z: 0}, true); c.body.setAngvel({x: 0, y: 0, z: 0}, true);
    }
  }
  const p = car ? car.root.position : hero.position;
  if (car) s.fuel = Math.max(0, s.fuel - Math.abs(fwd) * dt * .25);
  if (mode === 'story' && car === cars[1]) record(p);
  s.water = Math.max(0, s.water - dt * .12);
  if (!s.water) s.health = Math.max(20, s.health - dt);
  cans.forEach((c, i) => { if (c.visible && c.position.distanceTo(p) < 2.5) { c.visible = false; s.got[i] = 1; s.fuel = Math.min(100, s.fuel + 20); s.scrap += 2; save(); } });

  let goal = 'Explore. Trade at Aquaris, Ironveil or Dustfall.';
  beacon.visible = false;
  if (mode === 'story') {
    const g = goals[s.step];
    if (g) {
      goal = g[0]; const t = g[1](); beacon.position.set(t.x, 40, t.z); beacon.visible = true;
      goal += ` (${Math.round(Math.hypot(t.x - p.x, t.z - p.z))} m)`;
      if (g[2](p)) {
        s.step++; s.fuel = 100; s.water = 100; note = g[3] || ''; if (/COMPLETED/.test(note)) announce(note); save();
        if (s.step === 4) setTimeout(afterDeliveries, 2500);
      }
    } else if (s.seen) goal = chaseStep(p, dt);
  }
  if (mode !== 'story' || !goals[s.step]) {
    const t = posts.reduce((a, b) => Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b);
    goal += `\nNearest trader: ${t.name}, ${Math.round(Math.hypot(t.x - p.x, t.z - p.z))} m (gives ${t.give} for 5 ${t.good})`;
    beacon.position.set(t.x, 40, t.z); beacon.visible = true;
  }
  if (car && now - looked > 2000) {
    up.set(0, 0, 1).applyQuaternion(car.root.quaternion);
    yaw += Math.atan2(Math.sin(Math.atan2(up.x, up.z) - yaw), Math.cos(Math.atan2(up.x, up.z) - yaw)) * Math.min(1, dt * 3);
  }
  const shown = view.update(dt, {car, hero, yaw, pitch, bob: Math.sin(stride * 2) * .035 * blend});
  if (!car) hero.visible = shown;

  const day = .5 + .5 * Math.cos(clock / 300 * Math.PI * 2);
  sun.intensity = .35 + 2.9 * day; hemi.intensity = .5 + .3 * day;
  scene.environmentIntensity = scene.backgroundIntensity = .2 + .8 * day;
  scene.fog.color.set(0x25304a).lerp(new THREE.Color(0xc9a67a), day);
  sun.position.set(p.x + 80, p.y + 32, p.z + 40); sun.target.position.copy(p);
  stream(p);
  guide(p, mode === 'story' && goals[s.step] ? goals[s.step][1]() : null);
  if (paused) return;
  $('#hud').textContent = `${goal}\n${survival ? '' : `Health ${s.health | 0}  `}Water ${s.water | 0}  Fuel ${s.fuel | 0}\nScrap ${s.scrap}${car ? `\n${Math.abs(car.speed * 3.6) | 0} km/h` : ''}\n${note || (touch ? '' : 'WASD move, Shift run, click for mouse look, E use, F vehicle, V camera, Space jump or brake')}`;
  eco.update(dt, car ? car.root.position : hero.position, !!mode);
  if (mode && net) syncPeers();
  if (mode) survival?.update(dt, car ? car.root.position : hero.position, !!car, camera);
  if (mobile && mode) mobile.update({car, s: survival ? {...s, health: survival.hp} : s, p: car ? car.root.position : hero.position, dt, chase, big: bigMap});
  draw(car ? car.speed : 0);
}
const sandAt = p => !regions.some(g => g.file !== 'desert_map' && Math.abs(p.x - g.x) < g.hx && Math.abs(p.z - g.z) < g.hz);
let heading = Math.PI, stride = 0;
function walk(h) {
  const a = axis(), len = Math.min(1, Math.hypot(a.x, a.y));
  const dx = Math.sin(yaw) * a.y - Math.cos(yaw) * a.x, dz = Math.cos(yaw) * a.y + Math.sin(yaw) * a.x;
  const l = Math.hypot(dx, dz) || 1, sprint = !survival?.tired && (keys.ShiftLeft || len > .9 && joy.id !== null), speed = survival?.dodging ? 12 : len * (sprint ? 7 : 4.5);
  if (len > .1) heading = Math.atan2(dx, dz);
  if (survival && (survival.pose ?? -.5) < -.6) heading = yaw; // face the aim while fighting
  const grounded = walker.computedGrounded();
  vy = grounded && vy <= 0 ? (keys.Space ? 5.5 : -1) : vy - 14 * h;
  if (vy > 0) walker.disableSnapToGround(); else walker.enableSnapToGround(.4);
  walker.computeColliderMovement(manCol, {x: dx / l * speed * h, y: vy * h, z: dz / l * speed * h});
  const m = walker.computedMovement(), t = man.translation(), n = {x: t.x + m.x, y: t.y + m.y, z: t.z + m.z};
  if (n.y < -25) { n.y = 10; vy = 0; }
  man.setNextKinematicTranslation(n);
  stride += speed * h * 1.6;
  blend += ((grounded ? len : 0) - blend) * Math.min(1, h * 10);
  // Stand on the surface actually under him, including the road strip drawn at 7 cm.
  const under = grounded && world.castRay(new R.Ray(n, {x: 0, y: -1, z: 0}), 1.3, true, undefined, undefined, manCol);
  let y = under ? n.y - under.timeOfImpact : n.y - .95;
  if (under && roadDist(n.x, n.z) < 3 && y < .07) y = .07;
  const leg = Math.sin(stride) * .6 * blend, knee = x => grounded ? Math.max(0, -Math.cos(x)) * .9 * blend : .5;
  hero.position.set(n.x, y - .85 * (1 - Math.cos(leg)), n.z); hero.rotation.y = heading; blob.visible = touch && grounded;
  pose([leg, -leg, knee(stride), knee(stride + Math.PI), -leg * .6, survival?.pose ?? leg * .6]);
}
$('#status').textContent = 'Ready.';
const make = async (minutes, room) => { $('#hud').style.top = '110px'; return createSurvival({scene, loader, world, R, minutes, net: room, hero, keys}); };
const lock = () => document.querySelectorAll('#menu button').forEach(x => x.disabled = true);
const room = (kind, resume) => openRoom({mode: kind, resume, onStart: async () => {
  net = room.current; lock();
  try { localStorage.removeItem('lastrun-free'); } catch {} // everyone starts at the same spot
  if (net.mode === 'survival') survival = await make(net.minutes, net);
  start('free');
}});
const enter = (kind, resume) => room.current = room(kind, resume);
document.querySelectorAll('[data-room]').forEach(b => { b.disabled = false; b.onclick = () => enter(b.dataset.room); });
document.querySelectorAll('[data-mode]').forEach(b => { b.disabled = false; b.onclick = async () => {
  const minutes = +$('#minutes').value; lock();
  if (b.dataset.mode === 'survival') survival = await make(minutes);
  start('free');
}; });
const again = sessionStorage.getItem('again'), rejoin = sessionStorage.getItem('rejoin');
sessionStorage.removeItem('again'); sessionStorage.removeItem('rejoin');
if (again) { $('#minutes').value = again; $('[data-mode=survival]').click(); }
if (rejoin) enter('survival', JSON.parse(rejoin));
setInterval(() => mode && save(), 5000);
