import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rocketLaunch } from '../src/sound/rocketsound.js';
import { seeded } from './helpers.js';

const RATE = 24000;
const rocket = rocketLaunch(RATE, seeded(1));

const part = (from, to) => rocket.subarray(Math.round(from * RATE), Math.round(to * RATE));
const level = (from, to) => {
  const data = part(from, to);
  return Math.sqrt(data.reduce((sum, s) => sum + s * s, 0) / data.length);
};
// How high-pitched a stretch is: the size of sample-to-sample changes against the overall level.
const brightness = (from, to) => {
  const data = part(from, to);
  let change = 0;
  for (let i = 1; i < data.length; i++) change += (data[i] - data[i - 1]) ** 2;
  return Math.sqrt(change / data.length) / level(from, to);
};

test('the rocket never clips, and starts and ends in silence', () => {
  const peak = rocket.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
  assert.ok(peak > 0.6 && peak <= 1, `peak ${peak}`);
  assert.ok(Math.abs(rocket[0]) < 0.01);
  assert.ok(level(3.45, 3.5) < 0.01, `${level(3.45, 3.5)}`);
});

test('it leaves room for the crack of the bat, then lights at once', () => {
  assert.ok(level(0, 0.02) < level(0.15, 0.4) / 5);
  assert.ok(level(0.08, 0.15) > level(0.15, 0.4) / 2);
});

test('the rocket fades as it climbs away', () => {
  const levels = [level(0.2, 0.7), level(1, 1.5), level(2, 2.5), level(3, 3.4)];
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] < levels[i - 1], `${levels}`);
  assert.ok(levels[1] > levels[0] / 4, 'a roar, not a bang');
});

test('it gets duller with distance', () => {
  assert.ok(brightness(2, 3) < 0.7 * brightness(0.1, 0.5), `${brightness(2, 3)} vs ${brightness(0.1, 0.5)}`);
});
