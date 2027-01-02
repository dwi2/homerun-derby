import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyResult, battingStats, createRound } from '../src/rules/game.js';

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

const practise = (results) => results.reduce(applyResult, createRound('timing', 'normal', 'derby', true));
const hit = (exitVelocityMph) => ({ exitVelocityMph });

test('practice never runs out of outs', () => {
  const round = practise(times(50, { kind: 'miss' }));
  assert.equal(round.outs, 0);
  assert.equal(round.over, false);
  assert.equal(round.swings, 50);
});

test('practice measures homers without counting them', () => {
  const round = practise([
    { kind: 'homer', distanceFt: 430, hit: hit(105) },
    { kind: 'homer', distanceFt: 400, hit: hit(100) },
  ]);
  assert.equal(round.homers, 0);
  assert.equal(round.longestFt, 430);
  assert.equal(round.totalFt, 830);
});

test('the longest hit in practice can be any fair ball, but not a foul', () => {
  const homer = { kind: 'homer', distanceFt: 350, hit: hit(100) };
  const offTheWall = { kind: 'inPlay', distanceFt: 390, hit: hit(104) };
  const foul = { kind: 'foul', distanceFt: 420, hit: hit(106) };
  const round = practise([homer, offTheWall, foul]);
  assert.equal(round.longestFt, 390);
  assert.equal(round.totalFt, 350);
  assert.equal(play([homer, offTheWall, foul]).longestFt, 350);
});

test('batting stats cover every swing, but not pitches let go', () => {
  const round = practise([
    { kind: 'homer', distanceFt: 400, hit: hit(110) },
    { kind: 'foul', distanceFt: 100, hit: hit(70) },
    { kind: 'miss' },
    { kind: 'miss' },
    { kind: 'take' },
  ]);
  assert.deepEqual(battingStats(round), { swings: 4, contactRate: 0.5, averageExitMph: 90 });
});

test('there is no contact rate before a swing, or average before a hit', () => {
  assert.deepEqual(battingStats(practise([])), { swings: 0, contactRate: null, averageExitMph: null });
  assert.deepEqual(battingStats(practise([{ kind: 'miss' }])), { swings: 1, contactRate: 0, averageExitMph: null });
});

test('a check swing counts for nothing, like a pitch let go', () => {
  const check = { kind: 'check' };
  assert.deepEqual(play([check]), { ...createRound('timing'), last: check });
  assert.equal(battingStats(practise([check])).swings, 0);
});
