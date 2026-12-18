import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The backend allows http://localhost:5173, and /api is proxied to it in development
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
