import { DEG } from '../config.js';
import { fenceDistance, sprayDeg } from './field.js';

// The shape of a park (see parks.js), shared by the physics and the graphics.

const S = Math.SQRT1_2;

// Distance outside the nearer foul line. Negative means fair territory.
export function foulOffset({ x, z }) {
  return (Math.abs(x) + z) * S;
}

// Distance from home plate, measured down the nearer foul line.
export function foulDistance({ x, z }) {
  return (Math.abs(x) - z) * S;
}

// A point `along` the foul line from home and `offset` metres outside it.
function besideLine(side, along, offset) {
  return { x: side * (along + offset) * S, z: (offset - along) * S };
}

// Corners of the wall, going round from behind home plate, up the left side,
// across the outfield and back down the right side.
// out: the direction away from the field, sized so offset walls stay parallel.
export function wallOutline(park) {
  const { width, backstop } = park.foulGround;
  const side = (sign) => {
    const pole = fenceDistance(park, sign * 45);
    return [
      [pole - 9, width * 0.4], [pole - 24, width * 0.7], [pole - 44, width * 0.93], [38, width], [23, width], [6, width],
    ].map(([along, offset]) => besideLine(sign, along, offset));
  };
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
    const d = fenceDistance(park, deg);
    fair.push({ x: d * Math.sin(deg * DEG), z: -d * Math.cos(deg * DEG) });
  }

  // Seats that stand behind an older wall, where a nearer fence cuts the gaps off.
  const old = park.fence.gaps && wallOutline({ ...park, fence: { ...park.fence, gaps: null } });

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
    return { ...p, out: { x: x * scale, z: z * scale }, ...(old && { oldWall: old[i] }) };
  });
}

function outward(a, b) {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: (b.z - a.z) / length, z: -(b.x - a.x) / length };
}

// The wall as straight pieces. yaw turns local -z to face outward.
export function wallSegments(park) {
  const outline = wallOutline(park);
  return outline.map((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const foul = a.foul || b.foul;
    const x = (a.x + b.x) / 2;
    return {
      a,
      b,
      foul,
      battersEye: !foul && Math.abs(x) < park.battersEye.halfWidth,
      x,
      z: (a.z + b.z) / 2,
      length: Math.hypot(b.x - a.x, b.z - a.z),
      yaw: -Math.atan2(b.z - a.z, b.x - a.x),
      out: outward(a, b),
      height: foul ? park.foulGround.wallHeight : park.fence.height,
    };
  });
}

// Where a bank of seats starts behind a corner of the wall. It can sit lower and closer in foul ground.
export const standsAt = (bank, corner) => (corner.foul ? bank.foul : bank.fair);

// A point in a bank of seats: f runs from 0 (front row) to 1 (back row).
export function standsPoint(bank, corner, f, extraOut = 0, extraUp = 0) {
  const { gap, startHeight, rise = bank.rise } = standsAt(bank, corner);
  const wall = (bank.on !== 'terrace' && corner.oldWall) || corner;
  return behind(wall, gap + bank.depth * f + extraOut, startHeight + rise * f + extraUp);
}

// A point `out` metres behind a corner of the wall.
export function behind(corner, out, y) {
  return { x: corner.x + corner.out.x * out, y, z: corner.z + corner.out.z * out };
}

// The pieces of wall in foul ground up to a distance down the lines.
export function foulSegments(park, upTo) {
  const near = (corner) => corner.foul && foulDistance(corner) <= upTo;
  return wallSegments(park).filter(({ a, b }) => near(a) && near(b));
}

// The pieces of wall that a bank of seats stands behind.
export function bankSegments(park, bank) {
  if (bank.on === 'all') return wallSegments(park);
  if (bank.on === 'foul') return foulSegments(park, bank.upTo);
  if (bank.on === 'terrace') {
    const fits = ({ x, z, oldWall }) => Math.hypot(oldWall.x - x, oldWall.z - z) > bank.fair.gap + bank.depth;
    return wallSegments(park).filter(({ a, b }) => fits(a) && fits(b));
  }
  const [least, most] = bank.fromCentre ?? [0, 90];
  return wallSegments(park).filter((seg) => {
    const deg = Math.abs(sprayDeg(seg));
    return !seg.foul && !seg.battersEye && deg >= least && deg < most;
  });
}

