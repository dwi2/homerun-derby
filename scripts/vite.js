// Running Vite on one folder of the repo.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build, createServer } from 'vite';

const path = (relative) => fileURLToPath(new URL(`../${relative}`, import.meta.url));
const configFile = path('vite.config.js');

export const SITE = path('_site');
export const GAMES = readdirSync(path('games'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory()).map(({ name }) => name);

export async function startGame(name) {
  const server = await createServer({ configFile, root: path(`games/${name}`) });
  await server.listen();
  server.printUrls();
  server.bindCLIShortcuts({ print: true });
}

// Into its own folder of _site/, leaving the rest of it alone.
export async function buildGame(name) {
  const outDir = `${SITE}/${name}`;
  await build({ configFile, root: path(`games/${name}`), build: { outDir, emptyOutDir: true } });
  // The published game contains these libraries, so their licences go with it.
  mkdirSync(`${outDir}/licences`, { recursive: true });
  copyFileSync(path('LICENSE'), `${outDir}/LICENSE`);
  copyFileSync(path('node_modules/three/LICENSE'), `${outDir}/licences/three.txt`);
  copyFileSync(path('node_modules/@dimforge/rapier3d/LICENSE'), `${outDir}/licences/rapier.txt`);
}

// The page at the top of the site. Empties _site/, so build it before the games.
export async function buildList() {
  await build({ configFile, root: path('site'), build: { outDir: SITE, emptyOutDir: true } });
}
