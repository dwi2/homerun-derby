import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { stepFlight } from '../src/aero.js';
import { fenceEvent } from '../src/field.js';
import { aimOffsets, launchState, resolveContact, timingOffsets } from '../src/contact.js';
import { gaussian, seeded } from './helpers.js';

const perfect = resolveContact({ dt: 0, dy: 0.03, dx: 0 });

test('too early, too far under, or off the barrel is a miss', () => {
  assert.equal(resolveContact({ dt: 0.091, dy: 0.03, dx: 0 }), null);
  assert.equal(resolveContact({ dt: -0.091, dy: 0.03, dx: 0 }), null);
  assert.equal(resolveContact({ dt: 0, dy: 0.07, dx: 0 }), null);
  assert.equal(resolveContact({ dt: 0, dy: 0.03, dx: 0.26 }), null);
});

test('early pulls left, late goes right', () => {
  assert.ok(resolveContact({ dt: -0.03, dy: 0.03, dx: 0 }).sprayDeg < 0);
  assert.ok(resolveContact({ dt: 0.03, dy: 0.03, dx: 0 }).sprayDeg > 0);
});

test('perfect timing hits hardest, at a homer angle', () => {
  assert.ok(perfect.exitVelocityMph > resolveContact({ dt: 0.04, dy: 0.03, dx: 0 }).exitVelocityMph);
  assert.ok(perfect.launchAngleDeg > 25 && perfect.launchAngleDeg < 30);
});

test('topping the ball drives it down with topspin', () => {
  const topped = resolveContact({ dt: 0, dy: -0.04, dx: 0 });
  assert.ok(topped.launchAngleDeg < 0);
  assert.ok(topped.spinRpm < 0);
});

test('a perfect hit launches up and out toward centre', () => {
  const { vel, spin } = launchState(perfect, { x: 0, y: 1, z: 0 });
  assert.ok(vel.z < 0 && vel.y > 0 && Math.abs(vel.x) < 1e-9);
  assert.ok(spin.x > 0);
});

test('aiming under the ball gives a positive offset', () => {
  const { dy, dx } = aimOffsets({ x: 0, y: 0.94 }, { x: 0.1, y: 1, z: 0 });
  assert.ok(Math.abs(dy - 0.03) < 1e-9);
  assert.ok(Math.abs(dx - 0.05) < 1e-9);
});

function homerRate(timingSd) {
  const rng = seeded(7);
  const swings = 4000;
  let homers = 0;
  for (let i = 0; i < swings; i++) {
    const dt = gaussian(rng) * timingSd;
    const hit = resolveContact({ dt, ...timingOffsets(dt, rng) });
    if (!hit) continue;
    let state = launchState(hit, { x: 0, y: 0.8, z: 0 });
    let event = null;
    while (!event && state.pos.y > CONFIG.ball.radius) {
      const next = stepFlight(state, CONFIG.step);
      event = fenceEvent(state.pos, next.pos);
      state = next;
    }
    if (event === 'homer' || event === 'pole') homers++;
  }
  return homers / swings;
}

test('Timing mode rewards good timing', () => {
  const sharp = homerRate(0.01);
  const sloppy = homerRate(0.05);
  assert.ok(sharp >= 0.4 && sharp <= 0.6, `sharp ${sharp}`);
  assert.ok(sloppy < 0.25, `sloppy ${sloppy}`);
});
