// The sound of a wooden bat, built the way the real one works: a sharp snap as
// the ball flattens, then the wood vibrating at several fixed pitches at once.

const LENGTH = 0.16; // seconds

// [Hz, loudness on solid contact, loudness on weak contact, fade time in s]
// The low pitches are the bat bending. A hit off the sweet spot bends it more,
// which is the dull "thunk" (and the sting) of a mishit.
const WOOD = [
  [175, 0.22, 0.6, 0.02],
  [565, 0.4, 0.75, 0.017],
  [1190, 0.8, 0.5, 0.012],
  [1950, 0.9, 0.3, 0.008],
  [2880, 0.65, 0.12, 0.0055],
  [4150, 0.4, 0.05, 0.004],
];

const mix = (weak, solid, f) => weak + (solid - weak) * f;

// How much extra weight a hit carries: 0 up to about 90 mph, 1 at full strength.
export function heaviness(strength) {
  return Math.min(1, Math.max(0, (strength - 0.8) / 0.2));
}

// strength: 0 to 1. Returns samples between -1 and 1.
export function batCrack(sampleRate, strength, rng = Math.random) {
  const solid = Math.min(1, Math.max(0, (strength - 0.5) / 0.5));
  const samples = new Float32Array(Math.round(LENGTH * sampleRate));

  for (const [freq, loud, dull, fade] of WOOD) {
    const pitch = freq * (1 + (rng() - 0.5) * 0.05); // every hit differs a little
    const volume = mix(dull, loud, solid) * (0.85 + rng() * 0.3);
    for (let i = 0; i < samples.length; i++) {
      const t = i / sampleRate;
      samples[i] += volume * Math.exp(-t / fade) * Math.sin(2 * Math.PI * pitch * t);
    }
  }

  // The thump: a low punch you feel on the hardest hits.
  const thump = 0.9 * heaviness(strength);
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    samples[i] += thump * Math.exp(-t / 0.018) * Math.sin(2 * Math.PI * 110 * t);
  }

  // The snap: about a millisecond of noise, muffled on weak contact.
  const snapVolume = mix(0.5, 2.2, solid);
  const openness = mix(0.15, 0.75, solid);
  let smoothed = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    smoothed += ((rng() * 2 - 1) - smoothed) * openness;
    samples[i] += snapVolume * smoothed * (Math.exp(-t / 0.0011) + 0.07 * Math.exp(-t / 0.012));
  }

  // Squash the peak slightly, as a microphone would, then set the volume.
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.tanh(samples[i] * 0.9);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  // Weak contact is 12 dB quieter than the hardest hit.
  const gain = (0.95 * 10 ** ((-12 * (1 - solid)) / 20)) / peak;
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
