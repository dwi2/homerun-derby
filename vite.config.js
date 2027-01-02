import { defineConfig } from 'vite';
import wasm from 'vite-plugin-wasm';

// For every game and the games list. scripts/ adds which folder to serve or build.
export default defineConfig({
  base: './', // the site lives in a folder on GitHub Pages, and each game in one of its own
  plugins: [wasm()],
  server: { host: '127.0.0.1', port: 8000, strictPort: true },
  preview: { host: '127.0.0.1', port: 8000, strictPort: true },
  // Vite can't prepare WebAssembly packages ahead of time.
  optimizeDeps: { exclude: ['@dimforge/rapier3d'] },
  build: { outDir: '_site', chunkSizeWarningLimit: 700 }, // Three.js is most of it
});
