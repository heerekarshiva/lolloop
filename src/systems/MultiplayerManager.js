/**
 * Handles both WebSocket online two-device multiplayer (via room codes & reconnect tokens)
 * AND BroadcastChannel same-browser multi-tab fallback for instant testing.
 */
class MultiplayerManager {
  constructor() {
    this.mode = 'local'; // 'local' | 'online'
    this.ws = null;
    this.channel = null;
    this.roomCode = null;
    this.role = null; // 'p1' | 'p2'
    this.reconnectToken = null;
    this.peerConnected = false;
    this.status = 'Offline (Local Co-op Ready)';
    this.listeners = new Set();
  }

  getDefaultServerUrl() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('ws')) return params.get('ws');
    if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return `ws://${window.location.hostname}:8080`;
    }
    return '';
  }

  onEvent(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(payload) {
    for (const fn of this.listeners) {
      fn(payload);
    }
  }

  connect(serverUrl = this.getDefaultServerUrl()) {
    return new Promise((resolve) => {
      if (!serverUrl) {
        // Fallback to BroadcastChannel for same-origin two-tab testing when no WS URL is configured
        this.enableBroadcastFallback();
        resolve({ ok: true, transport: 'broadcast' });
        return;
      }

      try {
        const ws = new WebSocket(serverUrl);
        let settled = false;
        const timeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            ws.close();
            this.enableBroadcastFallback();
            resolve({ ok: true, transport: 'broadcast' });
          }
        }, 2500);

        ws.onopen = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          this.ws = ws;
          this.status = `Connected to ${serverUrl}`;
          this.attachSocketHandlers(ws);
          resolve({ ok: true, transport: 'ws' });
        };

        ws.onerror = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          this.enableBroadcastFallback();
          resolve({ ok: true, transport: 'broadcast' });
        };
      } catch {
        this.enableBroadcastFallback();
        resolve({ ok: true, transport: 'broadcast' });
      }
    });
  }

  enableBroadcastFallback() {
    if (this.channel) this.channel.close();
    this.channel = new BroadcastChannel('emotion_monster_room_bus');
    this.status = 'Browser Tab Sync Ready (Start `npm run server` for cross-device WebSocket)';
    this.channel.onmessage = (ev) => this.handleMessage(ev.data, true);
  }

  attachSocketHandlers(ws) {
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        this.handleMessage(msg, false);
      } catch {}
    };

    ws.onclose = () => {
      if (this.mode === 'online' && this.roomCode && this.reconnectToken) {
        this.status = 'Connection lost — attempting reconnect...';
        this.emit({ type: 'STATUS', status: this.status });
        setTimeout(() => this.attemptReconnect(), 1800);
      }
    };
  }

  async attemptReconnect() {
    const url = this.getDefaultServerUrl();
    if (!url || !this.roomCode || !this.reconnectToken) return;
    const res = await this.connect(url);
    if (res.transport === 'ws') {
      this.sendRaw({
        type: 'JOIN_ROOM',
        code: this.roomCode,
        token: this.reconnectToken
      });
    }
  }

  sendRaw(msg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (this.channel) {
      this.channel.postMessage({ ...msg, _senderRole: this.role, _room: this.roomCode });
    }
  }

  createRoom({ role = 'p1', characterId = 'bloby', levelId = 'tutorial' }) {
    this.mode = 'online';
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendRaw({ type: 'CREATE_ROOM', role, characterId, levelId });
    } else {
      const code = Math.random().toString(36).substring(2, 7).toUpperCase();
      this.roomCode = code;
      this.role = role;
      this.reconnectToken = `local-${Date.now()}`;
      this.peerConnected = false;
      this.status = `Room ${code} created (${role.toUpperCase()}). Share code with Player 2!`;
      this.emit({ type: 'ROOM_CREATED', code, role, characterId, levelId });
    }
  }

  joinRoom(code, rolePreference = null) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return;
    this.mode = 'online';
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendRaw({ type: 'JOIN_ROOM', code: cleanCode, token: this.reconnectToken });
    } else {
      this.roomCode = cleanCode;
      this.role = rolePreference || 'p2';
      this.peerConnected = true;
      this.status = `Joined Room ${cleanCode} as ${this.role.toUpperCase()}!`;
      this.sendRaw({ type: 'PEER_JOINED', role: this.role, code: cleanCode });
      this.emit({ type: 'ROOM_JOINED', code: cleanCode, role: this.role });
    }
  }

  startOnlineGame(characterId, levelId) {
    this.sendRaw({ type: 'START_GAME', characterId, levelId });
    this.emit({ type: 'GAME_STARTED', characterId, levelId });
  }

  sendEmotionInput(emotionId) {
    if (this.mode !== 'online') return;
    this.sendRaw({ type: 'INPUT_P1', emotionId });
  }

  sendMovementInput(inputState) {
    if (this.mode !== 'online') return;
    this.sendRaw({ type: 'INPUT_P2', input: inputState });
  }

  sendStateSync(stateSnapshot) {
    if (this.mode !== 'online') return;
    this.sendRaw({ type: 'STATE_SYNC', state: stateSnapshot });
  }

  handleMessage(msg, isBroadcast) {
    if (!msg) return;
    if (isBroadcast && msg._room && this.roomCode && msg._room !== this.roomCode) return;

    if (msg.type === 'ROOM_CREATED') {
      this.roomCode = msg.code;
      this.role = msg.role;
      this.reconnectToken = msg.token;
      this.status = `Room ${msg.code} created! Waiting for partner...`;
    } else if (msg.type === 'ROOM_JOINED') {
      this.roomCode = msg.code;
      this.role = msg.role;
      this.reconnectToken = msg.token;
      this.peerConnected = true;
      this.status = `Connected to Room ${msg.code} as ${msg.role.toUpperCase()}`;
    } else if (msg.type === 'PEER_JOINED' || msg.type === 'PEER_RECONNECTED') {
      this.peerConnected = true;
      this.status = `Partner (${msg.role.toUpperCase()}) connected to Room ${this.roomCode}!`;
    } else if (msg.type === 'PEER_DISCONNECTED') {
      this.peerConnected = false;
      this.status = `Partner disconnected — waiting for reconnect...`;
    } else if (msg.type === 'ERROR') {
      this.status = msg.message;
    }

    this.emit(msg);
  }

  disconnect() {
    this.mode = 'local';
    this.roomCode = null;
    this.role = null;
    this.peerConnected = false;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    this.status = 'Local Two-Player Co-op';
  }
}

export const multiplayerManager = new MultiplayerManager();
export default multiplayerManager;
