/**
 * Emotion Monster – Room relay.
 * One shared monster: Player 2 (Body Master) hosts the physics simulation and streams state;
 * Player 1 (Emotion Master) sends emotions and receives the shared state.
 * The server validates rooms/roles, relays messages and tracks connection/ready/reconnect state.
 */
export default function attachSocketHandlers(io, roomManager) {
  const roomOf = (socket) => roomManager.getRoomBySocket(socket.id);

  io.on('connection', (socket) => {
    socket.on('create_room', (payload = {}, ack) => {
      const { room, role, token } = roomManager.createRoom({
        socketId: socket.id,
        characterId: payload.characterId || 'bloby',
        skinId: payload.skinId || 'default',
        worldId: payload.worldId || 'story',
        levelNum: payload.levelNum || 1
      });
      socket.join(room.code);
      const meta = roomManager.serializeRoomMeta(room);
      if (typeof ack === 'function') ack({ ok: true, code: room.code, role, token, room: meta });
      io.to(room.code).emit('room_update', meta);
    });

    socket.on('join_room', (payload = {}, ack) => {
      const result = roomManager.joinRoom({
        code: payload.code,
        socketId: socket.id,
        playerToken: payload.token || null
      });
      if (result.error) {
        if (typeof ack === 'function') ack({ ok: false, error: result.error });
        return;
      }
      const { room, role, token, reconnected } = result;
      socket.join(room.code);
      const meta = roomManager.serializeRoomMeta(room);
      if (typeof ack === 'function') ack({ ok: true, code: room.code, role, token, reconnected, room: meta });
      io.to(room.code).emit('room_update', meta);
      if (reconnected) {
        io.to(room.code).emit('session_resumed', { role });
        if (room.status === 'playing') {
          socket.emit('game_started', { room: { ...meta, mode: 'story' }, resume: true });
        }
      }
    });

    socket.on('select_character', (payload = {}) => {
      const f = roomOf(socket);
      if (!f) return;
      f.room.lastActivityAt = Date.now();
      f.room.characterId = payload.characterId || f.room.characterId;
      io.to(f.room.code).emit('room_update', roomManager.serializeRoomMeta(f.room));
    });

    socket.on('select_world_level', (payload = {}) => {
      const f = roomOf(socket);
      if (!f) return;
      f.room.lastActivityAt = Date.now();
      f.room.worldId = payload.worldId || f.room.worldId;
      f.room.levelNum = Number(payload.levelNum) || f.room.levelNum;
      io.to(f.room.code).emit('room_update', roomManager.serializeRoomMeta(f.room));
    });

    socket.on('set_ready', (payload = {}) => {
      const f = roomOf(socket);
      if (!f) return;
      f.room.players[f.role].ready = Boolean(payload.ready);
      f.room.lastActivityAt = Date.now();
      io.to(f.room.code).emit('room_update', roomManager.serializeRoomMeta(f.room));
    });

    socket.on('start_game', (payload = {}) => {
      const f = roomOf(socket);
      if (!f) return;
      const { room } = f;
      if (!room.players.p1?.connected || !room.players.p2?.connected) {
        socket.emit('room_error', { message: 'Waiting for both players to connect!' });
        return;
      }
      if (!room.players.p2.ready) {
        socket.emit('room_error', { message: 'Player 2 is not ready yet.' });
        return;
      }
      room.lastActivityAt = Date.now();
      room.worldId = payload.worldId || room.worldId;
      room.levelNum = Number(payload.levelNum) || room.levelNum;
      room.characterId = payload.characterId || room.characterId;
      room.status = 'playing';
      io.to(room.code).emit('game_started', {
        room: { ...roomManager.serializeRoomMeta(room), mode: 'story' }
      });
    });

    // Player 1 -> everyone else
    socket.on('p1_emotion', (payload = {}) => {
      const f = roomOf(socket);
      if (!f || f.role !== 'p1') return;
      f.room.lastActivityAt = Date.now();
      socket.to(f.room.code).emit('p1_emotion', { emotion: payload.emotion, seq: payload.seq });
    });

    // Player 2 (host of the shared monster) -> everyone else
    socket.on('state_sync', (payload = {}) => {
      const f = roomOf(socket);
      if (!f || f.role !== 'p2') return;
      f.room.lastActivityAt = Date.now();
      socket.volatile.to(f.room.code).emit('state_sync', payload);
    });

    // Generic reliable game events (pause, restart, next level, collect, win, lose, ...)
    socket.on('net_event', (payload = {}) => {
      const f = roomOf(socket);
      if (!f) return;
      f.room.lastActivityAt = Date.now();
      if (payload.type === 'level_state') f.room.status = payload.data?.status || f.room.status;
      socket.to(f.room.code).emit('net_event', { ...payload, from: f.role });
    });

    socket.on('leave_room', () => {
      const res = roomManager.handleLeave(socket.id);
      if (!res) return;
      socket.leave(res.room.code);
      io.to(res.room.code).emit('room_update', roomManager.serializeRoomMeta(res.room));
      io.to(res.room.code).emit('partner_disconnected', { role: res.role, left: true });
    });

    socket.on('disconnect', () => {
      const res = roomManager.handleDisconnect(socket.id);
      if (!res) return;
      io.to(res.room.code).emit('room_update', roomManager.serializeRoomMeta(res.room));
      io.to(res.room.code).emit('partner_disconnected', { role: res.role });
    });
  });

  setInterval(() => roomManager.cleanupExpiredRooms(), 30000);
}
