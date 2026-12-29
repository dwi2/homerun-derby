import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foulOffset } from '../src/ballpark.js';
import { CONFIG, DEG, MPH } from '../src/config.js';
import { simulateFlight } from '../src/aero.js';
import { launchState } from '../src/contact.js';
import { fenceDistance, sprayDeg } from '../src/field.js';
import { createPhysics } from '../src/physics.js';

const physics = await createPhysics();
const none = { x: 0, y: 0, z: 0 };

test('Rapier flight matches the pure flight model within 1%', () => {
  const hit = { exitVelocityMph: 100, launchAngleDeg: 28, sprayDeg: 0, spinRpm: 2000 };
  const start = launchState(hit, { x: 0, y: 1, z: 0 });
  const expected = simulateFlight(start).distanceFt;

  // Compare while the ball is still inside the park.
  physics.launch(start);
  let state;
  for (let i = 0; i < 960; i++) physics.step();
  state = physics.ball();
  const remaining = simulateFlight({ ...state, spin: start.spin }).distanceFt;
  assert.ok(Math.abs(remaining - expected) / expected < 0.01, `${remaining} vs ${expected}`);
});

for (const deg of [0, 20, -44]) {
  test(`a 120 mph liner at ${deg} degrees never gets through the wall`, () => {
    const dist = fenceDistance(deg) - 10;
    const speed = 120 * MPH;
    physics.launch({
      pos: { x: dist * Math.sin(deg * DEG), y: 1.5, z: -dist * Math.cos(deg * DEG) },
      vel: {
        x: speed * Math.cos(DEG) * Math.sin(deg * DEG),
        y: speed * Math.sin(DEG),
        z: -speed * Math.cos(DEG) * Math.cos(deg * DEG),
      },
      spin: none,
    });
    for (let i = 0; i < 480; i++) {
      physics.step();
      const { pos } = physics.ball();
      const past = Math.hypot(pos.x, pos.z) - fenceDistance(sprayDeg(pos));
      assert.ok(past < 0.5, `${past} m past the wall`);
    }
    assert.equal(physics.touched(), true);
  });
}

test('a dropped ball bounces and stays above ground', () => {
  physics.launch({ pos: { x: 0, y: 3, z: -30 }, vel: none, spin: none });
  assert.equal(physics.touched(), false);
  let bounced = false;
  for (let i = 0; i < 960; i++) {
    physics.step();
    const { pos, vel } = physics.ball();
    if (physics.touched() && vel.y > 1) bounced = true;
    assert.ok(pos.y > 0, `sank to ${pos.y}`);
  }
  assert.equal(bounced, true);
});

test('launching again clears the previous hit', () => {
  physics.launch({ pos: { x: 0, y: 0.2, z: -30 }, vel: none, spin: none });
  for (let i = 0; i < 240; i++) physics.step();
  assert.equal(physics.touched(), true);
  physics.launch({ pos: { x: 1, y: 2, z: -3 }, vel: none, spin: none });
  assert.equal(physics.touched(), false);
  assert.ok(Math.abs(physics.ball().pos.x - 1) < 1e-6);
});

test('a held ball does not move', () => {
  physics.hold({ x: 0, y: 2, z: -16 });
  for (let i = 0; i < 60; i++) physics.step();
  assert.ok(Math.abs(physics.ball().pos.y - 2) < 1e-6);
});

test('a low foul liner stops at the foul-side wall', () => {
  const speed = 100 * MPH;
  // Straight at the wall beyond first base, clear of the dugout.
  const along = 45;
  const s = Math.SQRT1_2;
  physics.launch({
    pos: { x: along * s, y: 0.7, z: -along * s },
    vel: { x: speed * s, y: 0, z: speed * s },
    spin: none,
  });
  for (let i = 0; i < 480; i++) {
    physics.step();
    assert.ok(foulOffset(physics.ball().pos) < CONFIG.foulGround.width + 0.5);
  }
  assert.equal(physics.touched(), true);
});

test('a foul pop-up lands in the seats, not through them', () => {
  physics.launch({ pos: { x: 45, y: 40, z: -5 }, vel: none, spin: none });
  for (let i = 0; i < 1200 && !physics.touched(); i++) physics.step();
  assert.equal(physics.touched(), true);
  assert.ok(physics.ball().pos.y > 2, `landed at ${physics.ball().pos.y}`);
  for (let i = 0; i < 480; i++) physics.step();
  assert.ok(physics.ball().pos.y > 0);
});
