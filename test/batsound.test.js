import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batCrack, heaviness } from '../src/batsound.js';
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
  assert.ok(crushed - hard >= 4, `only ${crushed - hard} dB louder`);
});

test('the hardest hits add a low thump', () => {
  const thump = (mph) => average(mph, (data) => band(data, 80, 140) / band(data, 80, 5000));
  assert.ok(thump(112) > thump(90), `${thump(112)} vs ${thump(90)}`);
  assert.equal(heaviness(0.5), 0);
  assert.equal(heaviness(0.8), 0);
  assert.ok(Math.abs(heaviness(1) - 1) < 1e-9);
});