// The level walkway from the last row of outfield seats to the outer wall, all
// the way round the outfield. Triangles as flat [x, y, z, ...].
export function walkwayTriangles(park) {
  const { out, height } = park.outerWall;
  const [outfield] = park.stands;
  return wallSegments(park).filter((seg) => !seg.foul).flatMap(({ a, b }) => {
    const [p, q] = [a, b].map((corner) => ({ ...standsPoint(outfield, corner, 1), y: height }));
    const [s, r] = [a, b].map((corner) => behind(corner, out, height));
    return [p, q, r, p, r, s].flatMap(({ x, y, z }) => [x, y, z]);
  });
}

// The scalloped roof: one arch after another. Returns triangles as flat [x, y, z, ...].
export function canopyTriangles(park) {
  const { from, to, height, arch, tilt } = park.canopy;
  const across = 8;
  const deep = 3;
  const points = [];
  for (const bay of canopyBays(park)) {
    const at = (i, j) => {
      const u = i / across;
      const out = from + ((to - from) * j) / deep;
      // Lifted at the front, so it opens toward the field.
      const y = height + arch * Math.sin(u * Math.PI) + tilt * (1 - j / deep);
      return bay.at(u, out, y);
    };
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < deep; j++) {
        const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        for (const v of [p, q, r, p, r, s]) points.push(v.x, v.y, v.z);
      }
    }
  }
  return points;
}

// at(u, out, y): u runs from 0 to 1 along the bay.
export function canopyBays(park) {
  const { upTo, bay } = park.canopy;
  return foulSegments(park, upTo).flatMap(({ a, b }) => {
    const length = Math.hypot(b.x + b.out.x * 15 - a.x - a.out.x * 15, b.z + b.out.z * 15 - a.z - a.out.z * 15);
    const count = Math.max(1, Math.round(length / bay));
    return Array.from({ length: count }, (_, n) => ({
      at(u, out, y) {
        const f = (n + u) / count;
        const [p, q] = [behind(a, out, y), behind(b, out, y)];
        return { x: p.x + (q.x - p.x) * f, y, z: p.z + (q.z - p.z) * f };
      },
    }));
  });
}

// Upright boxes beyond the field: the batter's eye, the big screen, a row of
// buildings (a list), and a building's own walls (a list), glass front and
// tower, where a park has them. yaw turns local +z to face home.
export function fieldBoxes(park) {
  const { battersEye: eye, screen, plaza, building, tower } = park;
  const boxes = {};
  if (eye.top) {
    const depth = 0.8;
    const z = -(fenceDistance(park, 0) + eye.out + depth / 2);
    boxes.eye = { x: 0, y: eye.top / 2, z, width: eye.width, height: eye.top, depth, yaw: 0 };
  }
  if (screen) boxes.screen = { ...screen, depth: 1, yaw: Math.atan2(-screen.x, -screen.z) };
  if (plaza) {
    const { fronts, height, depth } = plaza;
    const corners = fronts.map(([deg, d]) => ({ x: d * Math.sin(deg * DEG), z: -d * Math.cos(deg * DEG) }));
    boxes.plaza = corners.slice(1).map((b, i) => {
      const a = corners[i];
      const out = outward(a, b);
      return {
        x: (a.x + b.x) / 2 + (out.x * depth) / 2,
        y: height / 2,
        z: (a.z + b.z) / 2 + (out.z * depth) / 2,
        width: Math.hypot(b.x - a.x, b.z - a.z),
        height,
        depth,
        yaw: Math.atan2(-out.x, -out.z),
      };
    });
  }
  if (building) {
    const { left, right, front, back } = building;
    const height = park.roof.top + park.roof.lift;
    const [x, z, width, length] = [(left + right) / 2, (front + back) / 2, right - left, back - front];
    boxes.glass = { x, y: height / 2, z: front - 0.5, width, height, depth: 1, yaw: 0 };
    boxes.walls = [
      { x, y: height / 2, z: back + 0.5, width, height, depth: 1, yaw: Math.PI },
      { x: left - 0.5, y: height / 2, z, width: length, height, depth: 1, yaw: Math.PI / 2 },
      { x: right + 0.5, y: height / 2, z, width: length, height, depth: 1, yaw: -Math.PI / 2 },
    ];
  }
  if (tower) boxes.tower = { ...tower, y: tower.height / 2, yaw: Math.atan2(-tower.x, -tower.z) };
  return boxes;
}

