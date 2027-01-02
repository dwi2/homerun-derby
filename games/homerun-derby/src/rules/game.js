import { OUTS_PER_ROUND } from '../config.js';

// In practice, homers and outs aren't counted, so the round never ends by itself.
export function createRound(mode, difficulty, park, practice = false) {
  return {
    mode, difficulty, park, practice,
    outs: 0, homers: 0, longestFt: 0, totalFt: 0,
    swings: 0, contacts: 0, exitMphTotal: 0,
    over: false, last: null,
  };
}

// Returns a new round. Anything but a homer, a taken pitch or a check swing is an out.
export function applyResult(round, result) {
  if (round.over) return round;
  const next = { ...round, last: result };
  if (result.kind === 'take' || result.kind === 'check') return next;
  next.swings += 1;
  if (result.hit) {
    next.contacts += 1;
    next.exitMphTotal += result.hit.exitVelocityMph;
  }
  // Best scores compare the longest homer, so only practice counts other fair balls.
  if (result.kind === 'homer' || (round.practice && result.kind === 'inPlay')) {
    next.longestFt = Math.max(next.longestFt, result.distanceFt);
  }
  if (result.kind === 'homer') {
    if (!round.practice) next.homers += 1;
    next.totalFt += result.distanceFt;
  } else if (!round.practice) {
    next.outs += 1;
    next.over = next.outs >= OUTS_PER_ROUND;
  }
  return next;
}

// contactRate is from 0 to 1, fouls included. Null means nothing to measure yet.
export function battingStats({ swings, contacts, exitMphTotal }) {
  return {
    swings,
    contactRate: swings ? contacts / swings : null,
    averageExitMph: contacts ? exitMphTotal / contacts : null,
  };
}
