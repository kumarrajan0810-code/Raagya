import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { musicProxyPlugin } from './server/musicProxyPlugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), musicProxyPlugin()],
  server: {
    port: 5173,
    host: true,
  },
});
