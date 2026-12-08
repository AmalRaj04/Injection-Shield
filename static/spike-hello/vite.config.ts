import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Phase 5.5 Custom UI hello-world (removed at the end of the phase).
export default defineConfig({
  root: __dirname,
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true },
});
