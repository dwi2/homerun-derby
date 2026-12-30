// "Take Me Out to the Ball Game" (1908), the chorus, on a ballpark organ.
// The notes are here as plain data; renderOrgan() turns them into sound.

const BEATS_PER_MINUTE = 190;
const BEAT = 60 / BEATS_PER_MINUTE;
const PAUSE = 2; // seconds of quiet before it repeats
const TAIL = 0.05; // seconds for a key to come up

// One entry per bar: [note, beats]. '~' holds the note before it.
export const MELODY = [
  [['C4', 2], ['C5', 1]], // Take me
  [['A4', 1], ['G4', 1], ['E4', 1]], // out to the
  [['G4', 3]], // ball
  [['D4', 3]], // game,
  [['C4', 2], ['C5', 1]], // take me
  [['A4', 1], ['G4', 1], ['E4', 1]], // out with the
  [['G4', 3]], // crowd.
  [['~', 3]],
  [['A4', 1], ['G#4', 1], ['A4', 1]], // Buy me some
  [['E4', 1], ['F4', 1], ['G4', 1]], // peanuts and
  [['A4', 2], ['F4', 1]], // Cracker
  [['D4', 3]], // Jack,
  [['A4', 2], ['A4', 1]], // I don't
  [['A4', 1], ['B4', 1], ['C5', 1]], // care if I
  [['D5', 1], ['B4', 1], ['A4', 1]], // never get
  [['G4', 1], ['E4', 1], ['D4', 1]], // back. Let me
  [['C4', 2], ['C5', 1]], // root, root,
  [['A4', 1], ['G4', 1], ['E4', 1]], // root for the
  [['G4', 3]], // home
  [['D4', 2], ['D4', 1]], // team. If
  [['C4', 2], ['D4', 1]], // they don't
  [['E4', 1], ['F4', 1], ['G4', 1]], // win it's a
  [['A4', 3]], // shame.
  [['~', 1], ['A4', 1], ['B4', 1]], // For it's
  [['C5', 3]], // one,
  [['C5', 3]], // two,
  [['C5', 1], ['B4', 1], ['A4', 1]], // three strikes, you're
  [['G4', 1], ['F#4', 1], ['G4', 1]], // out at the
  [['A4', 3]], // old
  [['B4', 3]], // ball
  [['C5', 3]], // game.
  [['~', 3]],
];

// The bass note on beat one, and the chord on beats two and three.
const CHORDS = {
  C: ['C3', 'E3', 'G3', 'C4'],
  C7: ['C3', 'E3', 'G3', 'A#3'],
  F: ['F2', 'F3', 'A3', 'C4'],
  'F#dim': ['F#2', 'F#3', 'A3', 'C4'],
  G7: ['G2', 'F3', 'G3', 'B3'],
  A7: ['A2', 'E3', 'G3', 'C#4'],
  Dm: ['D3', 'F3', 'A3', 'D4'],
  D7: ['D3', 'F#3', 'A3', 'C4'],
};
export const BARS = [
  'C', 'C', 'G7', 'G7', 'C', 'C', 'G7', 'G7',
  'A7', 'A7', 'Dm', 'Dm', 'D7', 'D7', 'G7', 'G7',
  'C', 'C', 'G7', 'G7', 'C', 'C7', 'F', 'F',
  'F', 'F#dim', 'C', 'A7', 'D7', 'G7', 'C', 'C',
];

export const TUNE_SECONDS = BARS.length * 3 * BEAT;
export const LOOP_SECONDS = TUNE_SECONDS + PAUSE;

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function frequency(note) {
  const semitones = NAMES.indexOf(note.slice(0, -1)) - 9 + 12 * (Number(note.at(-1)) - 4);
  return 440 * 2 ** (semitones / 12); // A4 is 440 Hz
}

// Every key press in the tune: {part, freq, start, seconds, volume}.
export function organNotes() {
  const notes = [];
  // Keys come up a little early so repeated notes stay separate.
  const press = (part, note, beat, beats, volume) =>
    notes.push({ part, freq: frequency(note), start: beat * BEAT, seconds: beats * BEAT - TAIL, volume });

  let beat = 0;
  for (const [note, beats] of MELODY.flat()) {
    if (note === '~') notes.at(-1).seconds += beats * BEAT;
    else press('melody', note, beat, beats, 0.3);
    beat += beats;
  }
  BARS.forEach((name, bar) => {
    const [bass, ...chord] = CHORDS[name];
    press('bass', bass, bar * 3, 0.9, 0.24);
    for (const oomPah of [1, 2]) {
      for (const note of chord) press('chord', note, bar * 3 + oomPah, 0.6, 0.06);
    }
  });
  return notes;
}

// Plays the tune into a buffer that can loop. The browser does this off the
// main thread, so the menu stays smooth.
export function renderOrgan(sampleRate) {
  const ctx = new OfflineAudioContext(1, Math.round(LOOP_SECONDS * sampleRate), sampleRate);
  // Loudness of each multiple of the note's pitch, like an organ's drawbars.
  const drawbars = [0, 1, 0.6, 0.35, 0.3, 0, 0.12, 0, 0.1];
  const pipe = ctx.createPeriodicWave(new Float32Array(drawbars.length), new Float32Array(drawbars));

  // The gentle throb of a spinning organ speaker.
  const out = ctx.createGain();
  const throb = ctx.createOscillator();
  const throbDepth = ctx.createGain();
  throb.frequency.value = 6;
  throbDepth.gain.value = 0.1;
  throb.connect(throbDepth).connect(out.gain);
  throb.start();
  out.connect(ctx.destination);

  for (const { freq, start, seconds, volume } of organNotes()) {
    const tone = ctx.createOscillator();
    tone.setPeriodicWave(pipe);
    tone.frequency.value = freq;
    const key = ctx.createGain();
    key.gain.setValueAtTime(0, start);
    key.gain.linearRampToValueAtTime(volume, start + 0.012);
    key.gain.setValueAtTime(volume, start + seconds - 0.03);
    key.gain.linearRampToValueAtTime(0, start + seconds);
    tone.connect(key).connect(out);
    tone.start(start);
    tone.stop(start + seconds);
  }
  return ctx.startRendering();
}
