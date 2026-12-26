// Shared Survival rules: run in the browser for solo, and on the server (authoritative) for rooms.
import roads from './roads.json' with {type: 'json'};
export const wet = x => x > 232 && x < 518;
export const CONFIG = {guns: 16, gunRespawn: 45, medkits: 10, heal: 30};
export const GUNS = {
  pistol: {name: 'Pistol', dmg: 34, cd: .4, clip: 12, reload: 1.2, range: 30, cone: .95},
  rifle: {name: 'Assault Rifle', dmg: 28, cd: .14, clip: 30, reload: 2, range: 45, cone: .97},
  smg: {name: 'SMG', dmg: 16, cd: .09, clip: 32, reload: 1.6, range: 25, cone: .94},
  shotgun: {name: 'Shotgun', dmg: 90, cd: .9, clip: 6, reload: 2.4, range: 14, cone: .85, all: true}
};
// Road points are always reachable. Read once, before main.js shifts the eastern island.
const SPOTS = roads.flat().map(([x, z]) => ({x: x >= 300 ? x + 230 : x, z})).filter(p => !wet(p.x));
const spot = () => { const p = SPOTS[Math.random() * SPOTS.length | 0]; return {x: p.x + Math.random() * 3 - 1.5, z: p.z + Math.random() * 3 - 1.5}; };

