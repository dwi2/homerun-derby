import { CONFIG, DEG } from './config.js';
import { fenceDistance } from './field.js';

// The shape of the park, shared by the physics and the graphics.

const S = Math.SQRT1_2;

// Distance outside the nearer foul line. Negative means fair territory.
export function foulOffset({ x, z }) {
  return (Math.abs(x) + z) * S;
}

// A point `along` the foul line from home and `offset` metres outside it.
function besideLine(side, along, offset) {
  return { x: side * (along + offset) * S, z: (offset - along) * S };
}

// Corners of the wall, going round from behind home plate, up the left side,
// across the outfield and back down the right side.
// out: the direction away from the field, sized so offset walls stay parallel.
export function wallOutline() {
  const { width, backstop } = CONFIG.foulGround;
  const pole = fenceDistance(45);
  const side = (sign) => [
    [pole - 9, width * 0.4], [pole - 24, width * 0.7], [pole - 44, width * 0.93], [38, width], [23, width], [6, width],
  ].map(([along, offset]) => besideLine(sign, along, offset));
  const corner = (sign) => [43, 21].map((deg) => ({
    x: sign * backstop * Math.sin(deg * DEG),
    z: backstop * Math.cos(deg * DEG),
  }));

  const right = [...side(1), ...corner(1)];
  const left = [...side(-1), ...corner(-1)].reverse();
  const fair = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const deg = -45 + (90 * i) / steps;
    const d = fenceDistance(deg);
    fair.push({ x: d * Math.sin(deg * DEG), z: -d * Math.cos(deg * DEG) });
  }

  const points = [
    { x: 0, z: backstop, foul: true },
    ...left.map((p) => ({ ...p, foul: true })),
    ...fair.map((p) => ({ ...p, foul: false })),
    ...right.map((p) => ({ ...p, foul: true })),
  ];
  return points.map((p, i) => {
    const before = outward(points.at(i - 1), p);
    const after = outward(p, points[(i + 1) % points.length]);
    const x = before.x + after.x;
    const z = before.z + after.z;
    const scale = 2 / Math.max(1.2, x * x + z * z);
    return { ...p, out: { x: x * scale, z: z * scale } };
  });
}

function outward(a, b) {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: (b.z - a.z) / length, z: -(b.x - a.x) / length };
}

// The wall as straight pieces. yaw turns local -z to face outward.
export function wallSegments() {
  const outline = wallOutline();
  return outline.map((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const foul = a.foul || b.foul;
    const x = (a.x + b.x) / 2;
    return {
      a,
      b,
      foul,
      battersEye: !foul && Math.abs(x) < CONFIG.battersEye.halfWidth,
      x,
      z: (a.z + b.z) / 2,
      length: Math.hypot(b.x - a.x, b.z - a.z),
      yaw: -Math.atan2(b.z - a.z, b.x - a.x),
      out: outward(a, b),
      height: foul ? CONFIG.foulGround.wallHeight : CONFIG.fence.height,
    };
  });
}

// Where the seats start behind a corner of the wall. They sit lower and closer in foul ground.
export const standsAt = (corner) => (corner.foul ? CONFIG.stands.foul : CONFIG.stands.fair);

// A point in the stands: f runs from 0 (front row) to 1 (back row).
export function standsPoint(corner, f, extraOut = 0, extraUp = 0) {
  const { gap, startHeight } = standsAt(corner);
  const { depth, rise } = CONFIG.stands;
  const out = gap + depth * f + extraOut;
  return { x: corner.x + corner.out.x * out, y: startHeight + rise * f + extraUp, z: corner.z + corner.out.z * out };
}

// yaw turns local +z to face the field.
export function dugouts() {
  const { width } = CONFIG.foulGround;
  const { along, length, depth, height } = CONFIG.dugout;
  return [-1, 1].map((side) => ({
    side,
    ...besideLine(side, along, width - depth / 2),
    yaw: -side * 135 * DEG,
    length,
    depth,
    height,
  }));
}
