import { applyResult, createRound } from './game.js';
import { DERBY } from '@baseball/shared/parks/parks.js';
import { createSession } from '@baseball/shared/rules/session.js';

// A session that keeps the derby's score. Takes what createSession does, and
// practice: whether to leave homers and outs uncounted.
export function createDerby({ park = DERBY, mode, difficulty, practice = false, ...options }) {
  const round = createRound(mode, difficulty, park.id, practice);
  return createSession({ ...options, park, mode, difficulty, round, applyResult });
}
