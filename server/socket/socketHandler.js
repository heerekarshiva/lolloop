export default function attachSocketHandlers(io, roomManager) {
  function startRoomLoop(room) {
    if (room.tickTimer) clearInterval(room.tickTimer);
    let last = Date.now();
    room.tickTimer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (room.status !== 'playing') return;
      room.engine.step(dt);
      const snapshot = room.engine.getSnapshot();
      io.to(room.code).emit('game_state', snapshot);

      if (snapshot.status === 'victory' || snapshot.status === 'gameover') {
        room.status = 'ended';
      }
    }, 33); // ~30Hz authoritative tick
  }

  io.on('connection', (socket) => {
    socket.on('create_room', (payload = {}, ack) => {
      const { room, role, token } = roomManager.createRoom({
        socketId: socket.id,
        characterId: payload.characterId || 'bloby',
        skinId: payload.skinId || 'default',
        worldId: payload.worldId || 'candy_kingdom',
        levelNum: payload.levelNum || 1
      });
      socket.join(room.code);
      const res = {
        ok: true,
        code: room.code,
        role,
        token,
        room: roomManager.serializeRoomMeta(room)
      };
      if (typeof ack === 'function') ack(res);
      socket.emit('room_update', roomManager.serializeRoomMeta(room));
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

      if (typeof ack === 'function') {
        ack({ ok: true, code: room.code, role, token, reconnected, room: meta });
      }

      io.to(room.code).emit('room_update', meta);
      if (reconnected && room.status === 'playing') {
        io.to(room.code).emit('session_resumed', { role });
        io.to(room.code).emit('game_state', room.engine.getSnapshot());
      }
    });

    socket.on('select_character', (payload = {}) => {
      const found = roomManager.getRoomBySocket(socket.id);
      if (!found) return;
      const { room } = found;
      room.lastActivityAt = Date.now();
      room.characterId = payload.characterId || room.characterId;
      room.skinId = payload.skinId || room.skinId;
      room.engine.setCharacter(room.characterId, room.skinId);
      io.to(room.code).emit('room_update', roomManager.serializeRoomMeta(room));
    });

    socket.on('select_world_level', (payload = {}) => {
      const found = roomManager.getRoomBySocket(socket.id);
      if (!found) return;
      const { room } = found;
      room.lastActivityAt = Date.now();
      room.worldId = payload.worldId || room.worldId;
      room.levelNum = Number(payload.levelNum) || room.levelNum;
      io.to(room.code).emit('room_update', roomManager.serializeRoomMeta(room));
    });

    socket.on('start_game', (payload = {}) => {
      const found = roomManager.getRoomBySocket(socket.id);
      if (!found) return;
      const { room } = found;
      if (!room.players.p1?.connected || !room.players.p2?.connected) {
        socket.emit('room_error', { message: 'Waiting for both Player 1 and Player 2 to connect!' });
        return;
      }

      room.lastActivityAt = Date.now();
      room.worldId = payload.worldId || room.worldId;
      room.levelNum = Number(payload.levelNum) || room.levelNum;
      room.characterId = payload.characterId || room.characterId;
      room.skinId = payload.skinId || room.skinId;

      room.engine.setCharacter(room.characterId, room.skinId);
      room.engine.loadLevel(room.worldId, room.levelNum);
      room.status = 'playing';

      io.to(room.code).emit('game_started', {
        room: { ...roomManager.serializeRoomMeta(room), mode: room.worldId === 'unlimited' ? 'unlimited' : 'story' },
        snapshot: room.engine.getSnapshot()
      });
      startRoomLoop(room);
    });

    socket.on('p1_emotion', (payload = {}) => {
      const found = roomManager.getRoomBySocket(socket.id);
      if (!found || found.role !== 'p1') return;
      const { room } = found;
      room.lastActivityAt = Date.now();
      room.engine.setEmotion(payload.emotion, payload.seq ?? null);
      socket.to(room.code).emit('p1_emotion', { emotion: payload.emotion });
    });

    socket.on('p2_input', (payload = {}) => {
      const found = roomManager.getRoomBySocket(socket.id);
      if (!found || found.role !== 'p2') return;
      const { room } = found;
      room.lastActivityAt = Date.now();
      room.engine.setP2Input(payload.input || {}, payload.seq ?? null);
    });

    socket.on('state_sync', (payload = {}) => {
      const found = roomManager.getRoomBySocket(socket.id);
      if (!found || found.role !== 'p2') return;
      const { room } = found;
      room.lastActivityAt = Date.now();
      socket.to(room.code).emit('state_sync', payload);
    });

    socket.on('pause_toggle', (payload = {}) => {
      const found = roomManager.getRoomBySocket(socket.id);
      if (!found) return;
      const { room } = found;
      room.engine.paused = Boolean(payload.paused);
      io.to(room.code).emit('game_paused', { paused: room.engine.paused });
    });

    socket.on('restart_level', () => {
      const found = roomManager.getRoomBySocket(socket.id);
      if (!found) return;
      const { room } = found;
      room.engine.loadLevel(room.worldId, room.levelNum);
      room.status = 'playing';
      io.to(room.code).emit('game_started', {
        room: roomManager.serializeRoomMeta(room),
        snapshot: room.engine.getSnapshot()
      });
    });

    socket.on('next_level', (payload = {}) => {
      const found = roomManager.getRoomBySocket(socket.id);
      if (!found) return;
      const { room } = found;
      room.worldId = payload.worldId || room.worldId;
      room.levelNum = Number(payload.levelNum) || room.levelNum + 1;
      room.engine.loadLevel(room.worldId, room.levelNum);
      room.status = 'playing';
      io.to(room.code).emit('game_started', {
        room: roomManager.serializeRoomMeta(room),
        snapshot: room.engine.getSnapshot()
      });
    });

    socket.on('disconnect', () => {
      const res = roomManager.handleDisconnect(socket.id);
      if (!res) return;
      const { room, role } = res;
      io.to(room.code).emit('room_update', roomManager.serializeRoomMeta(room));
      if (room.status === 'paused_disconnect') {
        io.to(room.code).emit('partner_disconnected', { role });
      }
    });
  });

  setInterval(() => roomManager.cleanupExpiredRooms(), 30000);
}
