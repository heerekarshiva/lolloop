import * as THREE from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {createSim, GUNS} from './sim.js';
import {addGear, showGear} from './gear.js';

// Draws survival state. With no net it runs the rules locally; in a room the server does.
export async function createSurvival({scene, loader, world, R, minutes, net, hero, keys}) {
  addGear(hero);
  const gltfs = await Promise.all(['lean', 'brute'].map(n => loader.loadAsync(`/models/${n}_LOD1.glb`)));
  const sim = net ? null : createSim(minutes, ['me']), me = net ? net.id : 'me';
  const zombies = new Map(), loot = new Map(), dir = new THREE.Vector3();
  let done = false;
  const touch = matchMedia('(pointer: coarse)').matches;
  const el = (css, parent = document.body, tag = 'div') => { const e = parent.appendChild(document.createElement(tag)); e.style.cssText = css; return e; };
  const hud = el('position:fixed;inset:0;z-index:4;pointer-events:none;text-shadow:0 1px 3px #000;white-space:pre-line');
  const vitals = el('position:absolute;left:12px;top:8px;width:min(220px,40vw)', hud), who = el('', vitals);
  const bar = h => el('height:100%;width:100%', el(`height:${h}px;margin-top:4px;background:#000a;border:1px solid #fff8`, vitals));
  const hpBar = bar(16), stBar = bar(7), team = el('margin-top:4px;font-size:12px', vitals);
  const top = el('position:absolute;top:8px;left:0;right:0;text-align:center;font-weight:700', hud);
  const arms = el('position:absolute;right:12px;bottom:232px;text-align:right', hud);
  const bag = el('position:absolute;left:12px;top:44%;font-size:13px', hud);
  const prompt = el('position:absolute;left:0;right:0;bottom:30%;text-align:center;font-size:18px', hud);
  const red = el('position:absolute;inset:0;box-shadow:inset 0 0 90px 30px #c00;opacity:0;transition:opacity .25s', hud);
  const pad = el('position:fixed;right:12px;bottom:92px;z-index:4;display:grid;grid-template-columns:repeat(4,58px);gap:6px');
  let ac, near = null, aim = 'sword', local = 0, hurt = 0, found = 0, hp = 100, pose = null, dodge = 0, stam = 100;
  const beep = (hz, len = .1, type = 'square') => {
    ac ||= new AudioContext(); ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = hz;
    g.gain.setValueAtTime(.12, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + len);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + len);
  };
  const act = (a, v) => { if (done) return; if (net) net.send({t: 'act', a, v}); else sim.act(me, a, v); };
  const grab = () => { if (!near) return false; act('take', near.id); return true; };
  const held = {};
  for (const [label, a] of [['Attack', 'attack'], ['Heavy', 'heavy'], ['Block', 'block'], ['Dodge', 'dodge'], ['Swap', 'switch'], ['Reload', 'reload'], ['Heal', 'med'], ['Sprint', 'sprint']]) {
    const b = el('min-height:48px;padding:0;font-size:12px;touch-action:none', pad, 'button'); b.textContent = label;
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); if (a === 'attack' || a === 'block' || a === 'sprint') held[a] = true; else act(a); };
    b.onpointerup = b.onpointercancel = () => held[a] = false;
  }
  const KEY = {KeyG: 'heavy', KeyQ: 'switch', KeyR: 'reload', KeyH: 'med', KeyX: 'dodge'};
  addEventListener('keydown', e => { if (!e.repeat && KEY[e.code]) act(KEY[e.code]); });
  const sent = {block: false, sprint: false};
  function end(s) {
    done = true; hud.remove(); pad.remove(); document.exitPointerLock?.();
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#17120de6';
    const t = Math.floor(s.time), rows = Object.entries(s.players);
    box.innerHTML = `<h2>${s.over}</h2><p>Team survival time ${Math.floor(t / 60)}m ${t % 60}s</p><p style="white-space:pre"></p><button>Play again</button><button>Return to menu</button>`;
    box.querySelectorAll('p')[1].textContent = rows.map(([id, p]) => `${net?.names[id] ?? 'You'}: ${p.kills} zombies · ${p.found} items · ${p.revives} revives`).join('\n');
    const [again, menu] = box.querySelectorAll('button');
    again.onclick = () => { if (!net) sessionStorage.setItem('again', minutes); else net.again(); location.reload(); };
    menu.onclick = () => location.reload();
    document.body.append(box);
  }
  const ground = (x, z, y) => {
    const hit = world.castRay(new R.Ray({x, y: y + 4, z}, {x: 0, y: -1, z: 0}), 30, true);
    return hit ? y + 4 - hit.timeOfImpact : y;
  };
  function end(s) {
    done = true; fire.remove(); document.exitPointerLock?.();
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#17120de6';
    const t = Math.floor(s.time), rows = Object.entries(s.players);
    box.innerHTML = `<h2>${s.over}</h2><p>Team survival time ${Math.floor(t / 60)}m ${t % 60}s</p><p style="white-space:pre"></p><button>Play again</button><button>Return to menu</button>`;
    box.querySelectorAll('p')[1].textContent = rows.map(([id, p]) => `${net?.names[id] ?? 'You'}: ${p.kills} zombies · ${p.found} items · ${p.revives} revives`).join('\n');
    const [again, menu] = box.querySelectorAll('button');
    again.onclick = () => { if (!net) sessionStorage.setItem('again', minutes); else net.again(); location.reload(); };
    menu.onclick = () => location.reload();
    document.body.append(box);
  }
  return {
    grab,
    get hp() { return hp; }, get pose() { return pose; }, get dodging() { return dodge > 0; }, get tired() { return stam <= 1; },
    update(dt, p, driving, camera) {
      if (done) return;
      camera.getWorldDirection(dir).setY(0).normalize();
      const s = net ? net.state : sim;
      if (!s) return;
      if (sim) { Object.assign(sim.players.me, {x: p.x, y: p.y, z: p.z, fx: dir.x, fz: dir.z, car: driving ? 0 : -1}); sim.step(dt); }
      const seen = new Set();
      for (const z of s.zombies) {
        seen.add(z.id);
        let v = zombies.get(z.id);
        if (!v) {
          const root = clone(gltfs[z.k].scene); root.position.set(z.x, ground(z.x, z.z, p.y), z.z); scene.add(root);
          zombies.set(z.id, v = {root, mixer: new THREE.AnimationMixer(root), last: root.position.clone()});
        }
        const at = v.root.position, dx = z.x - at.x, dz = z.z - at.z;
        if (Math.hypot(dx, dz) > .02) v.root.rotation.y = Math.atan2(dx, dz);
        at.set(at.x + dx * Math.min(1, dt * 12), ground(z.x, z.z, at.y), at.z + dz * Math.min(1, dt * 12));
        if (v.anim !== z.anim) {
          const once = z.anim === 'Death' || z.anim === 'HitReaction';
          const a = v.mixer.clipAction(THREE.AnimationClip.findByName(gltfs[z.k].animations, z.anim));
          a.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once;
          v.action?.fadeOut(.2); a.fadeIn(.2).play(); v.action = a; v.anim = z.anim;
        }
        v.mixer.update(dt);
      }
      for (const [id, v] of zombies) if (!seen.has(id)) { scene.remove(v.root); zombies.delete(id); }
      const q = s.players[me], left = Math.ceil(s.left), g = GUNS[q.w];
      const items = new Set(s.loot.map(l => l.id));
      for (const l of s.loot) if (!loot.has(l.id)) {
        const gun = GUNS[l.type], m = new THREE.Mesh(new THREE.BoxGeometry(gun ? .9 : .5, gun ? .18 : .35, gun ? .22 : .5),
          new THREE.MeshStandardMaterial({color: gun ? 0x222222 : l.type === 'med' ? 0xd8453a : 0x5f7a3a, emissive: gun ? 0x664400 : 0x221100}));
        m.position.set(l.x, ground(l.x, l.z, 0) + .4, l.z); scene.add(m); loot.set(l.id, m);
      }
      for (const [id, m] of loot) if (!items.has(id)) { scene.remove(m); loot.delete(id); } else m.rotation.y += dt;
      near = driving ? null : s.loot.find(l => Math.hypot(l.x - p.x, l.z - p.z) < 2.5) || null;
      prompt.textContent = near ? `E / Use: PICK UP ${GUNS[near.type]?.name ?? (near.type === 'med' ? 'Health pack' : 'Ammo')}` : '';
      // Held inputs: attack repeats at the weapon's own rate; block and sprint are sent on change.
      local -= dt;
      if ((held.attack || keys.Mouse0) && local <= 0 && !driving) {
        local = g ? g.cd : .45; act('attack');
        if (g && !q.guns[q.w]) { beep(90, .05); act('reload'); } else if (!q.reload) beep(g ? 180 : 420, g ? .08 : .12, g ? 'square' : 'sine');
      }
      for (const [a, on] of [['block', held.block || keys.KeyB], ['sprint', held.sprint || keys.ShiftLeft]]) if (sent[a] !== !!on) { sent[a] = !!on; act(a, !!on); }
      if (q.hurt > hurt) { beep(70, .25, 'sawtooth'); red.style.opacity = 1; setTimeout(() => red.style.opacity = 0, 220); }
      hurt = q.hurt;
      if (q.found > found) { beep(880, .12, 'sine'); }
      if (q.hp > hp && q.found > found) { top.dataset.note = `HEALTH +${Math.round(q.hp - hp)}`; setTimeout(() => delete top.dataset.note, 2000); }
      found = q.found; hp = q.hp; dodge = q.dodge; stam = q.stam;
      pose = q.swing ? -2.6 + (.35 - q.swing) * 7 : q.block ? -1.7 : g ? -1.5 : -.5;
      showGear(hero, q.w, q.flash);
      who.textContent = `${net?.names[me] ?? 'Survivor'}  ${Math.ceil(q.hp)}/100`;
      hpBar.style.width = q.hp + '%'; hpBar.style.background = q.hp >= 70 ? '#3c3' : q.hp >= 30 ? '#ec3' : '#e33';
      stBar.style.width = q.stam + '%'; stBar.style.background = '#4bd';
      const others = Object.entries(s.players).filter(([id]) => id !== me);
      team.textContent = others.map(([id, o]) => `${net.names[id]}: ${o.dead ? 'DEAD' : o.down ? 'DOWN' : Math.ceil(o.hp) + '/100'}`).join('\n');
      const alive = Object.values(s.players).filter(o => !o.dead && !o.down && !o.gone).length;
      top.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} · ${alive} standing`
        + (q.down ? `\nDOWN: a teammate must stand by you (${Math.ceil(q.down)}s)` : q.dead ? '\nYou are dead' : '') + (top.dataset.note ? '\n' + top.dataset.note : '');
      arms.textContent = g ? `🔫 ${g.name}\n${q.guns[q.w]} / ${q.ammo}${q.reload ? '\nReloading…' : ''}` : '🗡 Sword';
      bag.textContent = `🎒 Health packs ${q.meds}/3\nAmmo ${q.ammo}\n${['Sword', ...Object.keys(q.guns).map(k => GUNS[k].name)].join('\n')}`;
      pad.style.display = touch && !driving ? 'grid' : 'none';
      if (s.over) end(s);
    }
  };
}
