import { CONFIG } from './config.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Where the sweet spot is over the plate when a finger moves the bat. It moves
// by as much as the finger does, so the finger can stay clear of the zone.
export function createDragBat() {
  const { halfWidth, bottom, top } = CONFIG.zone;
  const { sensitivity, margin } = CONFIG.touch;
  const middle = { x: 0, y: (bottom + top) / 2 };
  let pos = middle;

  return {
    get pos() { return pos; },
    reset() {
      pos = middle;
    },
    move(dxPixels, dyPixels, metresPerPixel) {
      const scale = metresPerPixel * sensitivity;
      pos = {
        x: clamp(pos.x + dxPixels * scale, -halfWidth - margin, halfWidth + margin),
        y: clamp(pos.y - dyPixels * scale, bottom - margin, top + margin),
      };
    },
  };
}
