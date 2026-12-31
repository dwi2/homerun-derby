import { createHud } from './hud.js';
import { PARKS } from './parks.js';
import { createStorage } from './storage.js';
import { TEXT, languageFor, translatePage } from './text.js';
import { unitsFor } from './units.js';

// Kept small so that it arrives quickly. The game itself follows.
const storage = createStorage(() => window.localStorage);
const units = unitsFor(navigator.language);
const language = languageFor(navigator.language);
const text = TEXT[language];
translatePage(document, language);
const hud = createHud(document, storage.getBest, units, PARKS, text, language);

try {
  const { startGame } = await import('./app.js');
  startGame({ hud, storage, units, text });
} catch (error) {
  console.error(error);
  hud.showError(text.graphicsFailed);
}
