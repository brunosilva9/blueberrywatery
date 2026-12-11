import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// El sitio vive en https://brunosilva9.github.io/blueberrywatery/
export default defineConfig({
  base: '/blueberrywatery/',
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
