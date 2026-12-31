import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEG, MPH, RPM } from '../src/config.js';
import { aeroAccel, simulateFlight } from '../src/rules/aero.js';

const hit = (mph, launchDeg, rpm) => ({
  pos: { x: 0, y: 1, z: 0 },
  vel: { x: 0, y: mph * MPH * Math.sin(launchDeg * DEG), z: -mph * MPH * Math.cos(launchDeg * DEG) },
  spin: { x: rpm * RPM, y: 0, z: 0 },
});

test('100 mph at 28 degrees carries 385-405 ft', () => {
  const { distanceFt } = simulateFlight(hit(100, 28, 2000));
  assert.ok(distanceFt > 385 && distanceFt < 405, `${distanceFt}`);
});

test('backspin adds carry', () => {
  const spinning = simulateFlight(hit(100, 28, 2000)).distanceFt;
  const dead = simulateFlight(hit(100, 28, 0)).distanceFt;
  assert.ok(spinning > dead + 15, `${spinning} vs ${dead}`);
});

test('a ball at rest has no aero force', () => {
  assert.deepEqual(aeroAccel({ x: 0, y: 0, z: 0 }, { x: 200, y: 0, z: 0 }), { x: 0, y: 0, z: 0 });
});

test('a ball without spin feels drag only', () => {
  const a = aeroAccel({ x: 0, y: 0, z: -40 }, { x: 0, y: 0, z: 0 });
  assert.ok(a.z > 0);
  assert.equal(Math.abs(a.x) + Math.abs(a.y), 0);
});
