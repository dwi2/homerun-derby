import { batAxes, batLean } from './bat.js';
import { CONFIG, DEG, MPH, RPM } from '../config.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function gaussian(rng) {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

// dt: seconds late (negative is early). dy: how far the bat is under the ball.
// dx: distance from the sweet spot, positive toward the end of the bat. bats: 'right' or 'left'. Returns null for a miss.
export function resolveContact({ dt, dy, dx, bats = 'right' }, level = CONFIG.difficulty.hard) {
  const c = CONFIG.contact;
  const mistimed = dt / level.window; // -1 to 1 inside the window
  const reach = dx > 0 ? c.reachEnd : c.reachHands;
  if (Math.abs(mistimed) > 1 || Math.abs(dy) >= c.reachY || Math.abs(dx) > reach) return null;

  const normal = Math.asin(dy / c.reachY);
  const timing = 1 - c.timingPenalty * mistimed ** 2;
  const pull = bats === 'left' ? -1 : 1; // early swings go left for a righty
  const barrel = 1 - c.barrelPenalty * (dx / reach) ** 2;
  return {
    exitVelocityMph: c.maxExitMph * Math.sqrt(Math.cos(normal)) * timing * barrel,
    launchAngleDeg: c.baseLaunchDeg + (c.launchPerNormal * normal) / DEG,
    sprayDeg: pull * mistimed * c.maxSprayDeg,
    spinRpm: clamp(c.spin.base + c.spin.perMetre * dy, c.spin.min, c.spin.max),
  };
}

// Good enough that it might go out. Says nothing about whether it will.
export function isCrushed({ exitVelocityMph, launchAngleDeg, sprayDeg }) {
  const { minExitMph, launchDeg, maxSprayDeg } = CONFIG.crushed;
  return (
    exitVelocityMph >= minExitMph &&
    launchAngleDeg >= launchDeg[0] &&
    launchAngleDeg <= launchDeg[1] &&
    Math.abs(sprayDeg) <= maxSprayDeg
  );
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

export function timingOffsets(dt, rng, level = CONFIG.difficulty.hard) {
  const a = CONFIG.autoAim;
  const mistimed = Math.abs(dt) / level.window;
  return {
    dy: a.dy + gaussian(rng) * level.scatter * (a.dySd + a.dySdMistimed * mistimed),
    dx: gaussian(rng) * level.scatter * a.dxSd,
  };
}

// cursor: where the player put the sweet spot.
export function aimOffsets(cursor, ballPos, bats = 'right') {
  const { along, up } = batAxes(batLean(cursor, bats), bats);
  const x = (ballPos.x - cursor.x) * CONFIG.aimForgiveness;
  const y = (ballPos.y - cursor.y) * CONFIG.aimForgiveness;
  return { dy: x * up.x + y * up.y, dx: x * along.x + y * along.y };
}
