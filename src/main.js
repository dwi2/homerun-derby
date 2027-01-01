import { createHud } from './ui/hud.js';
import { PARKS } from './parks/parks.js';
import { createStorage } from './ui/storage.js';
import { TEXT, languageFor, translatePage } from './ui/text.js';
import { unitsFor } from './ui/units.js';

// Kept small so that it arrives quickly. The game itself follows.
const storage = createStorage(() => window.localStorage);
const units = unitsFor(navigator.language);
const language = languageFor(navigator.language);
const text = TEXT[language];
translatePage(document, language);
const hud = createHud(document, storage.getBest, units, PARKS.filter((park) => !park.unlock || storage.isUnlocked(park.id)), text, language);

try {
  const { startGame } = await import('./app.js');
  startGame({ hud, storage, units, text });
} catch (error) {
  console.error(error);
  hud.showError(text.graphicsFailed);
}
