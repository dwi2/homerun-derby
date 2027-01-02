import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DERBY, ES_CON, PARKS } from '@baseball/shared/parks/parks.js';
import { applyResult, createRound } from '../src/rules/game.js';
import { earnedByBests, earns, mustBeEarned } from '../src/rules/unlock.js';

const needed = {
  timing: { normal: 6, hard: 4, professional: 2 },
  aim: { normal: 3, hard: 2, professional: 1 },
};

for (const [mode, levels] of Object.entries(needed)) for (const [difficulty, homers] of Object.entries(levels)) {
  test(`${homers} homers in ${difficulty}/${mode} earn ES CON Field, and one fewer doesn't`, () => {
    assert.equal(earns(ES_CON, { mode, difficulty, homers }), true);
    assert.equal(earns(ES_CON, { mode, difficulty, homers: homers + 1 }), true);
    assert.equal(earns(ES_CON, { mode, difficulty, homers: homers - 1 }), false);
  });
}

test('Easy never earns it', () => {
  for (const mode of ['timing', 'aim']) assert.equal(earns(ES_CON, { mode, difficulty: 'easy', homers: 99 }), false);
});

test('practice never earns it', () => {
  let round = createRound('aim', 'professional', 'derby', true);
  for (let i = 0; i < 9; i++) round = applyResult(round, { kind: 'homer', distanceFt: 400 });
  assert.equal(earns(ES_CON, round), false);
});

test('only ES CON Field has to be earned', () => {
  assert.deepEqual(PARKS.filter(mustBeEarned), [ES_CON]);
  assert.equal(earns(DERBY, { mode: 'aim', difficulty: 'professional', homers: 9 }), false);
});

test('a saved best at any stadium can earn it, but not several added together', () => {
  const bests = (saved) => (mode, difficulty, park) => ({ homers: saved[`${park}-${mode}-${difficulty}`] ?? 0, longestFt: 400 });
  assert.equal(earnedByBests(ES_CON, PARKS, bests({ 'taichung-timing-hard': 4 })), true);
  assert.equal(earnedByBests(ES_CON, PARKS, bests({ 'taichung-timing-hard': 3, 'derby-timing-hard': 3, 'derby-aim-easy': 9 })), false);
});
