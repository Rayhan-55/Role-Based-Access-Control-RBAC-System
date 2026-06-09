import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During development the frontend runs on :5173 and the API on :4000.
// This proxy forwards any request starting with /api to the backend, so the
// frontend code can just call fetch('/api/...') with no CORS/host juggling.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});
