import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bankSegments, dugouts, fieldBoxes, foulOffset, roofHeight, standsPoint, wallOutline, wallSegments } from '../src/parks/ballpark.js';
import { fenceDistance, sprayDeg } from '../src/parks/field.js';
import { ES_CON, PARKS, PAYPAY_DOME } from '../src/parks/parks.js';

for (const park of PARKS) {
  const outline = wallOutline(park);
  const fair = outline.filter((v) => !v.foul);
  const foul = outline.filter((v) => v.foul);

  test(`${park.name}: ` + 'the wall is one closed loop around the field', () => {
    const segments = wallSegments(park);
    assert.equal(segments.length, outline.length);
    const longest = Math.max(...segments.map((s) => s.length));
    assert.ok(longest < 30, `a ${longest} m gap`);
  });

  test(`${park.name}: ` + 'in fair territory the wall is exactly the fence', () => {
    for (const v of fair) {
      assert.ok(Math.abs(Math.hypot(v.x, v.z) - fenceDistance(park, sprayDeg(v))) < 1e-6);
    }
  });

  test(`${park.name}: ` + 'foul seats are close to the lines but leave room to play', () => {
    for (const v of foul) {
      const offset = foulOffset(v);
      assert.ok(offset > 0 && offset <= 20, `${offset} m from the line`);
    }
    const behindPlate = Math.max(...outline.map((v) => v.z));
    assert.ok(behindPlate >= 15 && behindPlate <= 20, `${behindPlate}`);
  });

  if (park !== ES_CON) test(`${park.name}: ` + 'the park is the same on both sides', () => {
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

  test(`${park.name}: ` + 'every piece of wall faces away from the field', () => {
    for (const s of wallSegments(park)) {
      assert.equal(insidePark({ x: s.x - s.out.x, z: s.z - s.out.z }), true);
      assert.equal(insidePark({ x: s.x + s.out.x, z: s.z + s.out.z }), false);
    }
  });

  test(`${park.name}: ` + 'dugouts stand in foul ground, on both sides, inside the wall', () => {
    const [left, right] = dugouts(park);
    assert.ok(left.x < 0 && right.x > 0);
    for (const d of [left, right]) {
      const front = foulOffset(d) - d.depth / 2;
      const back = foulOffset(d) + d.depth / 2;
      assert.ok(front > 10, `only ${front} m from the line`);
      assert.ok(Math.abs(back - park.foulGround.width) < 0.01);
    }
  });

  test(`${park.name}: ` + "the batter's eye is the four wall panels in centre field", () => {
    const eye = wallSegments(park).filter((s) => s.battersEye);
    assert.equal(eye.length, 4);
    assert.ok(eye.every((s) => !s.foul && s.z < -100));
    assert.ok(Math.abs(eye.reduce((sum, s) => sum + s.x, 0)) < 1e-6);
  });
}

test('the Home Run Terrace fits between the fence and the old wall', () => {
  const [bowl, terrace] = PAYPAY_DOME.stands;
  const seats = bankSegments(PAYPAY_DOME, terrace);
  assert.ok(seats.length >= 8);
  for (const { a, b } of seats) {
    for (const corner of [a, b]) {
      const [back, wall] = [standsPoint(terrace, corner, 1), standsPoint(bowl, corner, 0)];
      assert.ok(Math.hypot(back.x, back.z) < Math.hypot(wall.x, wall.z));
    }
  }
});

test('the roof covers every seat', () => {
  const [bowl] = PAYPAY_DOME.stands;
  for (const corner of wallOutline(PAYPAY_DOME)) {
    const { x, y, z } = standsPoint(bowl, corner, 1);
    assert.ok(roofHeight(PAYPAY_DOME, x, z) > y + 14, `${x}, ${z}`);
  }
  assert.equal(roofHeight(PAYPAY_DOME, 0, PAYPAY_DOME.roof.z), 68);
});

test('ES CON Field: every seat is inside the building and well under the roof', () => {
  const { left, right, front, back } = ES_CON.building;
  for (const bank of ES_CON.stands) {
    for (const { a, b } of bankSegments(ES_CON, bank)) {
      for (const corner of [a, b]) {
        const { x, y, z } = standsPoint(bank, corner, 1);
        assert.ok(x > left && x < right && z > front && z < back, `${x}, ${z}`);
        assert.ok(roofHeight(ES_CON, x, z) > y + 8, `${x}, ${z}`);
      }
    }
  }
});

test('ES CON Field: the gable is 70 m at the ridge, 20 degrees on the left and 17 on the right', () => {
  const { ridge } = ES_CON.roof;
  const fall = (x) => (Math.atan2(70 - roofHeight(ES_CON, x, 0), Math.abs(x - ridge)) * 180) / Math.PI;
  assert.ok(Math.abs(roofHeight(ES_CON, ridge, -40) - 70) < 1e-9);
  assert.ok(Math.abs(fall(ridge - 50) - 20) < 1e-6);
  assert.ok(Math.abs(fall(ridge + 50) - 17) < 1e-6);
});

test('ES CON Field: TOWER 11 and the glass stand beyond the fence', () => {
  const { tower, glass } = fieldBoxes(ES_CON);
  const reach = Math.hypot(tower.width, tower.depth) / 2;
  assert.ok(Math.hypot(tower.x, tower.z) - reach > fenceDistance(ES_CON, -45));
  assert.ok(tower.x < 0);
  assert.ok(glass.z < -fenceDistance(ES_CON, 0) - 5);
});
