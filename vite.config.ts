import { defineConfig } from 'vite';

export default defineConfig({
  base: '/loafline/',
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 1500
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true
  }
});
