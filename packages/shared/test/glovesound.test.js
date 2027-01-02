import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batCrack } from '../src/sound/batsound.js';
import { HEARD, catchStrength, glovePop } from '../src/sound/glovesound.js';
import { seeded } from './helpers.js';

const RATE = 48000;
const loudest = (data) => data.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
const level = (data, from, to) => {
  const part = data.subarray(Math.round(from * RATE), Math.round(to * RATE));
  return Math.sqrt(part.reduce((sum, s) => sum + s * s, 0) / part.length);
};
// How much of a sound is high-pitched: the change between samples, next to the samples.
const brightness = (data) => {
  let change = 0;
  let total = 0;
  for (let i = 1; i < data.length; i++) {
    change += (data[i] - data[i - 1]) ** 2;
    total += data[i] ** 2;
  }
  return change / total;
};

test('a catch is a short pop that never clips', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const pop = glovePop(RATE, 1, seeded(seed));
    assert.ok(loudest(pop) > 0.6 && loudest(pop) <= 1);
    assert.ok(Math.abs(pop[0]) < 0.01, 'no click at the start');
    assert.ok(level(pop, 0.15, 0.18) < level(pop, 0, 0.01) / 20, 'over quickly');
  }
});

test('leather is duller than a bat', () => {
  for (let seed = 1; seed <= 10; seed++) {
    assert.ok(brightness(glovePop(RATE, 1, seeded(seed))) < brightness(batCrack(RATE, 1, seeded(seed))) / 2);
  }
});

test('the hardest pitch is caught more quietly than the bat cracks', () => {
  const pop = level(glovePop(RATE, 1, seeded(1)), 0, 0.05) * HEARD.catcher.volume;
  assert.ok(pop < level(batCrack(RATE, 1, seeded(1)), 0, 0.05));
});

test('faster pitches pop louder', () => {
  assert.ok(catchStrength(95) > catchStrength(75) && catchStrength(75) > catchStrength(60));
  assert.ok(loudest(glovePop(RATE, catchStrength(95), seeded(1))) > loudest(glovePop(RATE, catchStrength(60), seeded(1))));
});

test('a catch on the mound is much quieter and duller than one behind the plate', () => {
  assert.ok(HEARD.pitcher.volume < HEARD.catcher.volume / 3);
  assert.ok(HEARD.pitcher.cutoff < HEARD.catcher.cutoff / 3);
});
