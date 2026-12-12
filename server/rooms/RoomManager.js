import crypto from 'node:crypto';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 1000 * 60 * 15; // 15 min idle expiration

export default class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  generateRoomCode() {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
    }
    return this.rooms.has(code) ? this.generateRoomCode() : code;
  }

  createRoom({ socketId, characterId = 'bloby', skinId = 'default', worldId = 'candy_kingdom', levelNum = 1 }) {
    const code = this.generateRoomCode();
    const tokenP1 = crypto.randomUUID();

    const room = {
      code,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      status: 'waiting', // 'waiting' | 'playing' | 'paused_disconnect' | 'ended'
      characterId,
      skinId,
      worldId,
      levelNum,
      players: {
        p1: {
          role: 'p1',
          socketId,
          token: tokenP1,
          connected: true,
          ready: true,
          disconnectedAt: null
        },
        p2: null
      },
      tickTimer: null
    };

    this.rooms.set(code, room);
    return { room, role: 'p1', token: tokenP1 };
  }

  joinRoom({ code, socketId, playerToken = null }) {
    const clean = String(code || '').trim().toUpperCase();
    const room = this.rooms.get(clean);
    if (!room) {
      return { error: `Invalid room code "${clean}". Please check and try again.` };
    }

    room.lastActivityAt = Date.now();

    // Check reconnection first
    if (playerToken) {
      for (const role of ['p1', 'p2']) {
        const slot = room.players[role];
        if (slot && slot.token === playerToken) {
          slot.socketId = socketId;
          slot.connected = true;
          slot.disconnectedAt = null;
          if (room.status === 'paused_disconnect' && room.players.p1?.connected && room.players.p2?.connected) {
            room.status = 'playing';
          }
          return { room, role, token: slot.token, reconnected: true };
        }
      }
    }

    // A disconnected seat in a lobby that has not started can be taken over
    if (room.status === 'waiting') {
      for (const r of ['p1', 'p2']) {
        const sl = room.players[r];
        if (sl && !sl.connected && Date.now() - (sl.disconnectedAt || 0) > 3000) room.players[r] = null;
      }
    }

    // Assign open slot (2-player limit)
    if (!room.players.p1) {
      const token = crypto.randomUUID();
      room.players.p1 = { role: 'p1', socketId, token, connected: true, disconnectedAt: null };
      return { room, role: 'p1', token, reconnected: false };
    }
    if (!room.players.p2) {
      const token = crypto.randomUUID();
      room.players.p2 = { role: 'p2', socketId, token, connected: true, ready: false, disconnectedAt: null };
      return { room, role: 'p2', token, reconnected: false };
    }

    // If a slot has been disconnected for > 2s, allow replacement if no token matched? No—strictly report Room Full unless reconnecting with token.
    return { error: `Room "${clean}" is already full (2/2 players connected).` };
  }

  getRoom(code) {
    return this.rooms.get(String(code || '').trim().toUpperCase()) || null;
  }

  getRoomBySocket(socketId) {
    for (const room of this.rooms.values()) {
      for (const role of ['p1', 'p2']) {
        const slot = room.players[role];
        if (slot && slot.socketId === socketId) {
          return { room, role };
        }
      }
    }
    return null;
  }

  handleDisconnect(socketId) {
    const found = this.getRoomBySocket(socketId);
    if (!found) return null;
    const { room, role } = found;
    const slot = room.players[role];
    if (slot) {
      slot.connected = false;
      slot.socketId = null;
      slot.disconnectedAt = Date.now();
    }
    if (room.status === 'playing') {
      room.status = 'paused_disconnect';
    }
    return { room, role };
  }

  // Player deliberately leaves: free the slot so a new player can join
  handleLeave(socketId) {
    const found = this.getRoomBySocket(socketId);
    if (!found) return null;
    const { room, role } = found;
    if (role === 'p2') {
      room.players.p2 = null;
    } else if (room.players.p2) {
      // host left: promote nothing, mark disconnected; room expires if nobody returns
      room.players.p1.connected = false;
      room.players.p1.socketId = null;
    } else {
      this.destroyRoom(room.code);
    }
    if (room.status !== 'waiting') room.status = 'waiting';
    return { room, role };
  }

  cleanupExpiredRooms() {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const bothDisconnected =
        (!room.players.p1 || !room.players.p1.connected) &&
        (!room.players.p2 || !room.players.p2.connected);
      if (bothDisconnected && now - room.lastActivityAt > 120000) {
        this.destroyRoom(code);
      } else if (now - room.lastActivityAt > ROOM_TTL_MS) {
        this.destroyRoom(code);
      }
    }
  }

  destroyRoom(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    if (room.tickTimer) {
      clearInterval(room.tickTimer);
      room.tickTimer = null;
    }
    this.rooms.delete(code);
  }

  serializeRoomMeta(room) {
    return {
      code: room.code,
      status: room.status,
      characterId: room.characterId,
      skinId: room.skinId,
      worldId: room.worldId,
      levelNum: room.levelNum,
      p1Connected: Boolean(room.players.p1?.connected),
      p2Connected: Boolean(room.players.p2?.connected),
      p2Ready: Boolean(room.players.p2?.ready)
    };
  }
}
