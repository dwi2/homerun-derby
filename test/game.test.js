import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyResult, createRound } from '../src/game.js';

const play = (results) => results.reduce(applyResult, createRound('timing'));
const times = (n, result) => Array.from({ length: n }, () => result);

test('a round ends at exactly ten outs', () => {
  assert.equal(play(times(9, { kind: 'miss' })).over, false);
  const done = play(times(10, { kind: 'miss' }));
  assert.equal(done.outs, 10);
  assert.equal(done.over, true);
});

test('taking a pitch costs nothing', () => {
  const take = { kind: 'take' };
  assert.deepEqual(play([take]), { ...createRound('timing'), last: take });
});

test('fouls and balls in play are outs', () => {
  assert.equal(play([{ kind: 'foul', distanceFt: 200 }, { kind: 'inPlay', distanceFt: 300 }]).outs, 2);
});

test('homers count and add up; other hits do not', () => {
  const round = play([
    { kind: 'homer', distanceFt: 400 },
    { kind: 'homer', distanceFt: 430 },
    { kind: 'inPlay', distanceFt: 390 },
  ]);
  assert.equal(round.homers, 2);
  assert.equal(round.longestFt, 430);
  assert.equal(round.totalFt, 830);
  assert.equal(round.outs, 1);
});

test('nothing counts after the round is over', () => {
  const done = play(times(10, { kind: 'miss' }));
  assert.equal(applyResult(done, { kind: 'homer', distanceFt: 400 }), done);
});
