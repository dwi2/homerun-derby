const SLOW = 0.04; // seconds a frame. Phones saving battery run at 1/30 on purpose.
const WINDOW = 2; // seconds of frames to judge
const GAP = 0.25; // longer than this is a pause or loading, not a slow frame

// Calls apply(1), then apply(2) and so on up to `steps`, while drawing stays slow.
export function createQuality(steps, apply) {
  let level = 0;
  let time = 0;
  let frames = 0;

  return {
    frame(seconds) {
      if (level >= steps || seconds > GAP) return;
      time += seconds;
      frames++;
      if (time < WINDOW) return;
      if (time / frames > SLOW) apply(++level);
      time = frames = 0;
    },
  };
}
