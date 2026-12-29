import { CONFIG } from './config.js';

// Turns browser timestamps into fixed game steps.
export function createClock() {
  let last = null; // browser time of the last frame, ms
  let simTime = 0; // game time of the last frame, s
  let steps = 0;
  let paused = false;

  return {
    advance(nowMs) {
      if (paused) return 0;
      if (last !== null) {
        simTime += Math.min(CONFIG.timing.maxFrame, Math.max(0, (nowMs - last) / 1000));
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
      return simTime + Math.min(CONFIG.timing.maxFrame, (eventMs - last) / 1000);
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
