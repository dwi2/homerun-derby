import { CONFIG, DEG, FT } from './config.js';

const FOUL_LINE_DEG = 45;

// Angle from centre field: negative is left, positive is right.
export function sprayDeg(pos) {
  return Math.atan2(pos.x, -pos.z) / DEG;
}

export function isFair(pos) {
  return Math.abs(sprayDeg(pos)) <= FOUL_LINE_DEG;
}

export function fenceDistance(deg) {
  const { centreFt, lineFt } = CONFIG.fence;
  const t = Math.min(1, Math.abs(deg) / FOUL_LINE_DEG);
  return (centreFt - (centreFt - lineFt) * t * t) * FT;
}

export function polePosition(side) {
  const d = fenceDistance(FOUL_LINE_DEG);
  return { x: side * d * Math.sin(FOUL_LINE_DEG * DEG), z: -d * Math.cos(FOUL_LINE_DEG * DEG) };
}

// How far past the fence a point is; negative means still in the park.
function pastFence(pos) {
  return Math.hypot(pos.x, pos.z) - fenceDistance(sprayDeg(pos));
}

function lerp(a, b, f) {
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
}

function hitsPole(prev, cur, side) {
  const { height, poleHeight, poleHitRadius } = CONFIG.fence;
  const pole = polePosition(side);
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
export function fenceEvent(prev, cur) {
  if (hitsPole(prev, cur, -1) || hitsPole(prev, cur, 1)) return 'pole';

  const before = pastFence(prev);
  const after = pastFence(cur);
  if (before >= 0 || after < 0) return null;

  const crossing = lerp(prev, cur, before / (before - after));
  if (!isFair(crossing)) return null;
  return crossing.y > CONFIG.fence.height ? 'homer' : 'wall';
}

// The fence as straight pieces. yaw turns local -z to face outward.
export function fenceSegments() {
  const { edgeDeg, segmentDeg } = CONFIG.stands;
  const point = (deg) => {
    const d = fenceDistance(deg);
    return { x: d * Math.sin(deg * DEG), z: -d * Math.cos(deg * DEG) };
  };
  const segments = [];
  for (let deg = -edgeDeg; deg < edgeDeg; deg += segmentDeg) {
    const a = point(deg);
    const b = point(deg + segmentDeg);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    segments.push({
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      length,
      yaw: -Math.atan2(b.z - a.z, b.x - a.x),
      out: { x: (b.z - a.z) / length, z: -(b.x - a.x) / length },
    });
  }
  return segments;
}
