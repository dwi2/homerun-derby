// A rocket leaving the pad, for hits that might well go out: a blast as it
// lights, then a deep crackling roar that dulls and fades as it climbs away.

const LENGTH = 3.5; // seconds
const LIGHTS_AT = 0.03; // just after the crack of the bat

// Returns samples between -1 and 1.
export function rocketLaunch(sampleRate, rng = Math.random) {
  const samples = new Float32Array(Math.round(LENGTH * sampleRate));
  // How far a simple low-pass filter moves per sample for a cutoff in Hz.
  const follow = (hz) => 1 - Math.exp((-2 * Math.PI * hz) / sampleRate);
  const deep = follow(90);
  let roar1 = 0;
  let roar2 = 0;
  let rumble1 = 0;
  let rumble2 = 0;
  let pop = 0;
  let peak = 0;

  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate - LIGHTS_AT;
    if (t < 0) continue;
    const white = rng() * 2 - 1;

    // The roar. Air soaks up the high pitches as the rocket gets further away.
    const cutoff = follow(250 + 2200 * Math.exp(-t / 0.8));
    roar1 += (white - roar1) * cutoff;
    roar2 += (roar1 - roar2) * cutoff;

    // The rumble you feel more than hear.
    rumble1 += (white - rumble1) * deep;
    rumble2 += (rumble1 - rumble2) * deep;

    // The crackle: random pops, thinning out with distance.
    if (rng() < (70 * Math.exp(-t / 1.2)) / sampleRate) pop = 0.5 + rng();
    pop *= Math.exp(-1 / (0.004 * sampleRate));

    const blast = 1 + 1.2 * Math.exp(-t / 0.12);
    const climb = Math.min(1, t / 0.04) * Math.exp(-t / 1.5) * Math.min(1, (LENGTH - LIGHTS_AT - t) / 0.8);
    const sound = 1.6 * roar2 + 5 * rumble2 + 1.3 * pop * roar1;
    samples[i] = Math.tanh(sound * blast * 1.3) * climb;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  return samples.map((s) => (s * 0.95) / peak);
}