export function createSim(minutes, ids) {
  const s = {time: 0, left: minutes * 60, over: '', zombies: [], loot: [], players: {}};
  for (const id of ids) s.players[id] = {x: 31, y: 0, z: 197, fx: 0, fz: -1, car: -1, hp: 100, stam: 100, down: 0, rev: 0, dead: false,
    w: 'sword', guns: {}, ammo: 30, meds: 0, kills: 0, found: 0, revives: 0, cool: 0, reload: 0, dodge: 0, combo: 0, chain: 0, swing: 0, flash: 0, hurt: 0, block: false, sprint: false};
  let next = 1, wait = 3, respawn = [];
  const list = () => Object.values(s.players), up = p => !p.dead && !p.down && !p.gone;
  const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const facing = (p, z) => ((z.x - p.x) * p.fx + (z.z - p.z) * p.fz) / (d2(p, z) || 1);
  const drop = (type, at) => s.loot.push({id: next++, type, ...at});
  const types = Object.keys(GUNS);
  drop('pistol', {x: 28, z: 199}); drop('med', {x: 27, z: 194}); // within sight of the start
  for (let i = 1; i < CONFIG.guns; i++) drop(types[i % types.length], spot());
  for (let i = 0; i < CONFIG.medkits; i++) { drop('med', spot()); drop('ammo', spot()); }

  function hit(p, z, dmg) {
    z.hp -= dmg; z.hit = .4; z.anim = 'HitReaction';
    if (z.hp <= 0) { p.kills++; z.dead = 4; z.anim = 'Death'; }
  }
  function strike(p, range, cone, dmg, all) {
    const found = s.zombies.filter(z => !z.dead && d2(p, z) < range && facing(p, z) > cone).sort((a, b) => d2(p, a) - d2(p, b));
    for (const z of all ? found : found.slice(0, 1)) hit(p, z, dmg);
  }
  s.act = (id, a, v) => {
    const p = s.players[id];
    if (s.over || !p || !up(p) || p.car >= 0) return;
    if (a === 'block') p.block = !!v;
    else if (a === 'sprint') p.sprint = !!v;
    else if (a === 'dodge') { if (p.stam >= 25 && p.dodge <= 0) { p.stam -= 25; p.dodge = .4; } }
    else if (a === 'switch') { const own = ['sword', ...Object.keys(p.guns)]; p.w = own[(own.indexOf(p.w) + 1) % own.length]; p.reload = 0; p.cool = .3; }
    else if (a === 'reload') { const g = GUNS[p.w]; if (g && !p.reload && p.ammo && p.guns[p.w] < g.clip) p.reload = g.reload; }
    else if (a === 'attack' || a === 'heavy') {
      if (p.cool > 0 || p.reload || p.block) return;
      const g = GUNS[p.w];
      if (g) {
        if (a === 'heavy' || !p.guns[p.w]) return;
        p.guns[p.w]--; p.cool = g.cd; p.flash = .15; strike(p, g.range, g.cone, g.dmg, g.all);
      } else {
        const heavy = a === 'heavy';
        if (heavy && p.stam < 25) return;
        if (heavy) p.stam -= 25;
        p.combo = !heavy && p.chain > 0 ? (p.combo + 1) % 3 : 0; p.chain = 1.2;
        p.cool = heavy ? 1 : .45; p.swing = .35; p.pending = {t: .18, dmg: heavy ? 70 : p.combo === 2 ? 51 : 34};
      }
    } else if (a === 'med') { if (p.meds && p.hp < 100) { p.meds--; p.hp = Math.min(100, p.hp + CONFIG.heal); } }
    else if (a === 'take') {
      const i = s.loot.findIndex(l => l.id === v && d2(l, p) < 3);
      if (i < 0) return;
      const l = s.loot[i];
      if (l.type === 'med') { if (p.hp < 100) p.hp = Math.min(100, p.hp + CONFIG.heal); else if (p.meds < 3) p.meds++; else return; }
      else if (l.type === 'ammo') p.ammo += 30;
      else if (l.type in p.guns) p.ammo += GUNS[l.type].clip;
      else { p.guns[l.type] = GUNS[l.type].clip; p.w = l.type; p.reload = 0; }
      p.found++; s.loot.splice(i, 1); respawn.push({type: l.type, t: CONFIG.gunRespawn});
    }
  };
  const around = p => { const a = Math.random() * 7, d = 25 + Math.random() * 30, at = {x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d}; return wet(at.x) ? null : at; };
  s.step = dt => {
    if (s.over) return;
    s.time += dt; s.left = Math.max(0, s.left - dt); wait -= dt;
    respawn = respawn.filter(r => (r.t -= dt) > 0 || !drop(r.type, spot()));
    const alive = list().filter(up);
    if (wait <= 0 && alive.length) {
      wait = Math.max(1, 4 - s.time / 120) / Math.sqrt(alive.length);
      const p = alive[Math.random() * alive.length | 0], at = around(p);
      if (at && s.zombies.length < Math.min(24, 5 + s.time / 30) && alive.every(q => d2(at, q) > 22) && facing(p, at) < .5) {
        const k = s.time > 90 && Math.random() < .2 ? 1 : 0;
        s.zombies.push({id: next++, k, ...at, hp: [60, 180][k], hit: 0, dead: 0, cool: 0, anim: 'Idle'});
      }
    }
    s.zombies = s.zombies.filter(z => {
      if (z.dead) return (z.dead -= dt) > 0;
      z.cool -= dt;
      if ((z.hit -= dt) > 0) return true;
      let t, d = 1e9;
      for (const p of alive) { const e = d2(z, p); if (e < d) { d = e; t = p; } }
      if (d > 90 && alive.length) return false;
      if (d > 45) z.anim = 'Idle';
      else if (d < 1.6) {
        z.anim = 'Attack';
        if (t.car < 0 && z.cool <= 0) {
          z.cool = 1.2;
          if (t.dodge <= 0) { t.hp = Math.max(0, t.hp - [9, 22][z.k] * (t.block && facing(t, z) > 0 ? .25 : 1)); t.hurt++; }
        }
      } else {
        z.anim = 'Chase';
        const v = [3.2, 2][z.k] * dt / d, x = z.x + (t.x - z.x) * v;
        if (!wet(x)) { z.x = x; z.z += (t.z - z.z) * v; }
      }
      return true;
    });
    for (const p of list()) {
      for (const k of ['cool', 'dodge', 'chain', 'swing', 'flash']) p[k] = Math.max(0, p[k] - dt);
      if (p.pending && (p.pending.t -= dt) <= 0) { if (up(p)) strike(p, 2.6, .4, p.pending.dmg); p.pending = null; }
      if (p.reload && (p.reload -= dt) <= 0) { p.reload = 0; const n = Math.min(p.ammo, GUNS[p.w].clip - p.guns[p.w]); p.guns[p.w] += n; p.ammo -= n; }
      if (p.sprint && p.car < 0) p.stam = Math.max(0, p.stam - 18 * dt);
      else if (!p.block && !p.swing) p.stam = Math.min(100, p.stam + 14 * dt);
      if (p.dead || p.gone) continue;
      if (p.down) {
        const helper = alive.find(q => d2(p, q) < 2);
        p.rev = helper ? p.rev + dt : 0;
        if (p.rev >= 3) { p.down = p.rev = 0; p.hp = 30; helper.revives++; }
        else if ((p.down -= dt) <= 0) { p.down = 0; p.dead = true; }
      } else if (p.hp <= 0) { p.block = p.sprint = false; if (list().filter(q => !q.gone).length > 1) p.down = 30; else p.dead = true; }
    }
    if (!list().some(up)) s.over = 'The team was overrun'; else if (!s.left) s.over = 'You survived';
  };
  return s;
}
