import { CONFIG, DEG } from '../config.js';

// Outline of the bat: [radius, distance from the knob], in metres.
export const BAT_PROFILE = [
  [0, 0], [0.026, 0], [0.026, 0.015], [0.013, 0.03], [0.013, 0.26],
  [0.03, 0.54], [0.034, 0.65], [0.034, 0.83], [0.025, 0.855], [0, CONFIG.bat.length],
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const sideOf = (bats) => (bats === 'left' ? -1 : 1); // which way the barrel points

// The nearest place to a point over the plate that the batter can put the sweet spot.
export function withinReach({ x, y }) {
  const { halfWidth, bottom, top } = CONFIG.zone;
  const { sideways, upDown } = CONFIG.aimMargin;
  return {
    x: clamp(x, -halfWidth - sideways, halfWidth + sideways),
    y: clamp(y, bottom - upDown, top + upDown),
  };
}

// How far the barrel drops below the hands, in radians, to reach a point over
// the plate. Level at the top of the zone, steepest low and away.
export function batLean({ x, y }, bats) {
  const { halfWidth, bottom, top } = CONFIG.zone;
  const { lowInsideDeg, lowAwayDeg } = CONFIG.bat;
  const low = Math.min(1.2, Math.max(0, (top - y) / (top - bottom)));
  const away = Math.min(1, Math.max(0, (x * sideOf(bats) + halfWidth) / (2 * halfWidth)));
  return low * (lowInsideDeg + (lowAwayDeg - lowInsideDeg) * away) * DEG;
}

// Directions along the bat (toward its end) and square to it (upward).
export function batAxes(lean, bats) {
  const side = sideOf(bats);
  return {
    along: { x: side * Math.cos(lean), y: -Math.sin(lean) },
    up: { x: side * Math.sin(lean), y: Math.cos(lean) },
  };
}
