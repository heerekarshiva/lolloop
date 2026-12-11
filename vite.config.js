import { defineConfig } from 'vite';

// Plugin so `vite dev` and `vite preview` serve index.html for /room/ABC123 URLs
function spaRoomFallback() {
  const rewriteRoom = (req, _res, next) => {
    if (req.url && req.url.startsWith('/room/')) {
      req.url = '/index.html';
    }
    next();
  };
  return {
    name: 'spa-room-fallback',
    configureServer(server) {
      server.middlewares.use(rewriteRoom);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteRoom);
    }
  };
}

export default defineConfig({
  base: '/',
  plugins: [spaRoomFallback()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 1800
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://127.0.0.1:3001',
        ws: true
      },
      '/api': {
        target: 'http://127.0.0.1:3001'
      }
    }
  }
});
