import { CONFIG, RPM } from '../config.js';

// The seam of a baseball as one closed curve on a ball of radius 1. t runs from
// 0 to 2 pi. Turning about z brings four seams past per turn; about x, two.
const A = 0.76;
const B = 1 - A;
const C = 2 * Math.sqrt(A * B);

export function seamPoint(t) {
  return {
    x: A * Math.cos(t) + B * Math.cos(3 * t),
    y: A * Math.sin(t) - B * Math.sin(3 * t),
    z: C * Math.sin(2 * t),
  };
}

// The line through the ball that each pitch turns about. The slider's comes out
// just beside a seam, which whirls about it like a propeller.
export const GRIPS = {
  fastball: { x: 0, y: 0, z: 1 },
  twoSeam: { x: 1, y: 0, z: 0 },
  curve: { x: 0, y: 0, z: 1 },
  slider: { x: 1, y: 0.25, z: 0 },
  changeup: { x: 1, y: 0, z: 0 }, // two seams, so it looks slower than a fastball
};

// How a pitch is seen to spin, in radians per second. A real slider also spins
// like a bullet. That part doesn't bend its path, so only the drawing has it.
export function seenSpin({ type, throws, spin }) {
  const seen = CONFIG.seams.spin[type];
  if (!seen) return spin;
  const side = throws === 'left' ? -1 : 1;
  return { x: seen.x * RPM, y: side * seen.y * RPM, z: side * seen.z * RPM };
}
