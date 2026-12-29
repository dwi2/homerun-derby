import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../src/clock.js';

test('one second of 60 Hz frames is 240 steps', () => {
  const clock = createClock();
  clock.advance(1000);
  let steps = 0;
  for (let i = 1; i <= 60; i++) steps += clock.advance(1000 + (i * 1000) / 60);
  assert.ok(Math.abs(steps - 240) <= 1, `${steps}`);
});

test('a long hitch is capped at 0.1 s', () => {
  const clock = createClock();
  clock.advance(0);
  assert.ok(clock.advance(5000) <= 24);
});

test('pausing stops time and resuming does not catch up', () => {
  const clock = createClock();
  clock.advance(0);
  clock.pause();
  assert.equal(clock.paused, true);
  assert.equal(clock.advance(50), 0);
  clock.resume(60000);
  assert.equal(clock.paused, false);
  assert.ok(clock.advance(60010) <= 3);
});

test('click times fall between frames', () => {
  const clock = createClock();
  clock.advance(0);
  clock.advance(16);
  assert.ok(Math.abs(clock.simTimeAt(24) - clock.simTimeAt(16) - 0.008) < 1e-9);
  assert.ok(Math.abs(clock.simTimeAt(16) - 0.016) < 1e-9);
});
