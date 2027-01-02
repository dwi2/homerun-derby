import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batCrack } from '../src/sound/batsound.js';
import { seeded } from './helpers.js';

const RATE = 48000;
const solid = batCrack(RATE, 1, seeded(1));
const weak = batCrack(RATE, 0.5, seeded(1));

const level = (data, from, to) => {
  const part = data.subarray(Math.round(from * RATE), Math.round(to * RATE));
  return Math.sqrt(part.reduce((sum, s) => sum + s * s, 0) / part.length);
};
// Strength of one frequency over the first 60 ms.
const tone = (data, freq) => {
  let re = 0;
  let im = 0;
  for (let i = 0; i < 0.06 * RATE; i++) {
    re += data[i] * Math.cos((2 * Math.PI * freq * i) / RATE);
    im += data[i] * Math.sin((2 * Math.PI * freq * i) / RATE);
  }
  return Math.hypot(re, im);
};
const band = (data, from, to) => {
  let sum = 0;
  for (let f = from; f < to; f += 20) sum += tone(data, f) ** 2;
  return sum;
};

test('the crack hits its peak within 2 ms and never clips', () => {
  const peak = solid.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
  const at = solid.findIndex((s) => Math.abs(s) === peak) / RATE;
  assert.ok(at < 0.002, `peak at ${at}`);
  assert.ok(peak > 0.6 && peak <= 1, `peak ${peak}`);
});

test('it is a snap, not a ring: 40 dB down after a tenth of a second', () => {
  assert.ok(level(solid, 0.1, 0.12) < level(solid, 0, 0.005) / 100);
});

test('solid contact is louder and brighter than weak contact', () => {
  assert.ok(level(solid, 0, 0.02) > level(weak, 0, 0.02));
  const brightness = (data) => band(data, 1000, 5000) / band(data, 100, 700);
  assert.ok(brightness(solid) > 1.5 * brightness(weak), `${brightness(solid)} vs ${brightness(weak)}`);
});

test('no two hits sound exactly alike', () => {
  const rng = seeded(2);
  assert.notDeepEqual(batCrack(RATE, 1, rng), batCrack(RATE, 1, rng));
});

// Average over many hits at one exit velocity, since each hit varies.
const average = (mph, measure) => {
  let sum = 0;
  for (let seed = 1; seed <= 10; seed++) sum += measure(batCrack(RATE, mph / 112, seeded(seed)));
  return sum / 10;
};
const loudness = (mph) => 20 * Math.log10(average(mph, (data) => level(data, 0, 0.02)));

test('the harder the hit, the louder the crack', () => {
  const [bloop, medium, hard, crushed] = [56, 80, 95, 112].map(loudness);
  assert.ok(bloop < medium && medium < hard && hard < crushed, `${[bloop, medium, hard, crushed]}`);
});

test('an ordinary hit cracks almost as brightly as the hardest, and only a mishit is dull', () => {
  const brightness = (mph) => 10 * Math.log10(average(mph, (data) => band(data, 1000, 5000) / band(data, 100, 700)));
  const [mishit, ordinary, hardest] = [56, 80, 112].map(brightness);
  assert.ok(ordinary > hardest - 4, `${ordinary} dB, hardest ${hardest}`);
  assert.ok(mishit < ordinary - 6, `${mishit} dB, ordinary ${ordinary}`);
});

// The targets below are from a recording of a real wooden bat, hit near the sweet
// spot: https://www.acs.psu.edu/drussell/bats/crack-ping.html
const dB = (ratio) => 10 * Math.log10(ratio);

test('a good hit is loudest around its knock, and fades evenly toward the high pitches', () => {
  for (const mph of [80, 112]) {
    const perHz = (from, to) => average(mph, (data) => band(data, from, to)) / (to - from);
    const knock = perHz(400, 1250);
    // About -3, -9 and -16 dB on the recording; a few dB brighter here.
    for (const [from, to, least, most] of [[1250, 2500, -7, 0], [2500, 5000, -12, -4], [5000, 8000, -18, -8]]) {
      const level = dB(perHz(from, to) / knock);
      assert.ok(level > least && level < most, `${mph} mph, ${from} to ${to} Hz: ${level} dB`);
    }
  }
});

test('it cracks like wood and has no note, unlike a metal bat', () => {
  // 1 would be pure noise, and 0 a pure note. The recording is 0.34.
  const noisiness = average(112, (data) => {
    const power = [];
    for (let f = 300; f < 8000; f += 20) power.push(tone(data, f) ** 2);
    const mean = power.reduce((sum, x) => sum + x, 0) / power.length;
    return Math.exp(power.reduce((sum, x) => sum + Math.log(x), 0) / power.length) / mean;
  });
  assert.ok(noisiness > 0.2, `${noisiness}`);
});

test('most of the crack is over in an instant, with a short knock behind it', () => {
  const drop = (from) => 2 * dB(average(112, (data) => level(data, from, from + 0.002) / level(data, 0, 0.002)));
  assert.ok(drop(0.005) < -6, `${drop(0.005)} dB after 5 ms`);
  assert.ok(drop(0.04) < -22 && drop(0.04) > -40, `${drop(0.04)} dB after 40 ms`);
});
