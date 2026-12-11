import { io } from 'socket.io-client';

/**
 * Socket.IO client wrapper managing room creation, shareable /room/CODE URLs,
 * 6-char room codes, P1/P2 role assignment, input sequencing, and reconnection.
 */
class SocketMultiplayer {
  constructor() {
    this.socket = null;
    this.mode = 'local'; // 'local' | 'online'
    this.roomCode = null;
    this.role = null; // 'p1' | 'p2'
    this.token = null;
    this.roomMeta = null;
    this.p1Seq = 0;
    this.p2Seq = 0;
    this.listeners = new Set();
  }

  getServerUrl() {
    if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL;
    return undefined; // Same-origin (proxied by Vite in dev, served by Express in prod)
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

  connect() {
    return new Promise((resolve) => {
      if (this.socket && this.socket.connected) {
        resolve({ ok: true });
        return;
      }

      if (this.socket) {
        this.socket.disconnect();
      }

      const url = this.getServerUrl();
      this.socket = io(url, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 8,
        reconnectionDelay: 1000
      });

      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({ ok: false, error: 'Could not reach game server. Make sure `npm run server` is running.' });
        }
      }, 4000);

      this.socket.on('connect', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({ ok: true });
        }
        // Auto-rejoin on transient socket reconnect
        if (this.mode === 'online' && this.roomCode && this.token) {
          this.joinRoom(this.roomCode, this.token);
        }
      });

      this.socket.on('connect_error', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({ ok: false, error: 'Server unreachable. Start backend with `npm run server`.' });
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
      this.socket.on('game_state', (snapshot) => {
        this.emitLocal('game_state', snapshot);
      });
      this.socket.on('p1_emotion', (data) => {
        this.emitLocal('p1_emotion', data);
      });
      this.socket.on('state_sync', (data) => {
        this.emitLocal('state_sync', data);
      });
      this.socket.on('game_paused', (data) => {
        this.emitLocal('game_paused', data);
      });
      this.socket.on('partner_disconnected', (data) => {
        this.emitLocal('partner_disconnected', data);
      });
      this.socket.on('session_resumed', (data) => {
        this.emitLocal('session_resumed', data);
      });
      this.socket.on('room_error', (data) => {
        this.emitLocal('room_error', data);
      });
    });
  }

  async createRoom({ characterId = 'bloby', skinId = 'default', worldId = 'candy_kingdom', levelNum = 1 } = {}) {
    const conn = await this.connect();
    if (!conn.ok) return conn;

    return new Promise((resolve) => {
      this.socket.emit('create_room', { characterId, skinId, worldId, levelNum }, (res) => {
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

  async joinRoom(code, explicitToken = null) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean || clean.length < 4) {
      return { ok: false, error: 'Please enter a valid 6-character room code.' };
    }

    const conn = await this.connect();
    if (!conn.ok) return conn;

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

  selectCharacter(characterId, skinId) {
    if (this.socket && this.mode === 'online') {
      this.socket.emit('select_character', { characterId, skinId });
    }
  }

  selectWorldLevel(worldId, levelNum) {
    if (this.socket && this.mode === 'online') {
      this.socket.emit('select_world_level', { worldId, levelNum });
    }
  }

  startGame({ characterId, skinId, worldId, levelNum }) {
    if (this.socket && this.mode === 'online') {
      this.socket.emit('start_game', { characterId, skinId, worldId, levelNum });
    }
  }

  sendEmotion(emotion) {
    if (this.socket && this.mode === 'online' && this.role === 'p1') {
      this.p1Seq += 1;
      this.socket.emit('p1_emotion', { emotion, seq: this.p1Seq });
    }
  }

  sendP2Input(input) {
    if (this.socket && this.mode === 'online' && this.role === 'p2') {
      this.p2Seq += 1;
      this.socket.emit('p2_input', { input, seq: this.p2Seq });
    }
  }

  sendStateSync(state) {
    if (this.socket && this.mode === 'online' && this.role === 'p2') {
      this.socket.emit('state_sync', { state });
    }
  }

  togglePause(paused) {
    if (this.socket && this.mode === 'online') {
      this.socket.emit('pause_toggle', { paused });
    }
  }

  restartLevel() {
    if (this.socket && this.mode === 'online') {
      this.socket.emit('restart_level');
    }
  }

  nextLevel(worldId, levelNum) {
    if (this.socket && this.mode === 'online') {
      this.socket.emit('next_level', { worldId, levelNum });
    }
  }

  leaveRoom() {
    this.mode = 'local';
    this.roomCode = null;
    this.role = null;
    this.roomMeta = null;
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    try {
      if (window.location.pathname.startsWith('/room/')) {
        window.history.replaceState({}, '', '/');
      }
    } catch {}
  }
}

export const socketMultiplayer = new SocketMultiplayer();
export default socketMultiplayer;
