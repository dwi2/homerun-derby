import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crowdReaction, crowdVoices } from '../src/sound/crowdvoice.js';
import { seeded } from './helpers.js';

const RATE = 24000;
const ohh = crowdVoices(RATE, 'ohh', seeded(1));
const aww = crowdVoices(RATE, 'aww', seeded(1));

const level = (data, from, to) => {
  const part = data.subarray(Math.round(from * RATE), Math.round(to * RATE));
  return Math.sqrt(part.reduce((sum, s) => sum + s * s, 0) / part.length);
};
// Energy between two frequencies, from 0.3 s to 0.6 s.
const band = (data, low, high) => {
  let sum = 0;
  for (let freq = low; freq < high; freq += 25) {
    let re = 0;
    let im = 0;
    for (let i = Math.round(0.3 * RATE); i < 0.6 * RATE; i++) {
      re += data[i] * Math.cos((2 * Math.PI * freq * i) / RATE);
      im += data[i] * Math.sin((2 * Math.PI * freq * i) / RATE);
    }
    sum += re * re + im * im;
  }
  return sum;
};

test('a hit that nearly leaves the park gets an "ohh"', () => {
  assert.equal(crowdReaction({ kind: 'inPlay', distanceFt: 350 }).sound, 'ohh');
  assert.equal(crowdReaction({ kind: 'foul', distanceFt: 350 }).sound, 'ohh');
});

test('short hits and misses get an "aww", quieter for a miss', () => {
  const short = crowdReaction({ kind: 'inPlay', distanceFt: 120 });
  const miss = crowdReaction({ kind: 'miss' });
  assert.equal(short.sound, 'aww');
  assert.equal(miss.sound, 'aww');
  assert.ok(miss.volume < short.volume);
});

test('homers and pitches let go get neither', () => {
  assert.equal(crowdReaction({ kind: 'homer', distanceFt: 420 }), null);
  assert.equal(crowdReaction({ kind: 'take' }), null);
});

for (const [name, data] of [['ohh', ohh], ['aww', aww]]) {
  test(`"${name}" swells in, fades to silence and never clips`, () => {
    const peak = data.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
    assert.ok(peak > 0.5 && peak <= 1, `peak ${peak}`);
    assert.ok(level(data, 0, 0.02) < level(data, 0.3, 0.6) / 4);
    const end = data.length / RATE;
    assert.ok(level(data, end - 0.03, end) < level(data, 0.3, 0.6) / 50);
  });

  test(`"${name}" sounds like a vowel, not like hiss`, () => {
    assert.ok(band(data, 200, 1300) > 10 * band(data, 2000, 5000));
  });
}

test('"aww" is a more open vowel than "ohh"', () => {
  const openness = (data) => band(data, 650, 1300) / band(data, 200, 550);
  assert.ok(openness(aww) > 1.5 * openness(ohh), `${openness(aww)} vs ${openness(ohh)}`);
});
