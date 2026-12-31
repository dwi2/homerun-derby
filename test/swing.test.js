import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { swingProgress, swingTurn } from '../src/scene/swing.js';

const { halfway, commit } = CONFIG.checkSwing;
const swing = (held = null, toContact = 0.15) => ({
  start: 10,
  contactAt: 10 + toContact,
  stoppedAt: held === null ? null : 10 + held,
  checked: held !== null && held < halfway,
});
const at = (s, seconds) => swingProgress(s, 10 + seconds);

test('a full swing goes from the stance, through contact on time, to the finish', () => {
  assert.equal(at(swing(), -1), 0);
  assert.equal(at(swing(), 0), 0);
  assert.ok(Math.abs(at(swing(), 0.15) - 1) < 1e-9);
  assert.equal(at(swing(), 1), 2);
});

test('the longer the press, the further the bat goes', () => {
  let last = 0;
  for (let held = 0.01; held < commit; held += 0.005) {
    const stop = at(swing(held), 0.5);
    assert.ok(stop > last, `${held}`);
    assert.equal(stop < 1, held < halfway, 'only a check swing stops short of the plate');
    last = stop;
  }
  assert.ok(last < 1.2, 'well short of a full swing');
});

test('the bat has clearly moved after one frame', () => {
  assert.ok(swingTurn(at(swing(), 1 / 60)) * 150 > 5, 'degrees');
});

// Contact comes sooner or later than usual when the swing is late or early.
test('it never jumps, goes backward or changes speed suddenly, before it stops', () => {
  const dt = 0.001;
  for (const toContact of [0.06, 0.15, 0.28]) {
    for (const held of [null, 0.02, 0.05, 0.09, 0.11, 0.124]) {
      if (held !== null && held >= toContact) continue;
      const s = swing(held, toContact);
      let before = 0;
      for (let t = dt; t < 0.6; t += dt) {
        const now = at(s, t);
        assert.ok(now >= before - 1e-9, `back at ${t}, held ${held}`);
        assert.ok(now - before < 0.05, `jump at ${t}, held ${held}`);
        before = now;
      }
    }
  }
  // At the usual speed, letting go doesn't change how fast the bat is moving.
  for (const held of [0.05, 0.09, 0.11]) {
    const s = swing(held);
    const speed = (t) => (at(s, t + dt) - at(s, t)) / dt;
    assert.ok(Math.abs(speed(held + dt) / speed(held - 2 * dt) - 1) < 0.1, `held ${held}`);
  }
});

test('every held-up swing has stopped before the bat goes back', () => {
  for (const toContact of [0.15, 0.28]) {
    for (const held of [0.02, 0.09, 0.124]) {
      const s = swing(held, toContact);
      assert.equal(at(s, held + 0.26), at(s, held + 1));
    }
  }
});
