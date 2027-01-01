import { DEG, FT } from '../config.js';

// Everything about the fence depends on the park (see parks.js).

const FOUL_LINE_DEG = 45;

// Angle from centre field: negative is left, positive is right.
export function sprayDeg(pos) {
  return Math.atan2(pos.x, -pos.z) / DEG;
}

export function isFair(pos) {
  return Math.abs(sprayDeg(pos)) <= FOUL_LINE_DEG;
}

export function fenceDistance(park, deg) {
  const { centreFt, lineFt, gaps, corners } = park.fence;
  if (corners) return straightFence(corners, deg);
  if (gaps) {
    // Level across centre, then a curve through the gap to the line.
    const across = (d) => Math.min(1, Math.max(0, (Math.abs(d) - gaps.fromDeg) / (FOUL_LINE_DEG - gaps.fromDeg)));
    const [t, g] = [across(deg), across(FOUL_LINE_DEG / 2)];
    const [toGap, toLine] = [gaps.ft - centreFt, lineFt - centreFt];
    const slope = (toGap - toLine * g * g) / (g - g * g);
    return (centreFt + slope * t + (toLine - slope) * t * t) * FT;
  }
  const t = Math.min(1, Math.abs(deg) / FOUL_LINE_DEG);
  return (centreFt - (centreFt - lineFt) * t * t) * FT;
}

// Where a line from home plate meets the straight wall between two corners.
function straightFence(corners, deg) {
  const at = Math.min(FOUL_LINE_DEG, Math.max(-FOUL_LINE_DEG, deg));
  const next = Math.max(1, corners.findIndex(([d]) => d >= at));
  const [[fromDeg, from], [toDeg, to]] = [corners[next - 1], corners[next]];
  const sin = (d) => Math.sin(d * DEG);
  return (from * to * sin(toDeg - fromDeg)) / (from * sin(at - fromDeg) + to * sin(toDeg - at));
}

export function polePosition(park, side) {
  const d = fenceDistance(park, side * FOUL_LINE_DEG);
  return { x: side * d * Math.sin(FOUL_LINE_DEG * DEG), z: -d * Math.cos(FOUL_LINE_DEG * DEG) };
}

// How far past the fence a point is; negative means still in the park.
function pastFence(park, pos) {
  return Math.hypot(pos.x, pos.z) - fenceDistance(park, sprayDeg(pos));
}

function lerp(a, b, f) {
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
}

function hitsPole(park, prev, cur, side) {
  const { height, poleHeight, poleHitRadius } = park.fence;
  const pole = polePosition(park, side);
  const dx = cur.x - prev.x;
  const dz = cur.z - prev.z;
  const lengthSq = dx * dx + dz * dz;
  const along = lengthSq ? ((pole.x - prev.x) * dx + (pole.z - prev.z) * dz) / lengthSq : 0;
  const closest = lerp(prev, cur, Math.min(1, Math.max(0, along)));
  return (
    closest.y > height &&
    closest.y <= poleHeight &&
    Math.hypot(closest.x - pole.x, closest.z - pole.z) <= poleHitRadius
  );
}

// What an airborne ball did at the fence during one step, if anything.
export function fenceEvent(park, prev, cur) {
  if (hitsPole(park, prev, cur, -1) || hitsPole(park, prev, cur, 1)) return 'pole';

  const before = pastFence(park, prev);
  const after = pastFence(park, cur);
  if (before >= 0 || after < 0) return null;

  const crossing = lerp(prev, cur, before / (before - after));
  if (!isFair(crossing)) return null;
  return crossing.y > park.fence.height ? 'homer' : 'wall';
}
