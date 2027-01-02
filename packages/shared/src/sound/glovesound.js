import { noiseBand } from './batsound.js';

// The sound of a ball caught in a leather glove: a pop that is duller than the
// crack of a bat, with a soft thump from the pocket behind it.

const LENGTH = 0.18; // seconds
const ATTACK = 0.0008; // seconds. Leather gives a little, so it isn't as sudden as wood

// The noise, in bands. [Hz, dB, fade in s]
const NOISE = [
  [125, -9, 0.03],
  [250, -3, 0.026],
  [500, 0, 0.02],
  [1000, -2, 0.013],
  [2000, -8, 0.008],
  [4000, -17, 0.005],
];
const THUMP = { freq: 130, volume: 0.9, fade: 0.03 };
const DRIVE = 2.5; // how hard the peak is squashed, so that so short a sound seems loud enough

// How each catch sounds from the plate. cutoff: pitches above this (Hz) are lost on
// the way. echo: how much the park answers.
export const HEARD = {
  catcher: { volume: 0.45, cutoff: 9000, echo: 0.2 },
  pitcher: { volume: 0.14, cutoff: 1800, echo: 0.3 },
};

// How loud a ball at this speed is caught, from about 0.5 to 1.
export const catchStrength = (speedMph) => 0.5 + 0.5 * Math.min(1, Math.max(0, (speedMph - 55) / 40));

// strength: 0 to 1. Returns samples between -1 and 1.
export function glovePop(sampleRate, strength, rng = Math.random) {
  const samples = new Float32Array(Math.round(LENGTH * sampleRate));
  for (const [freq, db, fade] of NOISE) {
    const next = noiseBand(sampleRate, freq, rng);
    const volume = 10 ** ((db + (rng() - 0.5) * 3) / 20); // every catch differs a little
    for (let i = 0; i < samples.length; i++) samples[i] += volume * next() * Math.exp(-i / sampleRate / fade);
  }
  const pitch = THUMP.freq * (0.92 + rng() * 0.16);
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    samples[i] += THUMP.volume * Math.exp(-t / THUMP.fade) * Math.sin(2 * Math.PI * pitch * t);
    samples[i] *= Math.min(1, t / ATTACK);
  }
  const peak = samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
  const gain = (0.95 * strength) / Math.tanh(DRIVE);
  return samples.map((s) => Math.tanh((s / peak) * DRIVE) * gain);
}
