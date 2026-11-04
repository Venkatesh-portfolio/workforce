import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// API_PROXY_TARGET is used only by the local dev server. Production builds call /api on the same origin
// (served behind the reverse proxy / static host rewrite) — no localhost URLs are bundled.
const apiTarget = process.env.API_PROXY_TARGET || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true, ws: true },
    },
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: { react: ['react', 'react-dom', 'react-router-dom'], i18n: ['i18next', 'react-i18next'] },
      },
    },
  },
});
