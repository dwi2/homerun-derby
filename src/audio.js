// All sound is made here from noise and simple tones; there are no audio files.
export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;
  const LEVEL = 0.7;

  function start() {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : LEVEL;
    master.connect(ctx.destination);

    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    hiss({ freq: 420, q: 0.6, loop: true }).value = 0.05; // crowd murmur
    hiss({ freq: 1100, q: 1.2, loop: true }).value = 0.012;
  }

  // Filtered noise. Returns its volume control.
  function hiss({ freq, q, loop = false, seconds = 1, type = 'bandpass' }) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const out = ctx.createGain();
    source.connect(filter).connect(out).connect(master);
    source.start(0, Math.random() * 2);
    if (!loop) source.stop(ctx.currentTime + seconds);
    return out.gain;
  }

  // Volume over time: [[seconds from now, level], ...]
  function shape(gain, points) {
    const now = ctx.currentTime;
    gain.setValueAtTime(0.0001, now);
    for (const [t, level] of points) gain.linearRampToValueAtTime(level, now + t);
  }

  const whenReady = (fn) => (...args) => {
    if (ctx) fn(...args);
  };

  return {
    // Browsers only allow sound after a click, so this runs on Play ball.
    unlock() {
      try {
        if (!ctx) start();
        ctx.resume();
      } catch (error) {
        console.warn('Playing without sound:', error);
        ctx = null;
        master = null;
      }
    },

    crack: whenReady((strength) => {
      shape(hiss({ freq: 1900 + 900 * strength, q: 0.9, seconds: 0.15 }), [[0.002, 0.9 * strength], [0.03, 0.2 * strength], [0.12, 0]]);
      const tone = ctx.createOscillator();
      const volume = ctx.createGain();
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(900, ctx.currentTime);
      tone.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + 0.07);
      tone.connect(volume).connect(master);
      shape(volume.gain, [[0.002, 0.7 * strength], [0.1, 0]]);
      tone.start();
      tone.stop(ctx.currentTime + 0.12);
    }),

    whoosh: whenReady(() => {
      shape(hiss({ freq: 700, q: 1.5, seconds: 0.25 }), [[0.08, 0.16], [0.22, 0]]);
    }),

    cheer: whenReady(() => {
      shape(hiss({ freq: 950, q: 0.7, seconds: 4.2 }), [[0.35, 0.5], [1.6, 0.4], [4.1, 0]]);
      shape(hiss({ freq: 2200, q: 1.5, seconds: 4.2 }), [[0.5, 0.18], [1.8, 0.12], [4.1, 0]]);
    }),

    groan: whenReady(() => {
      shape(hiss({ freq: 330, q: 1.6, seconds: 1.4 }), [[0.2, 0.26], [1.3, 0]]);
    }),

    pause(on) {
      if (ctx) on ? ctx.suspend() : ctx.resume();
    },

    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : LEVEL, ctx.currentTime, 0.02);
      return muted;
    },
  };
}
