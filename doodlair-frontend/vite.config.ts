import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: {
    alias: {
      '@shared': path.resolve(import.meta.dirname, 'src/shared'),
      '@domain': path.resolve(import.meta.dirname, 'src/domain'),
      '@application': path.resolve(import.meta.dirname, 'src/application'),
      '@rendering': path.resolve(import.meta.dirname, 'src/rendering'),
      '@vision': path.resolve(import.meta.dirname, 'src/vision'),
      '@ui': path.resolve(import.meta.dirname, 'src/ui'),
      '@features': path.resolve(import.meta.dirname, 'src/features'),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
});
