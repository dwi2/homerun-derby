import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, DEG } from '../src/config.js';
import { batAxes, batLean, BAT_PROFILE } from '../src/rules/bat.js';
import { aimOffsets, resolveContact } from '../src/rules/contact.js';

const { halfWidth, bottom, top } = CONFIG.zone;

test('the bat is level at the top of the zone and above it', () => {
  assert.equal(batLean({ x: 0, y: top }, 'right'), 0);
  assert.equal(batLean({ x: halfWidth, y: top + 0.3 }, 'right'), 0);
});

test('the lower the ball, the more the barrel drops', () => {
  const middle = batLean({ x: 0, y: (top + bottom) / 2 }, 'right');
  const low = batLean({ x: 0, y: bottom }, 'right');
  assert.ok(middle > 5 * DEG && low > middle && low < 45 * DEG);
});

test('low and away leans most, on either side of the plate', () => {
  const away = batLean({ x: halfWidth, y: bottom }, 'right');
  assert.ok(away > batLean({ x: -halfWidth, y: bottom }, 'right') + 5 * DEG);
  assert.equal(batLean({ x: -halfWidth, y: bottom }, 'left'), away);
});

test('a leaning barrel points down and away from the batter', () => {
  const right = batAxes(30 * DEG, 'right');
  assert.ok(right.along.x > 0 && right.along.y < 0);
  assert.ok(right.up.y > 0);
  const left = batAxes(30 * DEG, 'left');
  assert.ok(left.along.x < 0 && left.along.y < 0);
});

test('the sweet spot is 4 to 7 inches from the end of a real-sized bat', () => {
  const inches = CONFIG.bat.sweetSpotFromEnd / 0.0254;
  assert.ok(inches >= 4 && inches <= 7, `${inches}`);
  assert.ok(Math.abs(BAT_PROFILE.at(-1)[1] - CONFIG.bat.length) < 1e-9);
});

test('aiming is measured along and across the leaning bat', () => {
  const cursor = { x: 0.1, y: bottom };
  for (const bats of ['right', 'left']) {
    const { along, up } = batAxes(batLean(cursor, bats), bats);
    const ball = { x: cursor.x + along.x * 0.1 + up.x * 0.06, y: cursor.y + along.y * 0.1 + up.y * 0.06 };
    const { dx, dy } = aimOffsets(cursor, ball, bats);
    assert.ok(Math.abs(dx - 0.1 * CONFIG.aimForgiveness) < 1e-9);
    assert.ok(Math.abs(dy - 0.06 * CONFIG.aimForgiveness) < 1e-9);
  }
});

test('there is less bat past the sweet spot than before it', () => {
  const swing = { dt: 0, dy: 0.03 };
  assert.equal(resolveContact({ ...swing, dx: 0.2 }), null);
  assert.ok(resolveContact({ ...swing, dx: -0.2 }));
});
