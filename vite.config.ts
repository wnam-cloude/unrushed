import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5173 },
  build: {
    target: 'es2020',
    // Keep the mediapipe vision lib in its own chunk so the main bundle stays lean.
    rollupOptions: {
      output: {
        manualChunks: {
          mediapipe: ['@mediapipe/tasks-vision'],
        },
      },
    },
  },
});
