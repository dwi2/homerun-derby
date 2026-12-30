import { createHud } from './hud.js';
import { PARKS } from './parks.js';
import { createStorage } from './storage.js';
import { unitsFor } from './units.js';

// Kept small so that it arrives quickly. The game itself follows.
const storage = createStorage(() => window.localStorage);
const units = unitsFor(navigator.language);
const hud = createHud(document, storage.getBest, units, PARKS);

try {
  const { startGame } = await import('./app.js');
  startGame({ hud, storage, units });
} catch (error) {
  console.error(error);
  hud.showError('3D graphics failed to load. Check your connection, and that WebGL is turned on in your browser, then reload.');
}
