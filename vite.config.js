import { defineConfig } from 'vite';
import wasm from 'vite-plugin-wasm';

export default defineConfig({
  base: './', // the site lives in a folder on GitHub Pages
  plugins: [wasm()],
  server: { host: '127.0.0.1', port: 8000, strictPort: true },
  preview: { host: '127.0.0.1', port: 8000, strictPort: true },
  // Vite can't prepare WebAssembly packages ahead of time.
  optimizeDeps: { exclude: ['@dimforge/rapier3d'] },
  build: { outDir: '_site', chunkSizeWarningLimit: 700 }, // Three.js is most of it
});
