import { test } from 'node:test';
import assert from 'node:assert/strict';
import { behind, foulOffset, roofHeight, standsPoint, wallOutline } from '../src/parks/ballpark.js';
import { CONFIG, DEG, MPH } from '../src/config.js';
import { simulateFlight, stepFlight } from '../src/rules/aero.js';
import { launchState, resolveContact } from '../src/rules/contact.js';
import { fenceDistance, fenceEvent, sprayDeg } from '../src/parks/field.js';
import { DERBY, ES_CON, PARKS, PAYPAY_DOME, TAICHUNG, TAINAN, XINZHUANG } from '../src/parks/parks.js';
import { createPhysics } from '../src/rules/physics.js';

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

for (const park of PARKS) for (const deg of [0, 20, -44]) {
  test(`a 120 mph liner at ${deg} degrees never gets through the wall at ${park.name}`, () => {
    physics.setPark(park);
    const dist = fenceDistance(park, deg) - 10;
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
      const past = Math.hypot(pos.x, pos.z) - fenceDistance(park, sprayDeg(pos));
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

for (const park of PARKS) test(`a low foul liner stops at the foul-side wall at ${park.name}`, () => {
  physics.setPark(park);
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
    assert.ok(foulOffset(physics.ball().pos) < park.foulGround.width + 0.5);
  }
  assert.equal(physics.touched(), true);
});

for (const park of PARKS) test(`a foul pop-up lands in the seats, not through them, at ${park.name}`, () => {
  physics.setPark(park);
  physics.launch({ pos: { x: 45, y: 40, z: -5 }, vel: none, spin: none });
  for (let i = 0; i < 1200 && !physics.touched(); i++) physics.step();
  assert.equal(physics.touched(), true);
  assert.ok(physics.ball().pos.y > 2, `landed at ${physics.ball().pos.y}`);
  for (let i = 0; i < 480; i++) physics.step();
  assert.ok(physics.ball().pos.y > 0);
});

// Height of whatever a ball dropped from high above the point lands on.
function heightAt(park, x, z) {
  physics.setPark(park);
  physics.launch({ pos: { x, y: 45, z }, vel: none, spin: none });
  for (let i = 0; i < 2400 && !physics.touched(); i++) physics.step();
  assert.equal(physics.touched(), true);
  return physics.ball().pos.y;
}

test('changing park leaves nothing of the old one behind', () => {
  const eye = [0, -(fenceDistance(XINZHUANG, 0) + 1.9)];
  const before = heightAt(DERBY, ...eye);
  assert.ok(Math.abs(heightAt(XINZHUANG, ...eye) - 13) < 0.3, "the top of Xinzhuang's batter's eye");
  assert.ok(Math.abs(heightAt(DERBY, ...eye) - before) < 0.05);
  assert.ok(before < 5);
});

test('fouls land on the canopies', () => {
  assert.ok(heightAt(XINZHUANG, 0, 17 + 16) > 19);
  assert.ok(heightAt(TAICHUNG, 0, 18 + 16) > 19);
  assert.ok(heightAt(TAINAN, 0, 18 + 20) > 19);
});

test('the walkway behind the outfield seats is solid at Asia-Pacific Stadium', () => {
  const { out, height } = TAINAN.outerWall;
  for (const corner of wallOutline(TAINAN).filter((c) => !c.foul).slice(6, 10)) {
    const seats = standsPoint(TAINAN.stands[0], corner, 1);
    const wall = behind(corner, out, height);
    const landed = heightAt(TAINAN, (seats.x + wall.x) / 2, (seats.z + wall.z) / 2);
    assert.ok(Math.abs(landed - height) < 0.3, `${landed}`);
  }
});

test("Taichung's plaza and dome are solid", () => {
  const { dome, plaza } = TAICHUNG;
  assert.ok(Math.abs(heightAt(TAICHUNG, dome.x, dome.z) - dome.height) < 0.3);
  const [deg, d] = [31 * DEG, 162 + plaza.depth / 2];
  assert.ok(Math.abs(heightAt(TAICHUNG, d * Math.sin(deg), -d * Math.cos(deg)) - plaza.height) < 0.3);
});

for (const park of [PAYPAY_DOME, ES_CON]) test(`a towering pop-up hits the roof of ${park.name} and comes back down`, () => {
  physics.setPark(park);
  physics.launch({ pos: { x: 5, y: 30, z: -40 }, vel: { x: 0, y: 45, z: 0 }, spin: none });
  for (let i = 0; i < 960 && !physics.touched(); i++) physics.step();
  const { pos } = physics.ball();
  assert.ok(Math.abs(pos.y - roofHeight(park, pos.x, pos.z)) < 1, `touched at ${pos.y}`);
  for (let i = 0; i < 1920; i++) {
    physics.step();
    assert.ok(physics.ball().pos.y < 71);
  }
  assert.ok(physics.ball().pos.y < 2);
});

for (const park of [PAYPAY_DOME, ES_CON]) test(`only steep pop-ups reach the roof of ${park.name}`, () => {
  physics.setPark(park);
  for (const launchAngleDeg of [20, 28, 36, 42, ...(park === PAYPAY_DOME ? [50] : [])]) {
    for (const sprayDeg of [-40, 0, 22]) {
      physics.launch(launchState({ exitVelocityMph: CONFIG.contact.maxExitMph, launchAngleDeg, sprayDeg, spinRpm: 2200 }, { x: 0, y: 1, z: 0 }));
      while (!physics.touched()) physics.step();
      const { y } = physics.ball().pos;
      assert.ok(y < 20, `${launchAngleDeg} degrees up, ${sprayDeg} across: touched something at ${y} m`);
    }
  }
});

test("ES CON Field's sloping roof never takes away a homer", () => {
  const level = CONFIG.difficulty.normal;
  let homers = 0;
  for (let dt = -level.window; dt <= level.window; dt += level.window / 8) {
    for (let dy = -CONFIG.contact.reachY; dy < CONFIG.contact.reachY; dy += 0.003) {
      const hit = resolveContact({ dt, dy, dx: 0, bats: 'right' }, level);
      if (!hit) continue;
      let state = launchState(hit, { x: 0, y: 0.8, z: 0 });
      let hitRoof = false;
      let event = null;
      while (state.pos.y > 0 && !event) {
        const { pos } = state;
        state = stepFlight(state, CONFIG.step);
        hitRoof ||= state.pos.y > roofHeight(ES_CON, state.pos.x, state.pos.z) - CONFIG.ball.radius;
        event = fenceEvent(ES_CON, pos, state.pos);
      }
      if (event !== 'homer') continue;
      homers++;
      assert.equal(hitRoof, false, `${hit.launchAngleDeg} degrees up, ${hit.sprayDeg} across`);
    }
  }
  assert.ok(homers > 20);
});
