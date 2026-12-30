import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeFov, metresPerPixel } from '../src/camera.js';
import { CONFIG, DEG } from '../src/config.js';
import { createDragBat } from '../src/dragbat.js';
import { createQuality } from '../src/quality.js';

const { pos, fov } = CONFIG.battingView;
const halfWidthAtPlate = (w, h) => pos.z * Math.tan((homeFov(w, h) * DEG) / 2) * (w / h);

test('desktop windows keep the original view', () => {
  for (const [w, h] of [[1280, 720], [1920, 970], [1200, 800], [1024, 768], [2560, 1000]]) assert.equal(homeFov(w, h), fov);
});

test('upright phones see the batter on either side of the plate', () => {
  // The batter's hips are 1 m from the middle of the plate, and the camera leans their way or away.
  for (const [w, h] of [[320, 454], [375, 553], [390, 664], [412, 780], [430, 932]]) {
    assert.ok(halfWidthAtPlate(w, h) - pos.x > 1.15, `${w}x${h}`);
    assert.ok(homeFov(w, h) < 85, `${w}x${h}`);
  }
});

test('phones on their side are zoomed in a little', () => {
  assert.ok(homeFov(844, 340) < fov);
});

test('a drag moves the bat as far as the finger, whatever its starting point', () => {
  const scale = metresPerPixel(390, 664);
  assert.ok(Math.abs(scale * 390 - 2 * halfWidthAtPlate(390, 664)) < 1e-9);
  const bat = createDragBat();
  const start = bat.pos;
  bat.move(10, 20, 0.01);
  assert.ok(Math.abs(bat.pos.x - start.x - 0.1) < 1e-9);
  assert.ok(Math.abs(bat.pos.y - start.y + 0.2) < 1e-9, 'down the screen is down');
});

test('the bat stays around the zone, and comes straight back from the edge', () => {
  const bat = createDragBat();
  bat.move(9999, 9999, 0.01);
  const edge = bat.pos;
  const { halfWidth, bottom } = CONFIG.zone;
  assert.ok(edge.x > halfWidth && edge.x < 1 && edge.y < bottom && edge.y > 0);
  bat.move(-10, 0, 0.01);
  assert.ok(Math.abs(edge.x - bat.pos.x - 0.1) < 1e-9);
});

function runQuality(frame, seconds, steps = 3) {
  const applied = [];
  const quality = createQuality(steps, (level) => applied.push(level));
  for (let t = 0; t < seconds; t += frame) quality.frame(frame);
  return applied;
}

test('slow frames lower the quality one step at a time', () => {
  assert.deepEqual(runQuality(0.06, 3), [1]);
  assert.deepEqual(runQuality(0.06, 60), [1, 2, 3]);
});

test('30 frames a second, or one long pause, changes nothing', () => {
  assert.deepEqual(runQuality(1 / 30, 60), []);
  assert.deepEqual(runQuality(5, 60), []);
});
