import { CONFIG, DEG, MPH, RPM } from './config.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function gaussian(rng) {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

// dt: seconds late (negative is early). dy: how far the bat is under the ball.
// dx: distance from the sweet spot. Returns null for a miss.
export function resolveContact({ dt, dy, dx }) {
  const c = CONFIG.contact;
  if (Math.abs(dt) > c.window || Math.abs(dy) >= c.reachY || Math.abs(dx) > c.reachX) return null;

  const normal = Math.asin(dy / c.reachY);
  const timing = 1 - c.timingPenalty * (dt / c.window) ** 2;
  const barrel = 1 - c.barrelPenalty * (dx / c.reachX) ** 2;
  return {
    exitVelocityMph: c.maxExitMph * Math.sqrt(Math.cos(normal)) * timing * barrel,
    launchAngleDeg: c.baseLaunchDeg + (c.launchPerNormal * normal) / DEG,
    sprayDeg: (dt / c.window) * c.maxSprayDeg,
    spinRpm: clamp(c.spin.base + c.spin.perMetre * dy, c.spin.min, c.spin.max),
  };
}

export function launchState(hit, pos) {
  const speed = hit.exitVelocityMph * MPH;
  const up = hit.launchAngleDeg * DEG;
  const side = hit.sprayDeg * DEG;
  const spin = hit.spinRpm * RPM;
  return {
    pos: { ...pos },
    vel: {
      x: speed * Math.cos(up) * Math.sin(side),
      y: speed * Math.sin(up),
      z: -speed * Math.cos(up) * Math.cos(side),
    },
    // Backspin axis: horizontal, square to the direction of flight.
    spin: { x: spin * Math.cos(side), y: 0, z: spin * Math.sin(side) },
  };
}

export function timingOffsets(dt, rng) {
  const a = CONFIG.autoAim;
  return {
    dy: a.dy + gaussian(rng) * (a.dySd + a.dySdPerSecond * Math.abs(dt)),
    dx: gaussian(rng) * a.dxSd,
  };
}

export function aimOffsets(cursor, ballPos) {
  return {
    dy: (ballPos.y - cursor.y) * CONFIG.aimForgiveness,
    dx: (ballPos.x - cursor.x) * CONFIG.aimForgiveness,
  };
}
