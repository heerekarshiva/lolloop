# Deploying online rooms
1. Render: New > Blueprint (uses render.yaml), or Web Service with start command `node server/index.js`.
2. Open https://YOUR-SERVER.onrender.com/api/health -> {"ok":true}
3. Vercel > Settings > Environment Variables: VITE_SOCKET_URL=https://YOUR-SERVER.onrender.com then Redeploy.
4. Create a room on one device, open the /room/CODE link on another.
Without VITE_SOCKET_URL the game falls back to PeerJS peer-to-peer rooms.
