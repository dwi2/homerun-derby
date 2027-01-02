import { CONFIG, MPH, RPM } from '../config.js';
import { stepFlight } from './aero.js';

const between = (min, max, rng) => min + (max - min) * rng();

// Everything in the config describes a right-hander. A left-hander is the mirror image.
const mirror = (throws) => (throws === 'left' ? -1 : 1);

export function releasePoint(throws) {
  const { x, y, z } = CONFIG.release;
  return { x: x * mirror(throws), y, z };
}

const BREAKING = ['curve', 'slider', 'changeup']; // equally likely

// roll: from 0 up to 1. breaking: the share of pitches that break.
function pitchType(roll, breaking) {
  if (roll < breaking) return BREAKING[Math.floor((roll / breaking) * BREAKING.length)];
  const fastball = (roll - breaking) / (1 - breaking);
  return breaking > 0 && fastball < CONFIG.twoSeamShare ? 'twoSeam' : 'fastball';
}

// The slowest and fastest a type of pitch is thrown, in mph.
export function speedRange(mode, type, level) {
  const share = CONFIG.speedShare[type] ?? 1;
  return level.speedMph?.[type] ?? CONFIG.pitches[mode].speedMph.map((mph) => mph * level.pitchSpeed * share);
}

export function choosePitch(mode, rng, level = CONFIG.difficulty.hard, throws = 'right') {
  const { outside } = CONFIG.pitches[mode];
  const { halfWidth, bottom, top } = CONFIG.zone;
  const type = pitchType(rng(), level.breaking[mode]);
  const rpm = CONFIG.pitchSpin[type];
  const side = mirror(throws);
  return {
    type,
    throws,
    speedMph: between(...speedRange(mode, type, level), rng),
    spin: { x: rpm.x * RPM, y: side * rpm.y * RPM, z: side * rpm.z * RPM },
    target: {
      x: between(-halfWidth - outside, halfWidth + outside, rng),
      y: between(bottom - outside, top + outside, rng),
      z: 0,
    },
  };
}

// Finds the release velocity that carries the pitch to its target:
// throw at a point, see how far it misses, move the point, repeat.
export function solveRelease({ speedMph, spin, target, throws }) {
  const pos = releasePoint(throws);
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
