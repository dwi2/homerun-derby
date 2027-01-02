import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createClock } from '../src/rules/clock.js';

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

test('a hold stops the game for its length, then play carries on', () => {
  const clock = createClock();
  clock.advance(0);
  clock.advance(20);
  const before = clock.alpha;
  clock.hold(0.08);
  assert.equal(clock.advance(60), 0);
  assert.equal(clock.advance(99), 0);
  assert.equal(clock.alpha, before);
  const steps = clock.advance(150); // 50 ms after the hold ended
  assert.ok(Math.abs(steps - 12) <= 1, `${steps}`);
});

test('a hold partway through a frame rewinds to the last step that ran', () => {
  const clock = createClock();
  clock.advance(0);
  const due = clock.advance(50);
  clock.hold(0.08, due - 2); // stopped after two steps
  assert.equal(clock.advance(100), 0);
  assert.ok(Math.abs(clock.simTimeAt(100) - 2 * CONFIG.step) < CONFIG.step);
  assert.ok(Math.abs(clock.advance(150) - 5) <= 1); // 20 ms after the hold
});

test('pausing during a hold keeps the rest of it', () => {
  const clock = createClock();
  clock.advance(0);
  clock.hold(0.08);
  clock.advance(40);
  clock.pause();
  assert.equal(clock.advance(5000), 0);
  clock.resume(60000);
  assert.equal(clock.advance(60039), 0);
  assert.ok(clock.advance(60060) > 0);
});

test('an input during a long stall is not dated far back', () => {
  const clock = createClock();
  clock.advance(0);
  clock.advance(100);
  clock.advance(700); // a 600 ms frame moves the game on by only 100 ms
  assert.ok(Math.abs(clock.simTimeAt(150) - 0.1) < 1e-9);
  assert.ok(Math.abs(clock.simTimeAt(680) - 0.18) < 1e-9, 'ordinary delays are still exact');
});
