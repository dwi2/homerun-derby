// A crowd saying "ohh" or "aww", built from simulated voices. Each voice is a
// buzz (the vocal cords) and the vowel comes from resonances (the mouth).

const VOICES = 30;
const LENGTH = 1.9; // seconds
const NEARLY_OUT_FT = 300;

// Each vowel glides from the first set of resonances to the second, in Hz.
const VOWELS = {
  ohh: { from: [480, 860, 2400], to: [380, 720, 2300], rise: 0.1, fall: 0.16 },
  aww: { from: [760, 1150, 2500], to: [560, 860, 2400], rise: 0.03, fall: 0.3 },
};
const RESONANCES = [[1, 90], [0.6, 110], [0.1, 170]]; // [loudness, width in Hz]

// How the crowd takes a pitch that wasn't a homer, or null for no reaction.
export function crowdReaction({ kind, distanceFt = 0 }) {
  if (kind === 'miss') return { sound: 'aww', volume: 0.45 };
  if (kind !== 'inPlay' && kind !== 'foul') return null;
  return distanceFt >= NEARLY_OUT_FT ? { sound: 'ohh', volume: 0.9 } : { sound: 'aww', volume: 0.7 };
}

// Returns samples between -1 and 1.
export function crowdVoices(sampleRate, sound, rng = Math.random) {
  const vowel = VOWELS[sound];
  const total = Math.round(LENGTH * sampleRate);
  const out = new Float32Array(total);

  // Three groups with slightly different mouths, so it isn't one giant voice.
  for (const size of [0.94, 1.02, 1.12]) {
    const buzz = new Float32Array(total);
    for (let i = 0; i < VOICES / 3; i++) addVoice(buzz, sampleRate, vowel, rng);
    addMouth(out, buzz, sampleRate, vowel, size);
  }

  let peak = 0;
  for (const s of out) peak = Math.max(peak, Math.abs(s));
  return out.map((s) => (s / peak) * 0.9);
}

function addVoice(buzz, sampleRate, { rise, fall }, rng) {
  const low = rng() < 0.6;
  const pitch = low ? 105 + rng() * 60 : 190 + rng() * 80;
  const start = rng() * 0.22; // people don't react at the same instant
  const length = 0.95 + rng() * 0.6;
  const volume = 0.5 + rng() * 0.5;
  const wobble = 4 + rng() * 2.5;
  const wobblePhase = rng() * 6.28;
  let phase = rng();
  let soft = 0;

  const first = Math.round(start * sampleRate);
  const count = Math.min(buzz.length - first, Math.round(length * sampleRate));
  for (let i = 0; i < count; i++) {
    const t = i / sampleRate;
    const f = t / length;
    const bend = 1 + rise * Math.sin(Math.min(1, f * 3) * Math.PI) - fall * f * f;
    phase += (pitch * bend * (1 + 0.012 * Math.sin(wobble * 6.28 * t + wobblePhase))) / sampleRate;
    phase -= Math.floor(phase);
    const breath = (rng() * 2 - 1) * 0.12;
    soft += (phase * 2 - 1 + breath - soft) * 0.35;
    const swell = Math.min(1, t / 0.13) * (1 - f) ** 1.2;
    buzz[first + i] += soft * volume * swell;
  }
}

// Runs the buzz through three resonances that glide as the mouth closes.
function addMouth(out, buzz, sampleRate, { from, to }, size) {
  RESONANCES.forEach(([loudness, width], n) => {
    const r = Math.exp((-Math.PI * width) / sampleRate);
    let a1 = 0;
    let y1 = 0;
    let y2 = 0;
    let x1 = 0;
    let x2 = 0;
    for (let i = 0; i < buzz.length; i++) {
      if (i % 64 === 0) {
        const glide = Math.min(1, i / sampleRate / 0.9);
        const freq = (from[n] + (to[n] - from[n]) * glide) * size;
        a1 = 2 * r * Math.cos((2 * Math.PI * freq) / sampleRate);
      }
      const x = buzz[i];
      const y = (1 - r) * (x - x2) + a1 * y1 - r * r * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      out[i] += y * loudness;
    }
  });
}
