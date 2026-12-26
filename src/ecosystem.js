// Creature ecosystem: spawning, behaviour, lifecycle, info cards and voices.
import * as THREE from 'three';

const R2 = (a, b) => a + Math.random() * (b - a);
const LABELS = ['Category', 'Habitat', 'Diet', 'Behaviour', 'Movement', 'Special ability', 'Awareness', 'Social', 'Reaction to you', 'Voice', 'Rideable', 'Temperament'];
// walk/run match the speeds the clips were authored for. Voices: [wave, startHz, endHz, seconds, volume, notes]
const SPECIES = {
  Dustling: {max: 2, walk: 2, run: 7, reach: 16, ground: {Idle: 3, Walk: 5, Run: 1, Eat: 2, Sleep: 1},
    voice: {call: ['sine', 520, 880, .25, .3, 3], happy: ['triangle', 660, 1320, .15, .3, 4], fear: ['sine', 1200, 500, .2, .3, 3], eat: ['triangle', 220, 140, .07, .3, 4], step: ['triangle', 110, 60, .07, .1, 1]},
    info: ['Ground, friendly', 'Open sand plains and shorelines', 'Dry shoots and seeds', 'Curious; grazes, dozes, investigates', 'Light trot and fast sprint', 'Large frills that flare when excited', 'High: notices you early', 'Lives in small numbers', 'Watches you, backs off if crowded', 'Chirps and rising trills', 'Not yet', 'Friendly']},
  Gravemaw: {max: 1, walk: 2, run: 7, reach: 28, ground: {Idle: 3, Walk: 4, Eat: 2, Sleep: 2},
    voice: {call: ['sawtooth', 70, 45, 1, .4, 1], warn: ['square', 38, 34, .08, .3, 9], attack: ['sawtooth', 190, 55, .55, .55, 1], step: ['sine', 60, 28, .18, .5, 1]},
    info: ['Ground, dangerous', 'Remote wastes far from roads', 'Carrion and large prey', 'Slow patrol, long rests, territorial', 'Heavy lumbering walk', 'Armoured spines and crushing jaws', 'Senses footfalls and engines', 'Solitary', 'Rattles a warning, then snaps', 'Deep bellows and rattles', 'No', 'Dangerous']},
  Aetherwing: {max: 1, walk: 2, run: 6, reach: 24, fly: true, ground: {Idle: 3, Walk: 2, Rest: 2, Feed: 2, Wing_Stretch: 1},
    voice: {call: ['sine', 900, 1500, .5, .25, 2], greet: ['triangle', 700, 1100, .3, .25, 3], wing: ['sine', 90, 45, .25, .3, 1], eat: ['triangle', 300, 200, .08, .2, 3]},
    info: ['Flying, neutral', 'Open skies and the northern mountain', 'Fruit, insects and roots', 'Soars, lands to rest and preen', 'Four-winged flight and a long stride', 'Four wings for slow, stable gliding', 'Keen eyesight from altitude', 'Usually alone', 'Greets calmly; lifts off if rushed', 'Clear rising calls, wingbeats', 'Not yet', 'Neutral']}
};

