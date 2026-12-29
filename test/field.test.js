import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEG, FT } from '../src/config.js';
import { fenceDistance, fenceEvent, isFair, sprayDeg } from '../src/field.js';

const at = (deg, dist, y) => ({ x: dist * Math.sin(deg * DEG), y, z: -dist * Math.cos(deg * DEG) });

test('fence is 400 ft in centre and 330 ft at the lines', () => {
  assert.ok(Math.abs(fenceDistance(0) - 400 * FT) < 1e-9);
  assert.ok(Math.abs(fenceDistance(45) - 330 * FT) < 1e-9);
  assert.ok(Math.abs(fenceDistance(-45) - 330 * FT) < 1e-9);
});

test('left field is negative spray and beyond 45 degrees is foul', () => {
  assert.ok(sprayDeg({ x: -10, y: 0, z: -10.1 }) < 0);
  assert.equal(isFair(at(44, 50, 0)), true);
  assert.equal(isFair(at(-46, 50, 0)), false);
  assert.equal(isFair({ x: 0, y: 0, z: 5 }), false);
});

test('a ball crossing above the wall is a homer', () => {
  assert.equal(fenceEvent({ x: 0, y: 3.5, z: -121.8 }, { x: 0, y: 3.5, z: -122.1 }), 'homer');
});

test('a ball crossing below the top hits the wall', () => {
  assert.equal(fenceEvent({ x: 0, y: 2.5, z: -121.8 }, { x: 0, y: 2.5, z: -122.1 }), 'wall');
});

test('height is judged where the ball crosses, not where the step ends', () => {
  // Fence at 121.92 m: 40% of the way through this step, at y = 3.16.
  assert.equal(fenceEvent({ x: 0, y: 3.4, z: -121.8 }, { x: 0, y: 2.8, z: -122.1 }), 'homer');
});

test('nothing happens short of the fence', () => {
  assert.equal(fenceEvent({ x: 0, y: 9, z: -50 }, { x: 0, y: 9, z: -50.2 }), null);
});

test('crossing the fence arc in foul territory is not an event', () => {
  const d = fenceDistance(50);
  assert.equal(fenceEvent(at(50, d - 0.2, 8), at(50, d + 0.2, 8)), null);
});

test('a ball brushing the foul pole from outside is a pole hit', () => {
  const d = fenceDistance(45);
  assert.equal(fenceEvent(at(45.1, d - 0.2, 8), at(45.1, d + 0.2, 8)), 'pole');
  assert.equal(fenceEvent(at(-45.1, d - 0.2, 8), at(-45.1, d + 0.2, 8)), 'pole');
  assert.equal(fenceEvent(at(45.1, d - 0.2, 13), at(45.1, d + 0.2, 13)), null);
});

test('the fence curve does not keep shrinking in foul territory', () => {
  assert.equal(fenceDistance(180), fenceDistance(45));
});
