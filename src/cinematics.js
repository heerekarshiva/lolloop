// Drop-in cinematic system. Each function resolves when its sequence ends.
// Pause your game loop and input before calling; resume in .then().
let busy = false;
const BASE = '/videos/';

function overlay() {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none';
  document.body.appendChild(el);
  return el;
}
function button(parent, text, css) {
  const b = document.createElement('button');
  b.textContent = text;
  b.style.cssText = 'position:absolute;z-index:2;padding:14px 20px;min-height:48px;background:#000a;color:#fff;border:1px solid #fff8;font:600 14px sans-serif;letter-spacing:.1em;cursor:pointer;' + css;
  parent.appendChild(b);
  return b;
}
const SKIP_POS = 'top:calc(16px + env(safe-area-inset-top,0px));right:calc(16px + env(safe-area-inset-right,0px))';
// Ignore taps for 500 ms so a double tap cannot skip two steps.
function onSkip(btn, done) {
  const armed = performance.now() + 500;
  btn.onclick = () => { if (performance.now() >= armed) done(); };
}

function video(root, v, n) {
  return new Promise(resolve => {
    root.innerHTML = '';
    let over = false;
    const done = () => {
      if (over) return;
      over = true;
      v.onended = v.onerror = null;
      v.pause();
      resolve();
    };
    v.style.cssText = 'width:100%;height:100%;object-fit:contain';
    root.appendChild(v);
    onSkip(button(root, 'SKIP VIDEO', SKIP_POS), done);
    const fail = () => button(root, `VIDEO ${n} COULD NOT LOAD. PRESS SKIP.`, 'bottom:20%');
    v.onended = done;
    v.onerror = fail;
    v.src = `${BASE}video${n}.mp4`;
    v.play().catch(err => {
      if (over) return;
      if (err.name !== 'NotAllowedError') return fail();
      const tap = button(root, 'TAP TO PLAY', '');
      tap.onclick = () => { tap.remove(); v.play().catch(fail); };
    });
  });
}

function card(root, text, { skip = false, ms = 5000, drone = false } = {}) {
  return new Promise(resolve => {
    root.innerHTML = '';
    const h = document.createElement('h1');
    h.textContent = text;
    h.style.cssText = 'color:#e8dcc4;font:400 clamp(20px,4vw,44px) Georgia,serif;letter-spacing:.2em;text-align:center;padding:24px';
    root.appendChild(h);
    h.animate([{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: ms, fill: 'forwards' });
    let ac;
    if (drone && window.AudioContext) { // synthesized placeholder until you add a music file
      ac = new AudioContext();
      const g = ac.createGain();
      g.gain.setValueAtTime(0, ac.currentTime);
      g.gain.linearRampToValueAtTime(.12, ac.currentTime + 2);
      g.connect(ac.destination);
      for (const f of [55, 55.6, 82.4]) {
        const o = ac.createOscillator();
        o.frequency.value = f; o.connect(g); o.start();
      }
    }
    let over = false;
    const done = () => {
      if (over) return;
      over = true;
      clearTimeout(timer); ac?.close(); resolve();
    };
    const timer = setTimeout(done, ms);
    if (skip) onSkip(button(root, 'SKIP', SKIP_POS), done);
  });
}

async function run(steps) {
  if (busy) return false;
  busy = true;
  const root = overlay();
  const v = document.createElement('video'); // one element, so sound stays unlocked
  v.playsInline = true; v.preload = 'auto';
  try {
    for (const s of steps) {
      if (typeof s === 'number') await video(root, v, s);
      else await card(root, s.text, s);
    }
  } finally {
    v.removeAttribute('src'); v.load(); root.remove(); busy = false;
  }
  return true;
}

export const playIntro = () => run([8, 7, { text: 'HUMANS ARE DIVIDED INTO 4 GROUPS', skip: true, drone: true, ms: 6000 }, 6, 5, 4]);
export const playAfterDeliveries = () => run([3, 2]);
export const playEnding = () => run([1, { text: 'NEXT SESSION COMING SOON' }]);
