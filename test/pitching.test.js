import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, MPH } from '../src/config.js';
import { stepFlight } from '../src/aero.js';
import { choosePitch, solveRelease } from '../src/pitching.js';
import { seeded } from './helpers.js';

const speeds = { timing: [60, 70], aim: [68, 82] };

for (const mode of ['timing', 'aim']) {
  for (const throws of ['right', 'left']) test(`${mode} pitches from a ${throws}-hander arrive on target and on time`, () => {
    const rng = seeded(11);
    for (let i = 0; i < 200; i++) {
      const pitch = choosePitch(mode, rng, CONFIG.difficulty.hard, throws);
      const release = solveRelease(pitch);
      let prev = release;
      let state = release;
      let steps = 0;
      while (state.pos.z < 0) {
        prev = state;
        state = stepFlight(state, CONFIG.step);
        steps++;
      }
      const f = -prev.pos.z / (state.pos.z - prev.pos.z);
      const x = prev.pos.x + f * (state.pos.x - prev.pos.x);
      const y = prev.pos.y + f * (state.pos.y - prev.pos.y);
      assert.ok(Math.abs(x - pitch.target.x) < 0.02, `x off by ${x - pitch.target.x}`);
      assert.ok(Math.abs(y - pitch.target.y) < 0.02, `y off by ${y - pitch.target.y}`);
      assert.ok(Math.abs(steps * CONFIG.step - release.time) <= CONFIG.step);

      const speed = Math.hypot(release.vel.x, release.vel.y, release.vel.z) / MPH;
      const [min, max] = speeds[mode];
      assert.ok(speed >= min - 0.01 && speed <= max + 0.01, `${speed} mph`);
    }
  });
}

test('a left-hander throws the mirror image of a right-hander', () => {
  const [right, left] = ['right', 'left'].map((throws) => {
    const rng = seeded(17);
    return Array.from({ length: 100 }, () => choosePitch('aim', rng, CONFIG.difficulty.hard, throws));
  });
  right.forEach((r, i) => {
    const l = left[i];
    assert.deepEqual([l.type, l.speedMph, l.target], [r.type, r.speedMph, r.target]);
    // Adding avoids telling 0 from -0.
    assert.deepEqual([l.spin.x - r.spin.x, l.spin.y + r.spin.y, l.spin.z + r.spin.z], [0, 0, 0]);
    assert.equal(solveRelease(r).pos.x, CONFIG.release.x);
    assert.equal(solveRelease(l).pos.x, -CONFIG.release.x);
  });
});

test('sliders break away from the throwing arm', () => {
  for (const [throws, away] of [['right', 1], ['left', -1]]) {
    const rng = seeded(18);
    let pitch;
    do pitch = choosePitch('aim', rng, CONFIG.difficulty.hard, throws); while (pitch.type !== 'slider');
    const { pos, vel } = solveRelease(pitch);
    const straightX = pos.x - (vel.x / vel.z) * pos.z; // where it was heading at release
    assert.ok((pitch.target.x - straightX) * away > 0.05, throws);
  }
});

test('Timing pitches are strikes; Aim mixes three pitch types', () => {
  const rng = seeded(3);
  const { halfWidth, bottom, top } = CONFIG.zone;
  const types = new Set();
  for (let i = 0; i < 200; i++) {
    const { target } = choosePitch('timing', rng);
    assert.ok(Math.abs(target.x) <= halfWidth && target.y >= bottom && target.y <= top);
    types.add(choosePitch('aim', rng).type);
  }
  assert.deepEqual([...types].sort(), ['curve', 'fastball', 'slider']);
});

test('easier levels throw slower pitches', () => {
  const speed = (level) => choosePitch('timing', seeded(9), level).speedMph;
  const { easy, normal, hard } = CONFIG.difficulty;
  assert.ok(speed(easy) < speed(normal) && speed(normal) < speed(hard));
});

test('easier levels throw mostly fastballs in Aim mode', () => {
  const breakingShare = (level) => {
    const rng = seeded(13);
    let breaking = 0;
    for (let i = 0; i < 3000; i++) if (choosePitch('aim', rng, level).type !== 'fastball') breaking++;
    return breaking / 3000;
  };
  const { easy, normal, hard } = CONFIG.difficulty;
  assert.ok(Math.abs(breakingShare(easy) - 0.1) < 0.03);
  assert.ok(Math.abs(breakingShare(normal) - 0.3) < 0.03);
  assert.ok(Math.abs(breakingShare(hard) - 2 / 3) < 0.03);
});

test('Timing mode never throws a breaking ball', () => {
  const rng = seeded(14);
  for (let i = 0; i < 300; i++) assert.equal(choosePitch('timing', rng).type, 'fastball');
});
