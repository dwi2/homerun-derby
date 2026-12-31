import { withinReach } from '../rules/bat.js';
import { CONFIG } from '../config.js';

// Where the sweet spot is over the plate when a finger moves the bat. It moves
// by as much as the finger does, so the finger can stay clear of the zone.
export function createDragBat() {
  const { bottom, top } = CONFIG.zone;
  const { sensitivity } = CONFIG.touch;
  const middle = { x: 0, y: (bottom + top) / 2 };
  let pos = middle;

  return {
    get pos() { return pos; },
    reset() {
      pos = middle;
    },
    move(dxPixels, dyPixels, metresPerPixel) {
      const scale = metresPerPixel * sensitivity;
      pos = withinReach({ x: pos.x + dxPixels * scale, y: pos.y - dyPixels * scale });
    },
  };
}
