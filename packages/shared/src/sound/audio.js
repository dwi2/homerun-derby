import { batCrack, parkEcho } from './batsound.js';
import { crowdVoices } from './crowdvoice.js';
import { HEARD, catchStrength, glovePop } from './glovesound.js';
import { renderOrgan } from './music.js';
import { rocketLaunch } from './rocketsound.js';

const VOICE_RATE = 24000; // plenty for voices, and half the work

// All sound is made here from noise and simple tones; there are no audio files.
export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let echo = null;
  let launch = null; // the rocket's sound, made once so a big hit never waits for it
  let rocket = null; // {source, volume} for the last rocket
  let muted = false;
  let paused = false; // the round is paused
  let away = false; // the player is in another tab or window
  const LEVEL = 0.7;
  const MUSIC_LEVEL = 0.35;
  // The music has its own context, so it can play while a paused round's sounds are frozen.
  let musicCtx = null;
  let musicMaster = null;
  let organ = null; // the finished tune, once someone has asked for it
  let musicOn = false;
  let playing = null; // {source, volume} while the music plays

  // The crowd's voices take a moment to make, so do one at a time while the
  // menu is up. Until they're ready the crowd just stays quiet.
  const voices = { ohh: [], aww: [] };
  const toRecord = ['aww', 'ohh', 'aww', 'ohh', 'aww', 'ohh'];
  function recordNext() {
    const sound = toRecord.shift();
    if (!sound) return;
    voices[sound].push(crowdVoices(VOICE_RATE, sound));
    setTimeout(recordNext, 60);
  }
  setTimeout(recordNext, 300);

  function start() {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : LEVEL;
    master.connect(ctx.destination);

    musicCtx = new AudioContext();
    musicMaster = musicCtx.createGain();
    musicMaster.gain.value = master.gain.value;
    musicMaster.connect(musicCtx.destination);

    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    echo = ctx.createConvolver();
    echo.buffer = toBuffer(parkEcho(ctx.sampleRate));
    const echoLevel = ctx.createGain();
    echoLevel.gain.value = 0.45;
    echo.connect(echoLevel).connect(master);

    launch = toBuffer(rocketLaunch(VOICE_RATE), VOICE_RATE);

    hiss({ freq: 420, q: 0.6, loop: true }).value = 0.05; // crowd murmur
    hiss({ freq: 1100, q: 1.2, loop: true }).value = 0.012;
  }

  function toBuffer(samples, sampleRate = ctx.sampleRate) {
    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    buffer.copyToChannel(samples, 0);
    return buffer;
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

  function runOrFreeze() {
    if (!ctx) return;
    paused || away ? ctx.suspend() : ctx.resume();
    away ? musicCtx.suspend() : musicCtx.resume();
  }

  async function startMusic() {
    if (musicOn) return;
    musicOn = true;
    try {
      organ ??= renderOrgan(musicCtx.sampleRate);
      const buffer = await organ;
      if (!musicOn || playing) return; // the round started, or another call got here first
      const source = musicCtx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const volume = musicCtx.createGain();
      volume.gain.value = MUSIC_LEVEL;
      source.connect(volume).connect(musicMaster);
      source.start();
      playing = { source, volume };
    } catch (error) {
      console.warn('Playing without music:', error);
    }
  }

  function stopMusic() {
    musicOn = false;
    if (!playing) return;
    const { source, volume } = playing;
    playing = null;
    const now = musicCtx.currentTime;
    volume.gain.setValueAtTime(MUSIC_LEVEL, now);
    volume.gain.linearRampToValueAtTime(0, now + 0.5);
    source.stop(now + 0.5);
  }

  const whenReady = (fn) => (...args) => {
    if (ctx) fn(...args);
  };

  return {
    // Browsers only allow sound after a click, so this runs on the first one.
    unlock() {
      try {
        if (!ctx) start();
        paused = away = false;
        runOrFreeze();
      } catch (error) {
        console.warn('Playing without sound:', error);
        ctx = null;
        master = null;
      }
    },

    // strength: 0 to 1, from exit velocity.
    crack: whenReady((strength) => {
      const source = ctx.createBufferSource();
      source.buffer = toBuffer(batCrack(ctx.sampleRate, strength));
      const volume = ctx.createGain();
      volume.gain.value = 1.35;
      source.connect(volume).connect(master);
      const ring = ctx.createGain();
      ring.gain.value = 0.7 * strength ** 2; // so the echo doesn't blur an ordinary hit
      source.connect(ring).connect(echo);
      source.start();
    }),

    // A ball caught in a glove. by: 'catcher' or 'pitcher'.
    caught: whenReady((by, speedMph) => {
      const { volume, cutoff, echo: answer } = HEARD[by];
      const source = ctx.createBufferSource();
      source.buffer = toBuffer(glovePop(ctx.sampleRate, catchStrength(speedMph)));
      const distance = ctx.createBiquadFilter();
      distance.type = 'lowpass';
      distance.frequency.value = cutoff;
      const out = ctx.createGain();
      out.gain.value = volume;
      source.connect(distance).connect(out).connect(master);
      const ring = ctx.createGain();
      ring.gain.value = answer;
      out.connect(ring).connect(echo);
      source.start();
    }),

    // For a hit that might well go out.
    rocket: whenReady(() => {
      const source = ctx.createBufferSource();
      source.buffer = launch;
      source.playbackRate.value = 0.95 + Math.random() * 0.1;
      const volume = ctx.createGain();
      volume.gain.value = 0.8;
      source.connect(volume).connect(master);
      const ring = ctx.createGain();
      ring.gain.value = 0.25;
      volume.connect(ring).connect(echo);
      source.start();
      rocket = { source, volume };
    }),

    // Cuts the rocket off when its round is abandoned.
    stopRocket: whenReady(() => {
      if (!rocket) return;
      rocket.volume.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
      rocket.source.stop(ctx.currentTime + 0.06);
      rocket = null;
    }),

    whoosh: whenReady(() => {
      shape(hiss({ freq: 700, q: 1.5, seconds: 0.25 }), [[0.08, 0.16], [0.22, 0]]);
    }),

    cheer: whenReady(() => {
      shape(hiss({ freq: 950, q: 0.7, seconds: 4.2 }), [[0.35, 0.5], [1.6, 0.4], [4.1, 0]]);
      shape(hiss({ freq: 2200, q: 1.5, seconds: 4.2 }), [[0.5, 0.18], [1.8, 0.12], [4.1, 0]]);
    }),

    // reaction: from crowdReaction(), or null for silence.
    react: whenReady((reaction) => {
      const takes = reaction ? voices[reaction.sound] : [];
      if (!takes.length) return;
      const source = ctx.createBufferSource();
      source.buffer = toBuffer(takes[Math.floor(Math.random() * takes.length)], VOICE_RATE);
      source.playbackRate.value = 0.95 + Math.random() * 0.1; // never quite the same twice
      const volume = ctx.createGain();
      volume.gain.value = reaction.volume * 0.5;
      source.connect(volume).connect(master);
      volume.connect(echo);
      source.start();
    }),

    // The organ on the menus. Asking for what is already happening does nothing.
    music: whenReady((on) => (on ? startMusic() : stopMusic())),

    // Freezes the game's sounds. The music carries on.
    pause(on) {
      paused = on;
      runOrFreeze();
    },

    // Silences everything, music included, while the player is elsewhere.
    leave(on) {
      away = on;
      runOrFreeze();
    },

    toggleMute() {
      muted = !muted;
      for (const out of [master, musicMaster]) out?.gain.setTargetAtTime(muted ? 0 : LEVEL, out.context.currentTime, 0.02);
      return muted;
    },
  };
}
