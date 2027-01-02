// The sound of a wooden bat. The crack is not a note but a burst of noise: the ball
// flattens against the wood for about a millisecond, and the knock dies away in a
// few hundredths of a second. Shaped to match a recording of a real wooden bat
// hit near the sweet spot, a little brighter so that it carries over the crowd:
// https://www.acs.psu.edu/drussell/bats/crack-ping.html

const LENGTH = 0.16; // seconds
const SNAP = 0.0009; // how fast the first burst fades, in seconds

// The noise, in bands. [Hz, dB on solid contact, dB on weak contact, fade of what follows the snap in s]
const NOISE = [
  [125, -20, -12, 0.018],
  [250, -15, -6, 0.018],
  [500, -4, 0, 0.017],
  [1000, 0, -3, 0.016],
  [2000, -5, -14, 0.013],
  [4000, -8, -26, 0.01],
  [8000, -12, -38, 0.008],
];
const DRIVE = 4.5; // how hard the peak is squashed. Without it, so short a sound seems quiet
const AFTER = [0.16, 0.3]; // how loud what follows the snap is, on solid and weak contact

// The bat bending, at the pitches of a real one. A hit off the sweet spot bends
// it more, which is the dull "clunk" (and the sting) of a mishit.
// [Hz, loudness on solid contact, loudness on weak contact, fade in s]
const BENDING = [
  [170, 0.02, 0.3, 0.03],
  [560, 0.08, 0.4, 0.02],
  [1150, 0.08, 0.16, 0.011],
];

const mix = (weak, solid, f) => weak + (solid - weak) * f;
const fromDb = (db) => 10 ** (db / 20);

// Noise around one pitch, about an octave wide.
export function noiseBand(sampleRate, freq, rng) {
  const w = (2 * Math.PI * freq) / sampleRate;
  const alpha = Math.sin(w) / 2; // a band-pass filter with a Q of 1
  const [a0, a1, a2] = [1 + alpha, -2 * Math.cos(w), 1 - alpha];
  const level = Math.sqrt(sampleRate / freq); // the same power in every band
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  const next = () => {
    const x = rng() * 2 - 1;
    const y = (alpha * (x - x2) - a1 * y1 - a2 * y2) / a0;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y * level;
  };
  // Already going when the ball arrives, so that the attack is instant.
  for (let i = 0; i < (3 * sampleRate) / freq; i++) next();
  return next;
}

// strength: 0 to 1. Returns samples between -1 and 1.
export function batCrack(sampleRate, strength, rng = Math.random) {
  const solid = Math.min(1, Math.max(0, (strength - 0.5) / 0.5));
  // Any decent hit cracks, so brightness rises much sooner than loudness.
  const crisp = solid ** 0.2;
  const after = mix(AFTER[1], AFTER[0], crisp);
  const samples = new Float32Array(Math.round(LENGTH * sampleRate));

  for (const [freq, loud, dull, fade] of NOISE) {
    const next = noiseBand(sampleRate, freq, rng);
    const volume = fromDb(mix(dull, loud, crisp) + (rng() - 0.5) * 2); // every hit differs a little
    for (let i = 0; i < samples.length; i++) {
      const t = i / sampleRate;
      samples[i] += volume * next() * (Math.exp(-t / SNAP) + after * Math.exp(-t / fade));
    }
  }

  for (const [freq, loud, dull, fade] of BENDING) {
    const pitch = freq * (1 + (rng() - 0.5) * 0.08);
    const volume = mix(dull, loud, crisp) * (0.85 + rng() * 0.3);
    for (let i = 0; i < samples.length; i++) {
      const t = i / sampleRate;
      samples[i] += volume * Math.exp(-t / fade) * Math.sin(2 * Math.PI * pitch * t);
    }
  }

  // Squash the peak, as a broadcast does, so that the knock behind the snap is heard too.
  let peak = samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.tanh((samples[i] / peak) * DRIVE);
  peak = Math.tanh(DRIVE);
  // Weak contact is 12 dB quieter than the hardest hit.
  const gain = (0.95 * fromDb(-12 * (1 - solid))) / peak;
  return samples.map((s) => s * gain);
}

// How the park answers: a few slaps off the stands, then a soft wash.
export function parkEcho(sampleRate, rng = Math.random) {
  const samples = new Float32Array(Math.round(1.3 * sampleRate));
  let smoothed = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    // Air soaks up high pitches, so the tail gets duller as it fades.
    smoothed += ((rng() * 2 - 1) - smoothed) * (0.08 + 0.35 * Math.exp(-t / 0.25));
    samples[i] = smoothed * 0.35 * Math.exp(-t / 0.28) * Math.min(1, t / 0.02);
  }
  for (const [delay, volume] of [[0.045, 0.5], [0.11, 0.35], [0.19, 0.4], [0.33, 0.22]]) {
    const start = Math.round(delay * sampleRate);
    for (let i = 0; i < 0.012 * sampleRate; i++) {
      samples[start + i] += (rng() * 2 - 1) * volume * Math.exp(-i / (0.003 * sampleRate));
    }
  }
  return samples;
}
