import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, FT } from '../src/config.js';
import { stepFlight } from '../src/rules/aero.js';
import { fenceDistance, fenceEvent, isFair, sprayDeg } from '../src/parks/field.js';
import { DERBY } from '../src/parks/parks.js';
import { aimOffsets, isCrushed, launchState, resolveContact, timingOffsets } from '../src/rules/contact.js';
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
  const { dy, dx } = aimOffsets({ x: 0, y: 1.05 }, { x: 0.1, y: 1.11, z: 0 });
  assert.ok(Math.abs(dy - 0.06 * CONFIG.aimForgiveness) < 1e-9);
  assert.ok(Math.abs(dx - 0.1 * CONFIG.aimForgiveness) < 1e-9);
});

function homerRate(timingSd, level = CONFIG.difficulty.hard) {
  const rng = seeded(7);
  const swings = 2000;
  let homers = 0;
  for (let i = 0; i < swings; i++) {
    const dt = gaussian(rng) * timingSd;
    const hit = resolveContact({ dt, ...timingOffsets(dt, rng, level) }, level);
    if (!hit) continue;
    let state = launchState(hit, { x: 0, y: 0.8, z: 0 });
    let event = null;
    while (!event && state.pos.y > CONFIG.ball.radius) {
      const next = stepFlight(state, CONFIG.step);
      event = fenceEvent(DERBY, state.pos, next.pos);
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

test('easier levels turn the same timing into more homers', () => {
  const { easy, normal, hard } = CONFIG.difficulty;
  const typical = 0.035; // seconds of timing error for a casual player
  const rates = [easy, normal, hard].map((level) => homerRate(typical, level));
  assert.ok(rates[0] >= 0.45 && rates[0] <= 0.65, `easy ${rates[0]}`);
  assert.ok(rates[1] >= 0.3 && rates[1] <= 0.42, `normal ${rates[1]}`);
  assert.ok(rates[2] >= 0.2 && rates[2] <= 0.32, `hard ${rates[2]}`);
});

test('Professional is harder than Hard, but good timing still pays', () => {
  const { hard, professional } = CONFIG.difficulty;
  assert.ok(homerRate(0.035, professional) < homerRate(0.035, hard));
  assert.ok(homerRate(0.01, professional) >= 0.35);
});

test('timing still matters on Easy', () => {
  const { easy } = CONFIG.difficulty;
  assert.ok(homerRate(0.01, easy) > homerRate(0.07, easy) + 0.25);
});

test('a swing too late for Hard still connects on Easy', () => {
  const late = { dt: 0.1, dy: 0.03, dx: 0 };
  assert.equal(resolveContact(late, CONFIG.difficulty.hard), null);
  assert.ok(resolveContact(late, CONFIG.difficulty.easy));
});

test('a left-handed batter pulls to right field, with the same power', () => {
  const swing = { dt: -0.03, dy: 0.03, dx: 0 };
  const right = resolveContact({ ...swing, bats: 'right' });
  const left = resolveContact({ ...swing, bats: 'left' });
  assert.ok(right.sprayDeg < 0);
  assert.equal(left.sprayDeg, -right.sprayDeg);
  assert.equal(left.exitVelocityMph, right.exitVelocityMph);
  assert.equal(left.launchAngleDeg, right.launchAngleDeg);
});

test('crushed means hard, in the air and fair', () => {
  const hit = { exitVelocityMph: 104, launchAngleDeg: 30, sprayDeg: 10 };
  assert.equal(isCrushed(hit), true);
  for (const [name, inside, outside] of [
    ['exitVelocityMph', 98, 97.9],
    ['launchAngleDeg', 20, 19.9],
    ['launchAngleDeg', 42, 42.1],
    ['sprayDeg', 45, 45.1],
    ['sprayDeg', -45, -45.1],
  ]) {
    assert.equal(isCrushed({ ...hit, [name]: inside }), true, `${name} ${inside}`);
    assert.equal(isCrushed({ ...hit, [name]: outside }), false, `${name} ${outside}`);
  }
});

// The comet promises that the ball might go out, so it has to be true.
for (const mode of ['timing', 'aim']) {
  test(`in ${mode} mode, crushed balls go out more often than not, or nearly do`, () => {
    const rng = seeded(5);
    const level = CONFIG.difficulty.normal;
    const target = { x: 0, y: 0.8 };
    let crushed = 0;
    let homers = 0;
    while (crushed < 500) {
      const dt = gaussian(rng) * 0.03;
      const cursor = { x: gaussian(rng) * 0.08, y: 0.73 + gaussian(rng) * 0.05 };
      const offsets = mode === 'aim' ? aimOffsets(cursor, target) : timingOffsets(dt, rng, level);
      const hit = resolveContact({ dt, ...offsets }, level);
      if (!hit || !isCrushed(hit)) continue;
      crushed++;
      let ball = launchState(hit, { ...target, z: 0 });
      let crossed = null;
      while (!crossed && ball.pos.y > 0) {
        const prev = ball.pos;
        ball = stepFlight(ball, CONFIG.step);
        crossed = fenceEvent(DERBY, prev, ball.pos);
      }
      if (crossed === 'homer' || crossed === 'pole') {
        homers++;
        continue;
      }
      const shortFt = (fenceDistance(DERBY, sprayDeg(ball.pos)) - Math.hypot(ball.pos.x, ball.pos.z)) / FT;
      assert.ok(isFair(ball.pos) && shortFt < 30, `${shortFt} ft short`);
    }
    const share = homers / crushed;
    assert.ok(share > 0.55 && share < 0.75, `${share}`);
  });
}
