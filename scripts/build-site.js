// Gathers what the browser needs into _site/, ready to publish.
// Nothing is compiled: these are plain copies.
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const FILES = [
  'index.html',
  'style.css',
  'LICENSE',
  'src',
  'node_modules/three/LICENSE',
  'node_modules/three/build/three.module.js',
  'node_modules/three/build/three.core.js',
  'node_modules/@dimforge/rapier3d-compat/LICENSE',
  'node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs',
];

rmSync('_site', { recursive: true, force: true });
mkdirSync('_site');
for (const file of FILES) cpSync(file, `_site/${file}`, { recursive: true });
