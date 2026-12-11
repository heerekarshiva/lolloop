import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import RoomManager from './rooms/RoomManager.js';
import attachSocketHandlers from './socket/socketHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const PORT = Number(process.env.PORT || 3001);

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const roomManager = new RoomManager();
attachSocketHandlers(io, roomManager);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, activeRooms: roomManager.rooms.size });
});

app.use(express.static(DIST_DIR));

// Shareable invitation URL route e.g. /room/ABC123 -> serves SPA index.html
const sendSpa = (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'), (err) => {
    if (err) {
      res.status(200).send('Emotion Monster Socket.IO Server running. Build dist/ or run Vite dev server.');
    }
  });
};

app.get('/room/:code', sendSpa);
app.use(sendSpa);

server.listen(PORT, () => {
  console.log(`Emotion Monster Express + Socket.IO server listening on http://localhost:${PORT}`);
});
