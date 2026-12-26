export default {
  build: {target: 'es2022'}, // main.js uses top-level await
  server: {proxy: {'/ws': {target: 'ws://localhost:8080', ws: true}}}
};