export async function createEcosystem({scene, camera, world, R, load, roadDist, wet, regions, renderer}) {
  const all = [];
  for (const [kind, sp] of Object.entries(SPECIES)) {
    const gltf = await load(kind);
    for (let n = 0; n < sp.max; n++) {
      const root = n ? gltf.scene.clone(true) : gltf.scene;
      root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
      const mixer = new THREE.AnimationMixer(root), clips = {};
      for (const c of gltf.animations) clips[c.name.slice(kind.length + 1)] = mixer.clipAction(c);
      root.visible = false; scene.add(root);
      const icon = document.body.appendChild(document.createElement('button'));
      icon.textContent = 'ⓘ'; icon.setAttribute('aria-label', 'About ' + kind);
      icon.style.cssText = 'position:fixed;z-index:6;display:none;width:44px;height:44px;margin:-22px;padding:0;line-height:1;border-radius:50%;border:1px solid #9ef;background:#0008;color:#cff;font-size:24px;box-shadow:0 0 14px #6df;cursor:pointer';
      const c = {kind, sp, root, mixer, clips, icon, on: false, wait: all.length * 7 + 3, heading: 0, say: 3, step: 0, last: null};
      icon.onclick = () => open(c);
      all.push(c);
    }
  }
  let panel = null, watching = null, view = null, ac = null;
  const unlock = () => { ac ||= new AudioContext(); ac.resume(); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  function sound(c, name) {
    const d = c.sp.voice[name]; if (!d || !ac) return;
    const [wave, a, b, len, vol, n] = d, rel = c.root.position.clone().applyMatrix4(camera.matrixWorldInverse);
    const v = vol / (1 + rel.lengthSq() / 150); if (v < .004) return;
    const pan = ac.createStereoPanner(); pan.pan.value = THREE.MathUtils.clamp(rel.x / 20, -1, 1); pan.connect(ac.destination);
    for (let i = 0; i < n; i++) {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * len * 1.1, j = R2(.92, 1.08);
      o.type = wave; o.frequency.setValueAtTime(a * j, t); o.frequency.exponentialRampToValueAtTime(b * j, t + len);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * .2); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(pan); o.start(t); o.stop(t + len);
    }
  }
  function close() { panel?.remove(); view?.dispose(); view?.forceContextLoss(); panel = view = watching = null; }
  function open(c) {
    close(); watching = c; document.exitPointerLock?.();
    panel = document.body.appendChild(document.createElement('div'));
    panel.style.cssText = 'position:fixed;z-index:20;top:50%;left:50%;transform:translate(-50%,-50%);width:min(440px,92vw);max-height:90vh;overflow:auto;box-sizing:border-box;padding:16px;background:#14100cee;color:#f1e6d2;border:1px solid #c9a96a;border-radius:12px;font:14px/1.45 sans-serif;touch-action:pan-y';
    panel.innerHTML = `<button style="float:right;min-width:44px;min-height:44px">✕</button><h2 style="margin:4px 0">${c.kind}</h2>` + c.sp.info.map((v, i) => `<div><b>${LABELS[i]}:</b> ${v}</div>`).join('');
    panel.querySelector('button').onclick = close;
    // Portrait: a one-off render of a copy of the model.
    view = new THREE.WebGLRenderer({antialias: true, alpha: true}); view.setSize(280, 180);
    const s = new THREE.Scene(), m = c.root.clone(true); m.position.set(0, 0, 0); m.rotation.set(0, .7, 0); m.visible = true;
    s.add(m, new THREE.HemisphereLight(0xffffff, 0x665544, 3));
    const box = new THREE.Box3().setFromObject(m), mid = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length();
    const cam = new THREE.PerspectiveCamera(40, 280 / 180, .1, 200); cam.position.set(mid.x, mid.y + r * .15, mid.z + r); cam.lookAt(mid);
    view.render(s, cam); view.domElement.style.cssText = 'display:block;margin:0 auto';
    panel.querySelector('h2').after(view.domElement);
  }
  addEventListener('keydown', e => {
    if (e.code === 'Escape') close();
    if (e.code === 'KeyI') { const near = all.filter(c => c.icon.style.display !== 'none').sort((a, b) => a.dist - b.dist)[0]; panel ? close() : near && open(near); }
  });
  function play(c, name) {
    const a = c.clips[name]; if (!a || c.anim === a) return;
    a.reset().fadeIn(.4).play(); c.anim?.fadeOut(.4); c.anim = a;
  }
  const down = new THREE.Vector3(), ray = (o, d, len) => world.castRay(new R.Ray(o, d), len, true);
  const ground = (x, z, y) => { const h = ray({x, y: y + 6, z}, {x: 0, y: -1, z: 0}, 30); return h ? y + 6 - h.timeOfImpact : 0; };
  const open_ = (x, z) => !wet(x) && x > -900 && x < 900 && z > -850 && z < 650 && roadDist(x, z) > 8 && !regions.some(g => g.name !== 'Open desert' && Math.abs(x - g.x) < g.hx && Math.abs(z - g.z) < g.hz);
  const facing = new THREE.Vector3(), seen = pos => { camera.getWorldDirection(facing); return down.copy(pos).sub(camera.position).normalize().dot(facing) > .35; };

  function spawn(c, p) {
    for (let tries = 0; tries < 30; tries++) {
      const a = R2(0, Math.PI * 2), d = R2(c.sp.fly ? 90 : 55, c.sp.fly ? 160 : 110), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      if (!open_(x, z) || seen(down.set(x, 2, z).clone()) || (c.last && Math.hypot(x - c.last.x, z - c.last.z) < 50) || all.some(o => o.on && Math.hypot(x - o.root.position.x, z - o.root.position.z) < 30)) continue;
      const h = ground(x, z, 0); if (h > 3) continue;
      c.on = true; c.root.visible = true; c.last = {x, z}; c.life = R2(120, 300); c.heading = Math.atan2(p.x - x, p.z - z) + R2(-.6, .6);
      c.air = !!c.sp.fly; c.alt = c.air ? R2(20, 32) : 0; c.root.position.set(x, h + c.alt, z);
      c.state = c.air ? 'Fly' : 'Walk'; c.timer = R2(8, 18); c.leaving = false; c.noticed = false;
      return;
    }
    c.wait = 5;
  }
  function choose(c) {
    if (c.air) { c.state = ['Fly', 'Fly', 'Glide', 'Bank_Left', 'Bank_Right'][R2(0, 5) | 0]; c.timer = R2(4, 9); if (Math.random() < .15) c.state = 'Land'; return; }
    if (c.sp.fly && Math.random() < .2) { c.state = 'Takeoff'; c.air = true; c.alt = R2(18, 30); c.timer = 3; return; }
    const list = Object.entries(c.sp.ground);
    let r = Math.random() * list.reduce((s, e) => s + e[1], 0);
    c.state = list.find(e => (r -= e[1]) <= 0)[0]; c.timer = R2(4, 12); c.heading += R2(-1.2, 1.2);
    const q = c.root.position;
    if (c.kind === 'Dustling' && c.state === 'Eat' && q.x > 190 && q.x < 232) c.state = 'Drink';
    if (/Eat|Drink|Feed/.test(c.state)) sound(c, 'eat');
  }

  function step(c, dt, p) {
    const q = c.root.position, dist = c.dist = Math.hypot(p.x - q.x, p.z - q.z);
    if (watching !== c) c.life -= dt;
    if (c.life <= 0 && !c.leaving) { c.leaving = true; c.state = c.sp.fly ? 'Fly' : 'Walk'; if (c.sp.fly) { c.air = true; c.alt = 60; } }
    // Never removed close up or in view unless it is far into the haze.
    if (watching !== c && (dist > 260 || (c.leaving && dist > 70 && (!seen(q) || dist > 200)))) {
      c.on = false; c.root.visible = false; c.wait = R2(30, 90); return;
    }
    const to = Math.atan2(p.x - q.x, p.z - q.z), near = dist < c.sp.reach && q.y - p.y < 6;
    if (c.leaving) c.heading = to + Math.PI;
    else if (near && !c.air) {
      if (!c.noticed) { c.noticed = true; c.react = 2.5; sound(c, {Dustling: 'happy', Gravemaw: 'warn', Aetherwing: 'greet'}[c.kind]); }
      if (c.kind === 'Gravemaw') { c.heading = to; if (dist < 10 && c.state !== 'Attack') { sound(c, 'attack'); } c.state = dist < 10 ? 'Attack' : 'React'; c.timer = 1; }
      else if (dist < 6) { c.heading = to + Math.PI; c.state = 'Run'; c.timer = 2; if (c.sp.fly) { c.air = true; c.alt = 22; c.state = 'Takeoff'; } else if (c.react > 2) sound(c, 'fear'); }
      else if (c.react > 0) { c.heading = to; c.state = c.sp.fly ? 'Greet' : 'React'; c.timer = 1; }
    } else if (dist > c.sp.reach * 1.5) c.noticed = false;
    c.react -= dt;
    if ((c.timer -= dt) <= 0 && !c.leaving) choose(c);
    const speed = c.air ? (c.state === 'Land' ? 4 : 8) : c.state === 'Run' ? c.sp.run : c.state === 'Walk' ? c.sp.walk : 0;
    // Smooth turning, then steer away from obstacles, water and roads.
    const turn = Math.atan2(Math.sin(c.heading - c.root.rotation.y), Math.cos(c.heading - c.root.rotation.y));
    c.root.rotation.y += THREE.MathUtils.clamp(turn, -dt * 2, dt * 2);
    const fx = Math.sin(c.root.rotation.y), fz = Math.cos(c.root.rotation.y);
    if (speed && !c.air && (!open_(q.x + fx * 4, q.z + fz * 4) && !c.leaving || ray({x: q.x + fx * 2, y: q.y + 1.2, z: q.z + fz * 2}, {x: fx, y: 0, z: fz}, 3))) c.heading = c.root.rotation.y + 1.8;
    else { q.x += fx * speed * dt; q.z += fz * speed * dt; }
    const floor = ground(q.x, q.z, c.air ? 0 : q.y);
    if (c.state === 'Land') { q.y = Math.max(floor, q.y - 5 * dt); if (q.y <= floor + .05 && open_(q.x, q.z)) { c.air = false; c.state = 'Idle'; c.timer = 5; } else if (q.y <= floor + .05) { c.state = 'Takeoff'; c.alt = 20; c.timer = 3; } }
    else if (c.air) q.y += THREE.MathUtils.clamp(floor + c.alt - q.y, -5 * dt, 5 * dt);
    else q.y += (floor - q.y) * Math.min(1, dt * 8);
    play(c, c.state); c.mixer.update(dt);
    if ((c.say -= dt) <= 0) { sound(c, 'call'); c.say = R2(9, 25); }
    if (speed && (c.step -= dt) <= 0) { sound(c, c.air ? 'wing' : 'step'); c.step = c.air ? .7 : c.state === 'Run' ? .25 : .5; }
  }

  return {all, update(dt, p, playing) {
    for (const c of all) {
      if (c.on) step(c, dt, p); else if (playing && (c.wait -= dt) <= 0) spawn(c, p);
      const top = c.root.position.clone(); top.y += c.sp.fly ? 4.2 : 3.6;
      const near = c.on && c.dist < 20; top.project(camera);
      const show = near && top.z < 1 && Math.abs(top.x) < .95 && Math.abs(top.y) < .95 && !panel;
      c.icon.style.display = show ? 'block' : 'none';
      if (show) { c.icon.style.left = (top.x + 1) / 2 * innerWidth + 'px'; c.icon.style.top = (1 - top.y) / 2 * innerHeight + 'px'; }
    }
  }};
}
