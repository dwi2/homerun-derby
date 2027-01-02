import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEG, FT } from '../src/config.js';
import { fenceDistance, fenceEvent, isFair, polePosition, sprayDeg } from '../src/parks/field.js';
import { DERBY, ES_CON, PAYPAY_DOME, TAICHUNG, TAINAN, XINZHUANG } from '../src/parks/parks.js';

const at = (deg, dist, y) => ({ x: dist * Math.sin(deg * DEG), y, z: -dist * Math.cos(deg * DEG) });

test('fence is 400 ft in centre and 330 ft at the lines', () => {
  assert.ok(Math.abs(fenceDistance(DERBY, 0) - 400 * FT) < 1e-9);
  assert.ok(Math.abs(fenceDistance(DERBY, 45) - 330 * FT) < 1e-9);
  assert.ok(Math.abs(fenceDistance(DERBY, -45) - 330 * FT) < 1e-9);
});

test('left field is negative spray and beyond 45 degrees is foul', () => {
  assert.ok(sprayDeg({ x: -10, y: 0, z: -10.1 }) < 0);
  assert.equal(isFair(at(44, 50, 0)), true);
  assert.equal(isFair(at(-46, 50, 0)), false);
  assert.equal(isFair({ x: 0, y: 0, z: 5 }), false);
});

test('a ball crossing above the wall is a homer', () => {
  assert.equal(fenceEvent(DERBY, { x: 0, y: 3.5, z: -121.8 }, { x: 0, y: 3.5, z: -122.1 }), 'homer');
});

test('a ball crossing below the top hits the wall', () => {
  assert.equal(fenceEvent(DERBY, { x: 0, y: 2.5, z: -121.8 }, { x: 0, y: 2.5, z: -122.1 }), 'wall');
});

test('height is judged where the ball crosses, not where the step ends', () => {
  // Fence at 121.92 m: 40% of the way through this step, at y = 3.16.
  assert.equal(fenceEvent(DERBY, { x: 0, y: 3.4, z: -121.8 }, { x: 0, y: 2.8, z: -122.1 }), 'homer');
});

test('nothing happens short of the fence', () => {
  assert.equal(fenceEvent(DERBY, { x: 0, y: 9, z: -50 }, { x: 0, y: 9, z: -50.2 }), null);
});

test('crossing the fence arc in foul territory is not an event', () => {
  const d = fenceDistance(DERBY, 50);
  assert.equal(fenceEvent(DERBY, at(50, d - 0.2, 8), at(50, d + 0.2, 8)), null);
});

test('a ball brushing the foul pole from outside is a pole hit', () => {
  const d = fenceDistance(DERBY, 45);
  assert.equal(fenceEvent(DERBY, at(45.1, d - 0.2, 8), at(45.1, d + 0.2, 8)), 'pole');
  assert.equal(fenceEvent(DERBY, at(-45.1, d - 0.2, 8), at(-45.1, d + 0.2, 8)), 'pole');
  assert.equal(fenceEvent(DERBY, at(45.1, d - 0.2, 13), at(45.1, d + 0.2, 13)), null);
});

test('the fence curve does not keep shrinking in foul territory', () => {
  assert.equal(fenceDistance(DERBY, 180), fenceDistance(DERBY, 45));
});

for (const park of [XINZHUANG, TAICHUNG]) test(`${park.name} is 325 ft at the lines, 380 in the gaps and 400 in centre`, () => {
  const feet = (deg) => Math.round(fenceDistance(park, deg) / FT);
  assert.deepEqual([-45, 0, 45].map(feet), [325, 400, 325]);
  assert.ok(Math.abs(feet(22.5) - 380) <= 2);
});

test('Mizuho PayPay Dome is 100 m at the lines, 110 m in the gaps and 122 m in centre', () => {
  const metres = [-45, -22.5, 0, 22.5, 45].map((deg) => Math.round(fenceDistance(PAYPAY_DOME, deg) * 100) / 100);
  assert.deepEqual(metres, [100, 110, 122, 110, 100]);
});

test('ES CON Field is 97 m down the left line, 121 m in centre and 99 m down the right', () => {
  const metres = [-45, 0, 45].map((deg) => Math.round(fenceDistance(ES_CON, deg) * 100) / 100);
  assert.deepEqual(metres, [97, 121, 99]);
  assert.equal(fenceDistance(ES_CON, 180), fenceDistance(ES_CON, 45));
  assert.ok(Math.abs(Math.hypot(polePosition(ES_CON, -1).x, polePosition(ES_CON, -1).z) - 97) < 1e-9);
});

test("ES CON Field's fence is straight between its corners", () => {
  const { corners } = ES_CON.fence;
  corners.slice(1).forEach(([to], i) => {
    const from = corners[i][0];
    const [a, b, c] = [from, from + (to - from) * 0.3, to].map((deg) => at(deg, fenceDistance(ES_CON, deg), 0));
    assert.ok(Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) < 1e-6);
  });
});

test('Asia-Pacific Stadium is 330 ft at the lines and 400 in centre', () => {
  for (const [deg, feet] of [[-45, 330], [0, 400], [45, 330]]) assert.ok(Math.abs(fenceDistance(TAINAN, deg) / FT - feet) < 1e-6);
});

test('the same ball can clear one park and not the other', () => {
  const [prev, cur] = [100.4, 100.7].map((d) => at(-44.5, d, 2.7));
  assert.equal(fenceEvent(DERBY, prev, cur), null);
  assert.equal(fenceEvent(XINZHUANG, at(-44.5, 99, 2.7), at(-44.5, 100, 2.7)), 'homer');
});
