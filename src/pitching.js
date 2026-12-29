import { CONFIG, MPH, RPM } from './config.js';
import { stepFlight } from './aero.js';

const between = (min, max, rng) => min + (max - min) * rng();

export function choosePitch(mode, rng, level = CONFIG.difficulty.hard) {
  const { speedMph, breaking, outside } = CONFIG.pitches[mode];
  const { halfWidth, bottom, top } = CONFIG.zone;
  // One roll decides both whether the ball breaks and which way.
  const roll = rng() / level.breaking;
  const type = (roll < 1 && breaking[Math.floor(roll * breaking.length)]) || 'fastball';
  const rpm = CONFIG.pitchSpin[type];
  return {
    type,
    speedMph: between(speedMph[0], speedMph[1], rng) * level.pitchSpeed,
    spin: { x: rpm.x * RPM, y: rpm.y * RPM, z: rpm.z * RPM },
    target: {
      x: between(-halfWidth - outside, halfWidth + outside, rng),
      y: between(bottom - outside, top + outside, rng),
      z: 0,
    },
  };
}

// Finds the release velocity that carries the pitch to its target:
// throw at a point, see how far it misses, move the point, repeat.
export function solveRelease({ speedMph, spin, target }) {
  const pos = { ...CONFIG.release };
  const speed = speedMph * MPH;
  const aim = { ...target };
  let release;

  for (let pass = 0; pass < 8; pass++) {
    const dx = aim.x - pos.x;
    const dy = aim.y - pos.y;
    const dz = aim.z - pos.z;
    const scale = speed / Math.hypot(dx, dy, dz);
    const vel = { x: dx * scale, y: dy * scale, z: dz * scale };
    const arrival = flyToPlate({ pos, vel, spin });
    release = { pos, vel, spin, time: arrival.time };

    const missX = arrival.x - target.x;
    const missY = arrival.y - target.y;
    if (Math.hypot(missX, missY) < 0.001) break;
    aim.x -= missX;
    aim.y -= missY;
  }
  return release;
}

function flyToPlate(start) {
  let prev = start;
  let state = start;
  let time = 0;
  while (state.pos.z < 0 && time < 3) {
    prev = state;
    state = stepFlight(state, CONFIG.step);
    time += CONFIG.step;
  }
  const f = -prev.pos.z / (state.pos.z - prev.pos.z);
  return {
    x: prev.pos.x + f * (state.pos.x - prev.pos.x),
    y: prev.pos.y + f * (state.pos.y - prev.pos.y),
    time: time - (1 - f) * CONFIG.step,
  };
}
