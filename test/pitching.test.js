import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, MPH } from '../src/config.js';
import { stepFlight } from '../src/aero.js';
import { choosePitch, solveRelease } from '../src/pitching.js';
import { seeded } from './helpers.js';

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
      assert.ok(Math.abs(speed - pitch.speedMph) < 0.01, `${speed} mph`);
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

test('Timing pitches are strikes; both modes mix three pitch types on Hard', () => {
  const rng = seeded(3);
  const { halfWidth, bottom, top } = CONFIG.zone;
  const types = { timing: new Set(), aim: new Set() };
  for (let i = 0; i < 200; i++) {
    const { type, target } = choosePitch('timing', rng);
    assert.ok(Math.abs(target.x) <= halfWidth && target.y >= bottom && target.y <= top);
    types.timing.add(type);
    types.aim.add(choosePitch('aim', rng).type);
  }
  for (const seen of Object.values(types)) assert.deepEqual([...seen].sort(), ['curve', 'fastball', 'slider']);
});

test('easier levels throw slower pitches', () => {
  const speed = (level) => choosePitch('timing', seeded(9), level).speedMph;
  const { easy, normal, hard } = CONFIG.difficulty;
  assert.ok(speed(easy) < speed(normal) && speed(normal) < speed(hard));
});

for (const [name, mph] of [['hard', 85], ['professional', 95]]) test(`${name} fastballs are around ${mph} mph in both modes, and breaking balls are slower`, () => {
  const level = CONFIG.difficulty[name];
  for (const mode of ['timing', 'aim']) {
    const rng = seeded(21);
    const speeds = { fastball: [], curve: [], slider: [] };
    for (let i = 0; i < 600; i++) {
      const pitch = choosePitch(mode, rng, level);
      speeds[pitch.type].push(pitch.speedMph);
    }
    const { fastball, curve, slider } = speeds;
    const average = fastball.reduce((a, b) => a + b) / fastball.length;
    assert.ok(Math.abs(average - mph) < 0.5, `${mode} ${average}`);
    assert.ok(Math.min(...fastball) >= mph - 3 && Math.max(...fastball) <= mph + 3);
    assert.ok(Math.max(...curve) < Math.min(...slider));
    assert.ok(Math.max(...slider) < Math.min(...fastball));
  }
});

test('harder levels throw more breaking balls, and Aim mode fewer than Timing', () => {
  const shares = { timing: { easy: 0, normal: 0, hard: 0.45, professional: 2 / 3 }, aim: { easy: 0.1, normal: 0.2, hard: 0.3, professional: 0.45 } };
  for (const [mode, levels] of Object.entries(shares)) {
    for (const [name, share] of Object.entries(levels)) {
      const rng = seeded(13);
      const thrown = { fastball: 0, curve: 0, slider: 0 };
      for (let i = 0; i < 3000; i++) thrown[choosePitch(mode, rng, CONFIG.difficulty[name]).type]++;
      for (const type of ['curve', 'slider']) {
        assert.ok(Math.abs(thrown[type] / 3000 - share / 2) < 0.03, `${mode} ${name} ${type}`);
        if (!share) assert.equal(thrown[type], 0);
      }
    }
  }
});
