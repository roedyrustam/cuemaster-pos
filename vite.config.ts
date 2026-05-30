import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss()
  ],
  // Tauri expect static files to be served on this port in dev mode
  server: {
    port: 1420,
    strictPort: true,
    host: true,
  },
  // Tauri options
  clearScreen: false,
});
