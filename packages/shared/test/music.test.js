import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BARS, LOOP_SECONDS, MELODY, organNotes, TUNE_SECONDS } from '../src/sound/music.js';

test('every bar of the melody has three beats', () => {
  assert.equal(MELODY.length, 32);
  assert.equal(BARS.length, MELODY.length);
  MELODY.forEach((bar, i) => {
    assert.equal(bar.reduce((sum, [, beats]) => sum + beats, 0), 3, `bar ${i + 1}`);
  });
});

test('the chorus takes about half a minute, with a pause before it repeats', () => {
  assert.ok(TUNE_SECONDS > 25 && TUNE_SECONDS < 35, `${TUNE_SECONDS}`);
  assert.ok(LOOP_SECONDS > TUNE_SECONDS);
});

test('it opens with the octave leap of "Take me"', () => {
  const [take, me] = organNotes().filter((n) => n.part === 'melody');
  assert.ok(Math.abs(me.freq / take.freq - 2) < 1e-9);
  assert.equal(take.start, 0);
});

test('every note is a real pitch that ends before the tune does', () => {
  for (const { freq, start, seconds, volume } of organNotes()) {
    assert.ok(freq > 60 && freq < 1200, `${freq} Hz`);
    assert.ok(seconds > 0 && volume > 0);
    assert.ok(start >= 0 && start + seconds <= TUNE_SECONDS + 1e-9);
  }
});
