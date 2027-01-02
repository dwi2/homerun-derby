import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, MPH } from '../src/config.js';
import { stepFlight } from '../src/rules/aero.js';
import { choosePitch, solveRelease, speedRange } from '../src/rules/pitching.js';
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

// Where a pitch ends up, next to where it was heading at release.
function bend(type, throws, mph) {
  let pitch;
  const rng = seeded(19);
  do pitch = choosePitch('aim', rng, CONFIG.difficulty.professional, throws); while (pitch.type !== type);
  const target = { x: 0, y: 0.775, z: 0 };
  const { pos, vel } = solveRelease({ ...pitch, target, speedMph: mph ?? pitch.speedMph });
  return { x: target.x - (pos.x - (vel.x / vel.z) * pos.z), y: target.y - (pos.y - (vel.y / vel.z) * pos.z) };
}

test('a two-seam fastball runs toward the throwing arm and sinks more than a fastball', () => {
  for (const [throws, arm] of [['right', -1], ['left', 1]]) {
    assert.ok((bend('twoSeam', throws).x - bend('fastball', throws).x) * arm > 0.1, throws);
    assert.ok(bend('twoSeam', throws, 90).y < bend('fastball', throws, 90).y - 0.03, 'not only from being slower');
  }
  for (const level of Object.values(CONFIG.difficulty)) {
    for (const mode of ['timing', 'aim']) {
      const [changeup, twoSeam, fastball] = ['changeup', 'twoSeam', 'fastball'].map((type) => speedRange(mode, type, level));
      for (const end of [0, 1]) assert.ok(changeup[end] < twoSeam[end] && twoSeam[end] < fastball[end], mode);
    }
  }
});

test('a changeup is slower than a fastball, sinks more and drifts toward the throwing arm', () => {
  for (const [throws, arm] of [['right', -1], ['left', 1]]) {
    assert.ok(bend('changeup', throws).x * arm > 0.05, throws);
    assert.ok(bend('changeup', throws).y < bend('fastball', throws).y - 0.1);
    assert.ok(bend('changeup', throws, 85).y < bend('fastball', throws, 85).y - 0.03, 'not only from being slower');
  }
  for (const level of Object.values(CONFIG.difficulty)) {
    for (const mode of ['timing', 'aim']) {
      const middle = (type) => speedRange(mode, type, level).reduce((a, b) => a + b) / 2;
      const share = middle('changeup') / middle('fastball');
      assert.ok(share > 0.84 && share < 0.92, `${mode} ${share}`);
    }
  }
});

test('Timing pitches are strikes; both modes mix every pitch type on Hard', () => {
  const rng = seeded(3);
  const { halfWidth, bottom, top } = CONFIG.zone;
  const types = { timing: new Set(), aim: new Set() };
  for (let i = 0; i < 200; i++) {
    const { type, target } = choosePitch('timing', rng);
    assert.ok(Math.abs(target.x) <= halfWidth && target.y >= bottom && target.y <= top);
    types.timing.add(type);
    types.aim.add(choosePitch('aim', rng).type);
  }
  for (const seen of Object.values(types)) assert.deepEqual([...seen].sort(), Object.keys(CONFIG.pitchSpin).sort());
});

test('easier levels throw slower pitches', () => {
  const speed = (level) => choosePitch('timing', seeded(9), level).speedMph;
  const { easy, normal, hard } = CONFIG.difficulty;
  assert.ok(speed(easy) < speed(normal) && speed(normal) < speed(hard));
});

for (const [name, mph, twoSeamMph] of [['hard', 85, 81], ['professional', 95, 89]]) test(`${name} fastballs are around ${mph} mph in both modes, and the others are slower`, () => {
  const level = CONFIG.difficulty[name];
  for (const mode of ['timing', 'aim']) {
    const rng = seeded(21);
    const speeds = { fastball: [], twoSeam: [], curve: [], slider: [], changeup: [] };
    for (let i = 0; i < 1200; i++) {
      const pitch = choosePitch(mode, rng, level);
      speeds[pitch.type].push(pitch.speedMph);
    }
    const { fastball, twoSeam, curve, slider, changeup } = speeds;
    const mean = (list) => list.reduce((a, b) => a + b) / list.length;
    const average = mean(fastball);
    assert.ok(Math.abs(mean(twoSeam) - twoSeamMph) < 0.5, `${mode} ${mean(twoSeam)}`);
    assert.ok(Math.max(...twoSeam) <= Math.min(...fastball));
    assert.ok(Math.abs(average - mph) < 0.5, `${mode} ${average}`);
    assert.ok(Math.min(...fastball) >= mph - 3 && Math.max(...fastball) <= mph + 3);
    assert.ok(Math.max(...curve) < Math.min(...slider));
    assert.ok(Math.max(...slider, ...changeup) < Math.min(...fastball) - 2);
  }
});

test('harder levels throw more breaking balls, Aim mode fewer than Timing, and a third of fastballs are two-seamers', () => {
  const shares = { timing: { easy: 0, normal: 0, hard: 0.45, professional: 0.55 }, aim: { easy: 0.1, normal: 0.2, hard: 0.3, professional: 0.4 } };
  for (const [mode, levels] of Object.entries(shares)) {
    for (const [name, share] of Object.entries(levels)) {
      const rng = seeded(13);
      const thrown = { fastball: 0, twoSeam: 0, curve: 0, slider: 0, changeup: 0 };
      for (let i = 0; i < 3000; i++) thrown[choosePitch(mode, rng, CONFIG.difficulty[name]).type]++;
      for (const type of ['curve', 'slider', 'changeup']) {
        assert.ok(Math.abs(thrown[type] / 3000 - share / 3) < 0.03, `${mode} ${name} ${type}`);
        if (!share) assert.equal(thrown[type], 0);
      }
      const twoSeam = share ? (1 - share) / 3 : 0;
      assert.ok(Math.abs(thrown.twoSeam / 3000 - twoSeam) < 0.03, `${mode} ${name} two-seam`);
      assert.ok(thrown.twoSeam < thrown.fastball * 0.7, 'less often than the plain fastball');
      if (!share) assert.equal(thrown.twoSeam, 0);
    }
  }
});
