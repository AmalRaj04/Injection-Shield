import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Custom UI resource (U-2): relative asset paths, everything bundled, no CDN.
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false, chunkSizeWarningLimit: 1200 },
});
