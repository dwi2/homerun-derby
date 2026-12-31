import { CONFIG } from '../config.js';

// Turns browser timestamps into fixed game steps.
export function createClock() {
  let last = null; // browser time of the last frame, ms
  let simTime = 0; // game time of the last frame, s
  let steps = 0;
  let paused = false;
  let holdLeft = 0; // s

  return {
    advance(nowMs) {
      if (paused) return 0;
      if (last !== null) {
        const elapsed = Math.min(CONFIG.timing.maxFrame, Math.max(0, (nowMs - last) / 1000));
        const held = Math.min(holdLeft, elapsed);
        holdLeft -= held;
        simTime += elapsed - held;
      }
      last = nowMs;
      const due = Math.floor(simTime / CONFIG.step + 1e-6);
      const count = due - steps;
      steps = due;
      return count;
    },

    // Game time of an input event, which usually lands between frames.
    simTimeAt(eventMs) {
      if (last === null) return simTime;
      // Game time skips most of a long stall, so an event from inside one can't
      // be dated back by all of it either.
      const { maxFrame } = CONFIG.timing;
      const elapsed = Math.min(maxFrame, Math.max(-maxFrame, (eventMs - last) / 1000));
      return simTime + (holdLeft ? Math.max(0, elapsed - holdLeft) : elapsed);
    },

    // Freezes the game for a moment. unusedSteps: how many of this frame's steps
    // have not run. Time rewinds past them, so the game stops exactly here.
    hold(seconds, unusedSteps = 0) {
      holdLeft = seconds;
      steps -= unusedSteps;
      simTime -= unusedSteps * CONFIG.step;
    },

    // How far between the last step and the next we are, 0 to 1.
    get alpha() {
      return Math.min(1, Math.max(0, simTime / CONFIG.step - steps));
    },

    get paused() {
      return paused;
    },

    pause() {
      paused = true;
    },

    resume(nowMs) {
      paused = false;
      last = nowMs;
    },
  };
}
