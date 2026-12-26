// Room screen and connection.
// VITE_SERVER_URL is only needed when the page and the room server are hosted separately.
const SERVER = (import.meta.env.VITE_SERVER_URL || location.origin).replace(/^http/, 'ws').replace(/\/$/, '');
export function openRoom({mode, resume, onStart}) {
  const net = {names: {}, peers: {}, state: null};
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:5;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#17120df5';
  document.body.append(box);
  const el = (tag, text, on) => { const e = document.createElement(tag); e.textContent = text; if (on) e.onclick = on; box.append(e); return e; };
  let ws, token = resume?.token, started = false;
  net.send = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  // Keeps this seat in the room across the page reload that "Play again" does.
  net.again = () => { sessionStorage.setItem('rejoin', JSON.stringify({code: net.code, token})); net.send({t: 'again'}); };
  function connect(first) {
    if (ws) { ws.onclose = ws.onmessage = null; ws.close(); }
    ws = new WebSocket(`${SERVER}/ws`);
    ws.onopen = () => net.send(first);
    ws.onclose = () => { if (started) setTimeout(() => connect({t: 'rejoin', code: net.code, token}), 1500); else if (box.isConnected) show('Cannot reach the room server.'); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.t === 'you') { net.id = m.id; token = m.token; }
      else if (m.t === 'error') { started = false; show(m.text); }
      else if (m.t === 'lobby') lobby(m);
      else if (m.t === 'state') { net.peers = m.peers; net.state = m.sim; }
      else if (m.t === 'start') { started = true; let n = 3; box.replaceChildren(); const h = el('h1', n); const i = setInterval(() => { if (--n) h.textContent = n; else { clearInterval(i); box.remove(); onStart(); } }, 1000); }
    };
  }
  function show(error) {
    if (!box.isConnected) document.body.append(box);
    box.replaceChildren();
    el('h2', mode === 'drive' ? 'Room Drive' : 'Room Survival'); if (error) el('p', error);
    const name = el('input', ''); name.placeholder = 'Your name'; name.maxLength = 16;
    el('button', 'Create room', () => connect({t: 'create', mode, name: name.value}));
    const input = el('input', ''); input.placeholder = 'Room code'; input.value = '';
    el('button', 'Join room', () => connect({t: 'join', code: input.value.trim(), name: name.value}));
    el('button', 'Back', () => location.reload());
  }
  function lobby(m) {
    net.code = m.code; mode = m.mode; net.mode = m.mode; net.minutes = m.minutes;
    for (const p of m.players) net.names[p.id] = p.name;
    if (started) return;
    box.replaceChildren();
    el('h2', `${m.mode === 'drive' ? 'Drive' : 'Survival'} room ${m.code}`);
    el('button', 'Share code', () => navigator.share ? navigator.share({text: `Join my Sandveil room: ${m.code}`}).catch(() => {}) : navigator.clipboard?.writeText(m.code));
    for (let i = 0; i < 4; i++) { const p = m.players[i]; el('div', p ? `👤 ${p.name} · ${p.id === m.leader ? 'Leader' : p.ready ? 'Ready' : 'Not ready'}` : 'Empty slot'); }
    const lead = m.leader === net.id;
    if (m.mode === 'survival') {
      const pick = el('select', '');
      for (const n of [10, 15, 20, 30, 45]) pick.add(new Option(`${n} minutes`, n, false, n === m.minutes));
      pick.disabled = !lead; pick.onchange = () => net.send({t: 'minutes', minutes: +pick.value});
    }
    if (lead) el('button', 'Start match', () => net.send({t: 'start'})).disabled = !m.players.every(p => p.ready || p.id === m.leader);
    else el('button', 'Ready / not ready', () => net.send({t: 'ready'}));
    el('button', 'Leave room', () => { net.send({t: 'leave'}); location.reload(); });
  }
  show();
  if (resume) { net.code = resume.code; box.replaceChildren(); el('p', 'Returning to your room…'); connect({t: 'rejoin', ...resume}); }
  return net;
}
