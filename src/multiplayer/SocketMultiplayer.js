import { io } from 'socket.io-client';
import Peer from 'peerjs';

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode6() {
  let c = '';
  for (let i = 0; i < 6; i++) {
    c += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return c;
}

/**
 * Dual-transport Real-Time Multiplayer Client:
 * 1) Uses Socket.IO when a Node/Express backend is reachable (/api/health -> { ok: true }).
 * 2) Automatically uses PeerJS WebRTC P2P DataChannels on static hosting (e.g. Vercel)
 *    so two separate phones/browsers can play together via /room/CODE with zero backend setup!
 */
class SocketMultiplayer {
  constructor() {
    this.transport = 'none'; // 'socketio' | 'webrtc' | 'none'
    this.socket = null;
    this.peer = null;
    this.conn = null;

    this.mode = 'local'; // 'local' | 'online'
    this.roomCode = null;
    this.role = null; // 'p1' | 'p2'
    this.token = null;
    this.roomMeta = null;
    this.p1Seq = 0;
    this.p2Seq = 0;
    this.listeners = new Set();
  }

  extractRoomCodeFromUrl() {
    const match = window.location.pathname.match(/\/room\/([A-Za-z0-9]{4,8})/i);
    if (match) return match[1].toUpperCase();
    const qp = new URLSearchParams(window.location.search).get('room');
    return qp ? qp.trim().toUpperCase() : null;
  }

  getInvitationUrl(code = this.roomCode) {
    if (!code) return window.location.origin;
    return `${window.location.origin}/room/${code}`;
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emitLocal(event, payload) {
    for (const fn of this.listeners) {
      fn(event, payload);
    }
  }

  getServerUrl() {
    const u = import.meta.env.VITE_SOCKET_URL || '';
    return u ? u.replace(/\/$/, '') : '';
  }

  async hasSocketBackend() {
    const base = this.getServerUrl();
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), base ? 6000 : 1200);
      const res = await fetch(`${base}/api/health`, { signal: controller.signal });
      clearTimeout(t);
      if (!res.ok) return false;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return false;
      const data = await res.json();
      return Boolean(data?.ok);
    } catch {
      return false;
    }
  }

  // --- Socket.IO Transport ---
  connectSocketIO() {
    return new Promise((resolve) => {
      if (this.socket && this.socket.connected) {
        this.transport = 'socketio';
        resolve({ ok: true });
        return;
      }
      if (this.socket) this.socket.disconnect();

      const url = this.getServerUrl() || undefined;
      this.socket = io(url, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000
      });

      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({ ok: false });
        }
      }, 8000);

      this.socket.on('connect', () => {
        this.transport = 'socketio';
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({ ok: true });
        }
        if (this.mode === 'online' && this.roomCode && this.token) {
          // automatic reconnection: reclaim the same seat with our token
          this.socket.emit('join_room', { code: this.roomCode, token: this.token }, (res) => {
            if (res?.ok) this.emitLocal('reconnected', res);
          });
        }
      });

      this.socket.on('connect_error', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({ ok: false });
        }
      });

      this.socket.on('room_update', (meta) => {
        this.roomMeta = meta;
        this.emitLocal('room_update', meta);
      });
      this.socket.on('game_started', (data) => {
        this.roomMeta = data.room;
        this.emitLocal('game_started', data);
      });
      this.socket.on('game_state', (snap) => this.emitLocal('game_state', snap));
      this.socket.on('p1_emotion', (d) => this.emitLocal('p1_emotion', d));
      this.socket.on('net_event', (d) => this.emitLocal('net_event', d));
      this.socket.on('disconnect', () => this.emitLocal('self_disconnected', {}));
      this.socket.on('state_sync', (d) => this.emitLocal('state_sync', d));
      this.socket.on('game_paused', (d) => this.emitLocal('game_paused', d));
      this.socket.on('partner_disconnected', (d) => this.emitLocal('partner_disconnected', d));
      this.socket.on('session_resumed', (d) => this.emitLocal('session_resumed', d));
      this.socket.on('room_error', (d) => this.emitLocal('room_error', d));
    });
  }

  // --- WebRTC PeerJS Transport (Works directly on Vercel static hosting!) ---
  createPeerRoom({ characterId = 'bloby', worldId = 'story', levelNum = 1 }) {
    this.cleanupPeer();
    const code = makeCode6();
    const peerId = `em-cringe-${code}`;

    return new Promise((resolve) => {
      const peer = new Peer(peerId, { debug: 0 });
      this.peer = peer;
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({ ok: false, error: 'WebRTC signaling timed out. Please retry.' });
        }
      }, 7000);

      peer.on('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);

        this.transport = 'webrtc';
        this.mode = 'online';
        this.roomCode = code;
        this.role = 'p1';
        this.token = `p1_${code}`;
        this.roomMeta = {
          code,
          status: 'waiting',
          characterId,
          worldId,
          levelNum,
          p1Connected: true,
          p2Connected: false
        };

        try {
          window.history.replaceState({}, '', `/room/${code}`);
        } catch {}

        resolve({ ok: true, code, role: 'p1', room: this.roomMeta });
      });

      peer.on('connection', (conn) => {
        if (this.conn && this.conn.open) {
          conn.on('open', () => {
            conn.send({ type: 'room_error', message: `Room ${code} is already full (2/2 players).` });
            setTimeout(() => conn.close(), 150);
          });
          return;
        }
        this.attachPeerConn(conn, true);
      });

      peer.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({ ok: false, error: err?.message || 'Peer connection error' });
        } else {
          this.emitLocal('room_error', { message: err?.message || 'Connection issue' });
        }
      });
    });
  }

  joinPeerRoom(code) {
    this.cleanupPeer();
    const clean = String(code || '').trim().toUpperCase();
    const hostPeerId = `em-cringe-${clean}`;

    return new Promise((resolve) => {
      const peer = new Peer(undefined, { debug: 0 });
      this.peer = peer;
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.cleanupPeer();
          resolve({
            ok: false,
            error: `Room "${clean}" not found or Player 1 is offline. Verify the code and try again.`
          });
        }
      }, 7500);

      peer.on('open', () => {
        const conn = peer.connect(hostPeerId, { reliable: true });
        this.attachPeerConn(conn, false);

        conn.on('open', () => {
          conn.send({ type: 'hello_p2', code: clean });
        });

        // Wait for host room_update or room_error
        const onMsg = (ev, payload) => {
          if (ev === 'room_update' && !settled) {
            settled = true;
            clearTimeout(timer);
            this.transport = 'webrtc';
            this.mode = 'online';
            this.roomCode = clean;
            this.role = 'p2';
            this.token = `p2_${clean}`;
            this.roomMeta = payload;
            try {
              window.history.replaceState({}, '', `/room/${clean}`);
            } catch {}
            unsub();
            resolve({ ok: true, code: clean, role: 'p2', room: payload });
          } else if (ev === 'room_error' && !settled) {
            settled = true;
            clearTimeout(timer);
            unsub();
            resolve({ ok: false, error: payload?.message || 'Room full or invalid.' });
          }
        };
        const unsub = this.on(onMsg);
      });

      peer.on('error', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.cleanupPeer();
          resolve({
            ok: false,
            error: `Room "${clean}" was not found. Make sure Player 1 still has the room open.`
          });
        }
      });
    });
  }

  attachPeerConn(conn, isHost) {
    this.conn = conn;

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (isHost && msg.type === 'hello_p2') {
        this.roomMeta = { ...this.roomMeta, p2Connected: true };
        this.sendPeer({ type: 'room_update', payload: this.roomMeta });
        this.emitLocal('room_update', this.roomMeta);
        return;
      }

      if (msg.type === 'room_update') {
        this.roomMeta = msg.payload;
        this.emitLocal('room_update', msg.payload);
      } else if (msg.type === 'game_started') {
        this.roomMeta = msg.payload.room;
        this.emitLocal('game_started', msg.payload);
      } else if (msg.type === 'p1_emotion') {
        this.emitLocal('p1_emotion', msg.payload);
      } else if (msg.type === 'p2_input') {
        this.emitLocal('p2_input', msg.payload);
      } else if (msg.type === 'state_sync') {
        this.emitLocal('state_sync', msg.payload);
      } else if (msg.type === 'game_paused') {
        this.emitLocal('game_paused', msg.payload);
      } else if (msg.type === 'restart_level') {
        this.emitLocal('restart_level', msg.payload);
      } else if (msg.type === 'next_level') {
        this.emitLocal('next_level', msg.payload);
      } else if (msg.type === 'net_event') {
        this.emitLocal('net_event', msg.payload);
      } else if (msg.type === 'set_ready') {
        this.roomMeta = { ...this.roomMeta, p2Ready: Boolean(msg.payload?.ready) };
        this.sendPeer({ type: 'room_update', payload: this.roomMeta });
        this.emitLocal('room_update', this.roomMeta);
      } else if (msg.type === 'room_error') {
        this.emitLocal('room_error', msg.payload || msg);
      }
    });

    conn.on('close', () => {
      if (this.mode !== 'online') return;
      if (isHost && this.roomMeta) {
        this.roomMeta = { ...this.roomMeta, p2Connected: false };
        this.emitLocal('room_update', this.roomMeta);
      }
      this.emitLocal('partner_disconnected', { role: isHost ? 'p2' : 'p1' });
    });
  }

  sendPeer(msg) {
    if (this.conn && this.conn.open) {
      this.conn.send(msg);
    }
  }

  cleanupPeer() {
    if (this.conn) {
      try {
        this.conn.close();
      } catch {}
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {}
      this.peer = null;
    }
  }

  // --- Unified Public API ---
  async createRoom({ characterId = 'bloby', worldId = 'story', levelNum = 1 } = {}) {
    const useSocket = await this.hasSocketBackend();
    if (useSocket) {
      const c = await this.connectSocketIO();
      if (c.ok) {
        return new Promise((resolve) => {
          this.socket.emit('create_room', { characterId, worldId, levelNum }, (res) => {
            if (res?.ok) {
              this.mode = 'online';
              this.roomCode = res.code;
              this.role = res.role;
              this.token = res.token;
              this.roomMeta = res.room;
              try {
                window.sessionStorage.setItem(`em_token_${res.code}`, res.token);
                window.history.replaceState({}, '', `/room/${res.code}`);
              } catch {}
            }
            resolve(res);
          });
        });
      }
    }
    return this.createPeerRoom({ characterId, worldId, levelNum });
  }

  async joinRoom(code, explicitToken = null) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean || clean.length < 4) {
      return { ok: false, error: 'Please enter a valid 6-character room code.' };
    }

    const useSocket = await this.hasSocketBackend();
    if (useSocket) {
      const c = await this.connectSocketIO();
      if (c.ok) {
        let savedToken = explicitToken;
        if (!savedToken) {
          try {
            savedToken = window.sessionStorage.getItem(`em_token_${clean}`);
          } catch {}
        }
        return new Promise((resolve) => {
          this.socket.emit('join_room', { code: clean, token: savedToken }, (res) => {
            if (res?.ok) {
              this.mode = 'online';
              this.roomCode = res.code;
              this.role = res.role;
              this.token = res.token;
              this.roomMeta = res.room;
              try {
                window.sessionStorage.setItem(`em_token_${res.code}`, res.token);
                window.history.replaceState({}, '', `/room/${res.code}`);
              } catch {}
            }
            resolve(res);
          });
        });
      }
    }

    return this.joinPeerRoom(clean);
  }

  selectCharacter(characterId) {
    if (this.mode !== 'online') return;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('select_character', { characterId });
    } else if (this.roomMeta) {
      this.roomMeta = { ...this.roomMeta, characterId };
      this.sendPeer({ type: 'room_update', payload: this.roomMeta });
      this.emitLocal('room_update', this.roomMeta);
    }
  }

  selectWorldLevel(worldId, levelNum) {
    if (this.mode !== 'online') return;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('select_world_level', { worldId, levelNum });
    } else if (this.roomMeta) {
      this.roomMeta = { ...this.roomMeta, worldId, levelNum };
      this.sendPeer({ type: 'room_update', payload: this.roomMeta });
      this.emitLocal('room_update', this.roomMeta);
    }
  }

  startGame({ characterId, worldId, levelNum }) {
    if (this.mode !== 'online') return;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('start_game', { characterId, worldId, levelNum });
    } else {
      const room = {
        ...(this.roomMeta || {}),
        characterId,
        worldId,
        levelNum,
        mode: worldId === 'unlimited' ? 'unlimited' : 'story',
        status: 'playing'
      };
      this.roomMeta = room;
      const payload = { room };
      this.sendPeer({ type: 'game_started', payload });
      this.emitLocal('game_started', payload);
    }
  }

  sendEmotion(emotion) {
    if (this.mode !== 'online' || this.role !== 'p1') return;
    this.p1Seq += 1;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('p1_emotion', { emotion, seq: this.p1Seq });
    } else {
      this.sendPeer({ type: 'p1_emotion', payload: { emotion, seq: this.p1Seq } });
    }
  }

  sendP2Input(input) {
    if (this.mode !== 'online' || this.role !== 'p2') return;
    this.p2Seq += 1;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('p2_input', { input, seq: this.p2Seq });
    } else {
      this.sendPeer({ type: 'p2_input', payload: { input, seq: this.p2Seq } });
    }
  }

  sendStateSync(state) {
    if (this.mode !== 'online' || this.role !== 'p2') return;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('state_sync', { state });
    } else {
      this.sendPeer({ type: 'state_sync', payload: { state } });
    }
  }

  setReady(ready) {
    if (this.mode !== 'online') return;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('set_ready', { ready });
    } else {
      this.roomMeta = { ...this.roomMeta, p2Ready: ready };
      this.sendPeer({ type: 'set_ready', payload: { ready } });
      this.emitLocal('room_update', this.roomMeta);
    }
  }

  /** Reliable game event to the partner: pause, restart, next, win, lose, collect... */
  sendEvent(type, data = {}) {
    if (this.mode !== 'online') return;
    const payload = { type, data, from: this.role };
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('net_event', payload);
    } else {
      this.sendPeer({ type: 'net_event', payload });
    }
  }

  togglePause(paused) {
    if (this.mode !== 'online') return;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('pause_toggle', { paused });
    } else {
      this.sendPeer({ type: 'game_paused', payload: { paused } });
    }
  }

  restartLevel() {
    if (this.mode !== 'online') return;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('restart_level');
    } else {
      this.sendPeer({ type: 'restart_level', payload: {} });
      this.emitLocal('restart_level', {});
    }
  }

  nextLevel(worldId, levelNum) {
    if (this.mode !== 'online') return;
    if (this.transport === 'socketio' && this.socket) {
      this.socket.emit('next_level', { worldId, levelNum });
    } else {
      this.sendPeer({ type: 'next_level', payload: { worldId, levelNum } });
      this.emitLocal('next_level', { worldId, levelNum });
    }
  }

  leaveRoom() {
    try {
      if (this.transport === 'socketio' && this.socket) this.socket.emit('leave_room');
    } catch {}
    this.mode = 'local';
    this.transport = 'none';
    this.roomCode = null;
    this.role = null;
    this.token = null;
    this.roomMeta = null;
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.cleanupPeer();
    try {
      if (window.location.pathname.startsWith('/room/')) {
        window.history.replaceState({}, '', '/');
      }
    } catch {}
  }
}

export const socketMultiplayer = new SocketMultiplayer();
export default socketMultiplayer;
