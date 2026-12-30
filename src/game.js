import { CONFIG } from './config.js';

export function createRound(mode, difficulty, park) {
  return { mode, difficulty, park, outs: 0, homers: 0, longestFt: 0, totalFt: 0, over: false, last: null };
}

// Returns a new round. Anything but a homer or a taken pitch is an out.
export function applyResult(round, result) {
  if (round.over) return round;
  const next = { ...round, last: result };
  if (result.kind === 'homer') {
    next.homers += 1;
    next.totalFt += result.distanceFt;
    next.longestFt = Math.max(next.longestFt, result.distanceFt);
  } else if (result.kind !== 'take') {
    next.outs += 1;
    next.over = next.outs >= CONFIG.outsPerRound;
  }
  return next;
}
