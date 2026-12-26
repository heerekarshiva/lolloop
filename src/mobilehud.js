// Touch driving HUD, shown only on touch screens while in a vehicle.
const CSS = `
#mh{position:fixed;inset:0;z-index:7;display:none;pointer-events:none;color:#fff;font:600 13px ui-monospace,monospace;--u:min(1vw,1.9vh)}
#mh *{box-sizing:border-box;-webkit-touch-callout:none}
#mh .g{position:absolute;pointer-events:auto;touch-action:none;background:#06121a80;border:2px solid #35e6e0;box-shadow:0 0 12px #35e6e099,inset 0 0 10px #35e6e033;color:#fff;display:flex;align-items:center;justify-content:center;border-radius:50%;padding:0;text-align:center;font:inherit}
#mh .on{background:#35e6e055}
#mh .round{width:calc(var(--u)*13);height:calc(var(--u)*13);font-size:calc(var(--u)*5)}
#mh .small{width:44px;height:44px;font-size:18px}
#mh .pedal{border-radius:16px;bottom:var(--b);background-image:radial-gradient(#cff8 2px,transparent 3px);background-size:14px 14px}
#mh{--b:max(14px,env(safe-area-inset-bottom));--l:max(14px,env(safe-area-inset-left));--r:max(14px,env(safe-area-inset-right))}
#mh .i{position:absolute;text-shadow:0 1px 3px #000}
body.drive #joy,body.drive #r{display:none!important}
body.drive #hud{left:50%;transform:translateX(-50%);top:44px;height:1.4em;overflow:hidden;font-size:12px;max-width:50vw}
#util,#pz{position:fixed;z-index:8;display:none;gap:10px}
#util{right:14px;bottom:45%;flex-direction:column}
#pz{inset:0;background:#000b;align-items:center;justify-content:center;flex-direction:column}`;

