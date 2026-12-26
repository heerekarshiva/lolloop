import http from 'node:http';
import {createReadStream, existsSync, statSync} from 'node:fs';
import {join, normalize, extname} from 'node:path';
import {randomUUID, randomInt} from 'node:crypto';
import {WebSocketServer} from 'ws';
import {createSim} from './src/sim.js';

const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4'};
const web = http.createServer((req, res) => {
  let path; try { path = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  let file = join('dist', normalize(path));
  if (!existsSync(file) || statSync(file).isDirectory()) {
    if (extname(path)) { res.writeHead(404); return res.end('Not found'); }
    file = 'dist/index.html';
  }
  if (!existsSync(file)) { res.writeHead(503); return res.end('Run "npm run build" first.'); }
  const {size, mtime} = statSync(file), modified = mtime.toUTCString();
  const head = {'content-type': types[extname(file)] || 'application/octet-stream', 'last-modified': modified, 'accept-ranges': 'bytes',
    'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'};
  if (req.headers['if-modified-since'] === modified) { res.writeHead(304, head); return res.end(); }
  // Byte ranges: iPhones need them to play video.
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  let start = 0, end = size - 1;
  if (range) {
    start = +range[1]; if (range[2]) end = Math.min(+range[2], end);
    if (start > end) { res.writeHead(416, {'content-range': `bytes */${size}`}); return res.end(); }
    head['content-range'] = `bytes ${start}-${end}/${size}`;
  }
  res.writeHead(range ? 206 : 200, {...head, 'content-length': end - start + 1});
  createReadStream(file, {start, end}).on('error', () => res.destroy()).pipe(res);
});
const rooms = new Map();
const cast = (r, msg) => { const s = JSON.stringify(msg); for (const p of r.players) if (p.ws.readyState === 1) p.ws.send(s); };
const lobby = r => cast(r, {t: 'lobby', code: r.code, mode: r.mode, minutes: r.minutes, leader: r.leader, players: r.players.map(p => ({id: p.id, name: p.name, ready: p.ready}))});
// Back to the lobby after a finished match, keeping the same code and players.
function reset(r) {
  r.started = false; r.sim = null;
  for (const p of r.players) { p.ready = false; p.loaded = false; p.pos = null; }
}
function leave(r, p) {
  clearTimeout(p.timer);
  r.players = r.players.filter(x => x !== p);
  if (r.sim?.players[p.id]) r.sim.players[p.id].gone = true;
  if (!r.players.length) return rooms.delete(r.code);
  if (r.leader === p.id) r.leader = r.players[0].id;
  lobby(r);
}
new WebSocketServer({server: web, path: '/ws', maxPayload: 2048}).on('connection', ws => {
  let r, p;
  ws.on('error', () => {}); // oversized or broken frames close this socket only
  ws.on('message', data => {
    let m; try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const fail = text => ws.send(JSON.stringify({t: 'error', text}));
    if (!p) {
      if (m.t === 'rejoin') {
        r = rooms.get(m.code); p = r?.players.find(x => x.token === m.token);
        if (!p) return fail('That session has ended.');
        clearTimeout(p.timer); p.ws = ws; p.returning = false;
        ws.send(JSON.stringify({t: 'you', id: p.id, token: p.token}));
        if (!r.started) lobby(r);
        return;
      }
      if (m.t === 'create') {
        let code; do code = String(randomInt(100000, 999999)); while (rooms.has(code));
        r = {code, mode: m.mode === 'drive' ? 'drive' : 'survival', minutes: 10, players: []}; rooms.set(code, r);
      } else if (m.t === 'join') r = rooms.get(String(m.code));
      else return;
      if (!r || r.started || r.players.length >= 4) return fail(!r ? 'No room with that code.' : r.started ? 'That match has already started.' : 'Room is full.');
      p = {ws, id: randomUUID().slice(0, 8), token: randomUUID(), name: String(m.name || 'Survivor').slice(0, 16), ready: false};
      r.players.push(p); r.leader ??= p.id;
      ws.send(JSON.stringify({t: 'you', id: p.id, token: p.token}));
      return lobby(r);
    }
    const q = r.sim?.players[p.id];
    if (m.t === 'ready') { p.ready = !p.ready; lobby(r); }
    else if (m.t === 'minutes' && p.id === r.leader && [10, 15, 20, 30, 45].includes(m.minutes)) { r.minutes = m.minutes; lobby(r); }
    else if (m.t === 'start' && p.id === r.leader && !r.started && r.players.every(x => x.ready || x.id === r.leader)) {
      r.started = true;
      cast(r, {t: 'start'});
    } else if (m.t === 'pos' && r.started) {
      const v = Object.fromEntries(['x', 'y', 'z', 'fx', 'fz', 'h', 'car'].map(k => [k, Number(m[k]) || 0]));
      v.q = p.pos?.q; p.pos = v; p.loaded = true;
      if (q) Object.assign(q, v);
    } else if (m.t === 'car' && p.pos && Array.isArray(m.q)) p.pos.q = m.q.slice(0, 4).map(Number);
    else if (m.t === 'again') { if (r.sim?.over) reset(r); if (!r.started) { p.returning = true; lobby(r); } }
    else if (m.t === 'act') r.sim?.act(p.id, m.a, m.v);
    else if (m.t === 'leave') { leave(r, p); p = r = null; }
  });
  ws.on('close', () => {
    if (!p || p.ws !== ws) return;
    const room = r, who = p;
    if (!room.started && !who.returning) return leave(room, who);
    who.timer = setTimeout(() => leave(room, who), who.returning ? 300000 : 60000); // time to reconnect or reload
  });
});
setInterval(() => {
  for (const r of rooms.values()) {
    if (!r.started) continue;
    // the clock starts once every connected player has loaded in
    if (r.mode === 'survival' && !r.sim && r.players.every(p => p.loaded)) {
      r.sim = createSim(r.minutes, r.players.map(p => p.id));
      for (const p of r.players) Object.assign(r.sim.players[p.id], p.pos);
    }
    r.sim?.step(.1);
    cast(r, {t: 'state', peers: Object.fromEntries(r.players.filter(p => p.pos).map(p => [p.id, p.pos])), sim: r.sim});
  }
}, 100);
web.listen(process.env.PORT || 8080, () => console.log('Sandveil on http://localhost:' + (process.env.PORT || 8080)));
