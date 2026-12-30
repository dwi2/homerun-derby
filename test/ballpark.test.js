import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { dugouts, foulOffset, wallOutline, wallSegments } from '../src/ballpark.js';
import { fenceDistance, sprayDeg } from '../src/field.js';

const outline = wallOutline();
const fair = outline.filter((v) => !v.foul);
const foul = outline.filter((v) => v.foul);

test('the wall is one closed loop around the field', () => {
  const segments = wallSegments();
  assert.equal(segments.length, outline.length);
  const longest = Math.max(...segments.map((s) => s.length));
  assert.ok(longest < 30, `a ${longest} m gap`);
});

test('in fair territory the wall is exactly the fence', () => {
  for (const v of fair) {
    assert.ok(Math.abs(Math.hypot(v.x, v.z) - fenceDistance(sprayDeg(v))) < 1e-6);
  }
});

test('foul seats are close to the lines but leave room to play', () => {
  for (const v of foul) {
    const offset = foulOffset(v);
    assert.ok(offset > 0 && offset <= 20, `${offset} m from the line`);
  }
  const behindPlate = Math.max(...outline.map((v) => v.z));
  assert.ok(behindPlate >= 15 && behindPlate <= 20, `${behindPlate}`);
});

test('the park is the same on both sides', () => {
  for (const v of outline) {
    assert.ok(outline.some((w) => Math.abs(w.x + v.x) < 1e-6 && Math.abs(w.z - v.z) < 1e-6));
  }
});

// Counts how often a line from the point crosses the wall: odd means inside.
function insidePark(p) {
  let inside = false;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  });
  return inside;
}

test('every piece of wall faces away from the field', () => {
  for (const s of wallSegments()) {
    assert.equal(insidePark({ x: s.x - s.out.x, z: s.z - s.out.z }), true);
    assert.equal(insidePark({ x: s.x + s.out.x, z: s.z + s.out.z }), false);
  }
});

test('dugouts stand in foul ground, on both sides, inside the wall', () => {
  const [left, right] = dugouts();
  assert.ok(left.x < 0 && right.x > 0);
  for (const d of [left, right]) {
    const front = foulOffset(d) - d.depth / 2;
    const back = foulOffset(d) + d.depth / 2;
    assert.ok(front > 10, `only ${front} m from the line`);
    assert.ok(Math.abs(back - CONFIG.foulGround.width) < 0.01);
  }
});

test("the batter's eye is the four wall panels in centre field", () => {
  const eye = wallSegments().filter((s) => s.battersEye);
  assert.equal(eye.length, 4);
  assert.ok(eye.every((s) => !s.foul && s.z < -100));
  assert.ok(Math.abs(eye.reduce((sum, s) => sum + s.x, 0)) < 1e-6);
});