export function createHud({press, keys, map, use, toggleMap, camera, THREE, setPaused, nextCamera}) {
  const style = document.head.appendChild(document.createElement('style')); style.textContent = CSS;
  const add = (tag, parent = document.body) => parent.appendChild(document.createElement(tag));
  const root = add('div'); root.id = 'mh';
  const held = new Set();
  // Each button tracks its own finger, so steering and pedals work together.
  function button(label, css, cls, down, up) {
    const b = add('button', root); b.className = 'g ' + cls; b.style.cssText = css; b.innerHTML = label; b.setAttribute('aria-label', cls);
    let id = null;
    const release = e => { if (id === null || (e && e.pointerId !== id)) return; id = null; b.classList.remove('on'); held.delete(release); up?.(); };
    b.onpointerdown = e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { b.setPointerCapture(id); } catch {} b.classList.add('on'); held.add(release); down(); };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = release;
    return b;
  }
  const hold = k => [() => press(k, true), () => press(k, false)];
  button('◀', 'left:var(--l);bottom:var(--b)', 'round left', ...hold('KeyA'));
  button('▶', 'left:calc(var(--l) + var(--u)*15);bottom:var(--b)', 'round right', ...hold('KeyD'));
  let braking = false;
  button('GAS', 'right:var(--r);width:calc(var(--u)*11);height:calc(var(--u)*24)', 'pedal gas', ...hold('KeyW'));
  button('BRK', 'right:calc(var(--r) + var(--u)*13);width:calc(var(--u)*11);height:calc(var(--u)*17)', 'pedal brake', () => braking = true, () => { braking = false; keys.Space = keys.KeyS = false; });
  const util = add('div'); util.id = 'util';
  for (const [t, f] of [['Exit vehicle', () => use()], ['Horn', horn], ['Map', toggleMap]]) { const b = add('button', util); b.textContent = t; b.onclick = () => { f(); util.style.display = 'none'; }; }
  button('⌗', 'right:calc(var(--r) + var(--u)*26);bottom:var(--b)', 'small utility', () => util.style.display = util.style.display === 'flex' ? 'none' : 'flex');
  button('🎥', 'left:calc(50% - 22px);bottom:var(--b)', 'small camera', nextCamera);
  const pz = add('div'); pz.id = 'pz';
  const resume = add('button', pz); resume.textContent = 'Resume'; resume.onclick = () => { pz.style.display = 'none'; setPaused(false); };
  const quit = add('button', pz); quit.textContent = 'Main menu'; quit.onclick = () => location.reload();
  button('❚❚', 'right:var(--r);top:10px', 'small pause', () => { releaseAll(); setPaused(true); pz.style.display = 'flex'; });
  const mini = button('', 'right:var(--r);top:62px;width:calc(var(--u)*17);height:calc(var(--u)*17);overflow:hidden', 'mini', toggleMap);
  const mc = add('canvas', mini); mc.width = mc.height = 180; mc.style.cssText = 'width:100%;height:100%;border-radius:50%';
  const info = css => { const d = add('div', root); d.className = 'i'; d.style.cssText = css; return d; };
  const timer = info('top:10px;left:0;right:0;text-align:center;font-size:24px');
  const arc = info('left:var(--l);top:8px;width:calc(var(--u)*26)');
  const dial = 'width:calc(var(--u)*14);height:calc(var(--u)*14);border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#06121a99;';
  const speedo = info(dial + 'left:var(--l);top:34%;border:3px solid #35e6e0;font-size:calc(var(--u)*4)');
  const status = info('left:var(--l);top:calc(34% + var(--u)*15);font-size:11px');
  const fuel = info(dial + 'right:calc(var(--r) + var(--u)*27);top:42%;width:calc(var(--u)*10);height:calc(var(--u)*10);font-size:11px');
  const tags = [0, 1].map(() => info('display:none;transform:translate(-50%,-100%);color:#35e6e0;font-size:15px'));
  function releaseAll() { for (const r of [...held]) r(); }
  let ac;
  function horn() {
    ac ||= new AudioContext(); ac.resume();
    for (const f of [311, 392]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = .12; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .6); }
  }
  addEventListener('blur', releaseAll);
  for (const t of ['gesturestart', 'contextmenu', 'dblclick']) addEventListener(t, e => e.preventDefault(), {passive: false});
  let time = 0, shown = false;
  const at = new THREE.Vector3();
  return {update({car, s, p, dt, chase, big}) {
    const on = !!car;
    if (on !== shown) { shown = on; root.style.display = on ? 'block' : 'none'; document.body.classList.toggle('drive', on); if (!on) { releaseAll(); util.style.display = 'none'; time = 0; } }
    map.style.visibility = on && !big ? 'hidden' : '';
    if (!on) return;
    if (braking) { keys.Space = car.speed > 1; keys.KeyS = car.speed <= 1; }
    time += dt;
    const t = chase ? Math.max(0, chase.left) : time, kmh = Math.abs(car.speed) * 3.6 | 0;
    timer.textContent = `${String(t / 60 | 0).padStart(2, '0')}:${String(t % 60 | 0).padStart(2, '0')}`;
    const lit = Math.round(Math.min(1, Math.abs(car.speed) / car.top) * 16);
    arc.innerHTML = '<svg viewBox="0 0 120 50" width="100%">' + Array.from({length: 16}, (_, i) => {
      const x = 4 + i * 7.2, y = 34 - Math.sin(i / 15 * Math.PI / 1.4) * 28;
      return `<rect x="${x}" y="${y}" width="5.5" height="12" fill="${i > 11 ? '#ff4050' : '#35e6e0'}" opacity="${i < lit ? 1 : .25}"/>`;
    }).join('') + '</svg>';
    speedo.innerHTML = `${kmh}<small style="font-size:10px">km/h</small>`;
    status.textContent = `HP ${s.health | 0}  H2O ${s.water | 0}`;
    fuel.style.background = `radial-gradient(#06121a 55%,transparent 57%),conic-gradient(#35e6e0 ${s.fuel * 3.6}deg,#fff2 0)`;
    fuel.innerHTML = `⛽<br>${s.fuel | 0}%`;
    const g = mc.getContext('2d'); g.clearRect(0, 0, 180, 180);
    g.drawImage(map, (p.x + 640) / 2 - 90, (p.z + 700) / 2.5 - 90, 180, 180, 0, 0, 180, 180);
    // Positions only mean something during the pursuit: you lead, pursuers rank by distance.
    const foes = chase ? [...chase.foes].sort((a, b) => a.root.position.distanceTo(p) - b.root.position.distanceTo(p)) : [];
    tags.forEach((d, i) => {
      const f = foes[i]; if (f) at.copy(f.root.position).setY(f.root.position.y + f.size.y).project(camera);
      d.style.display = f && at.z < 1 ? 'block' : 'none';
      if (f) { d.textContent = ['2nd', '3rd'][i]; d.style.left = (at.x + 1) / 2 * innerWidth + 'px'; d.style.top = (1 - at.y) / 2 * innerHeight + 'px'; }
    });
  }};
}
