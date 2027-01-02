import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { choosePitch } from '../src/rules/pitching.js';
import { seamPoint, seenSpin } from '../src/scene/seams.js';
import { seeded } from './helpers.js';

const points = Array.from({ length: 720 }, (_, i) => seamPoint(((i + 0.5) / 720) * 2 * Math.PI));

function pitchOf(type, throws = 'right') {
  const rng = seeded(5);
  let pitch;
  do pitch = choosePitch('aim', rng, CONFIG.difficulty.hard, throws); while (pitch.type !== type);
  return pitch;
}

test('the seam lies on the ball', () => {
  for (const { x, y, z } of points) assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-9);
});

test('four seams pass on one axis and two on the other', () => {
  const crossings = (axis) => points.filter((p, i) => p[axis] * points.at(i - 1)[axis] < 0).length;
  assert.equal(crossings('z'), 4);
  assert.equal(crossings('x'), 2);
});

test('seen from the plate, fastball seams climb and curveball seams drop', () => {
  // The near side of the ball is at +z, where a spin moves the surface by -x upward.
  assert.ok(seenSpin(pitchOf('fastball')).x < 0);
  assert.ok(seenSpin(pitchOf('curve')).x > 0);
});

test('a changeup climbs like a fastball, but slower and tilted', () => {
  const [changeup, fastball] = ['changeup', 'fastball'].map((type) => seenSpin(pitchOf(type)));
  assert.ok(changeup.x < 0 && changeup.x > fastball.x);
  assert.ok(Math.abs(changeup.y) > Math.abs(changeup.x) / 2);
});

test('a two-seam fastball climbs at a slant, faster than a changeup', () => {
  const [twoSeam, changeup] = ['twoSeam', 'changeup'].map((type) => seenSpin(pitchOf(type)));
  assert.ok(twoSeam.x < 0 && Math.abs(twoSeam.y) > Math.abs(twoSeam.x) / 2);
  assert.ok(Math.hypot(twoSeam.x, twoSeam.y) > 1.2 * Math.hypot(changeup.x, changeup.y));
});

test('a slider whirls about a point that faces the batter, the other way from a left-hander', () => {
  const [right, left] = ['right', 'left'].map((throws) => seenSpin(pitchOf('slider', throws)));
  assert.ok(right.z / Math.hypot(right.x, right.y, right.z) > 0.85);
  assert.deepEqual([left.y, left.z], [-right.y, -right.z]);
  // The part that bends the pitch still turns the same way as the real spin.
  assert.ok(right.y * pitchOf('slider').spin.y > 0);
});

test('no pitch turns too far between frames to follow, even at 30 frames a second', () => {
  for (const type of Object.keys(CONFIG.pitchSpin)) {
    const { x, y, z } = seenSpin(pitchOf(type));
    const perFrame = (Math.hypot(x, y, z) * CONFIG.seams.slow) / 30;
    // Past half the gap between seams, it would seem to turn backwards.
    assert.ok(perFrame < (type === 'slider' ? Math.PI / 2 : Math.PI / 4), type);
  }
});
