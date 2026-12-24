import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'API_');

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      // The browser sees one origin, so no CORS setup and httpOnly cookies just work.
      proxy: {
        '/api': env.API_PROXY_TARGET || 'http://localhost:5001',
      },
    },
  };
});