// The ball that a domed hall is the top of. Its centre is below the ground.
export function domeBall({ dome: { x, z, width, height } }) {
  const radius = ((width / 2) ** 2 + height ** 2) / (2 * height);
  return { x, y: height - radius, z, radius };
}

// The underside of a closed roof: a gable, or part of a sphere, `top` above the middle of the building.
export function roofHeight({ roof }, x, z) {
  const { z: middle, radius, rim, top, ridge, leftDeg, rightDeg, split, lift } = roof;
  if (ridge !== undefined) {
    return top - Math.abs(x - ridge) * Math.tan((x < ridge ? leftDeg : rightDeg) * DEG) + (z < split ? lift : 0);
  }
  const rise = top - rim;
  const sphere = (radius ** 2 + rise ** 2) / (2 * rise);
  return top - sphere + Math.sqrt(sphere ** 2 - Math.min(radius, Math.hypot(x, z - middle)) ** 2);
}

// The two slopes of a gabled roof between two distances downfield. Triangles as flat [x, y, z, ...].
export function gableTriangles(park, from, to) {
  const { left, right } = park.building;
  const { ridge } = park.roof;
  const middle = (from + to) / 2;
  const points = [];
  for (const [a, b] of [[left, ridge], [ridge, right]]) {
    const at = (x, z) => [x, roofHeight(park, x, middle), z];
    for (const v of [at(a, to), at(b, to), at(b, from), at(a, to), at(b, from), at(a, from)]) points.push(...v);
  }
  return points;
}

// Part of the roof between two directions from its middle, in radians from home
// plate's side. Triangles as flat [x, y, z, ...].
export function roofTriangles(park, from = 0, to = Math.PI * 2) {
  if (park.building) {
    const { front, back } = park.building;
    return [[front, park.roof.split], [park.roof.split, back]].flatMap((half) => gableTriangles(park, ...half));
  }
  const { z: middle, radius } = park.roof;
  const across = Math.ceil((to - from) / 0.14);
  const rings = 9;
  const at = (i, j) => {
    const angle = from + ((to - from) * i) / across;
    const [x, z] = [((radius * j) / rings) * Math.sin(angle), middle + ((radius * j) / rings) * Math.cos(angle)];
    return { x, y: roofHeight(park, x, z), z };
  };
  const points = [];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < rings; j++) {
      const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      for (const v of j ? [p, q, r, p, r, s] : [p, r, s]) points.push(v.x, v.y, v.z);
    }
  }
  return points;
}

// The upright walls of a roofed park, from corner to corner: in front of the
// seats, and behind them up to the roof.
export function bowlWalls(park) {
  const [bowl] = park.stands;
  const behindSeats = (corner) => standsPoint(bowl, corner, 1, 0.5);
  return {
    front: [(c) => ({ ...standsPoint(bowl, c, 0), y: 0 }), (c) => standsPoint(bowl, c, 0)],
    back: [behindSeats, (c) => {
      const p = behindSeats(c);
      return { ...p, y: roofHeight(park, p.x, p.z) + 2.5 }; // overlaps, so no sky shows between
    }],
  };
}

// yaw turns local +z to face the field.
export function dugouts(park) {
  const { width } = park.foulGround;
  const { along, length, depth, height } = park.dugout;
  return [-1, 1].map((side) => ({
    side,
    ...besideLine(side, along, width - depth / 2),
    yaw: -side * 135 * DEG,
    length,
    depth,
    height,
  }));
}
