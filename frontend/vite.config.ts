import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    allowedHosts: true,
    // Không chuyển yêu cầu kiểm thử tới backend thật, kể cả khi đóng trình duyệt.
    proxy: mode === 'e2e' ? undefined : {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 5173,
    host: true,
  },
}));
