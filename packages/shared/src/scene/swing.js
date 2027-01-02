import { CONFIG } from '../config.js';

const FOLLOW_THROUGH = 0.32; // seconds from contact to the finish
// Where a held-up swing stops, as in swingProgress, from the shortest press to the
// longest. A check swing stays short of the plate, and one that went too far doesn't.
const STOPS = { checked: [0.72, 0.93], tooFar: [1.01, 1.14] };
const SLOWEST_STOP = 0.25; // seconds, so it's over before the bat goes back

const clamp01 = (t) => Math.min(1, Math.max(0, t));

function stopPoint({ start, stoppedAt, checked }) {
  const { halfway, commit } = CONFIG.checkSwing;
  const held = stoppedAt - start;
  const [least, most] = checked ? STOPS.checked : STOPS.tooFar;
  const share = checked ? held / halfway : (held - halfway) / (commit - halfway);
  return least + (most - least) * clamp01(share);
}

// How far through a swing the batter is: 0 is the stance, 1 is contact and 2 is
// the finish. The longer the press before holding up, the further it gets.
export function swingProgress(swing, time) {
  const { start, contactAt, stoppedAt } = swing;
  const toContact = Math.max(0.01, contactAt - start);
  const after = (seconds) =>
    seconds <= toContact ? Math.max(0, seconds / toContact) : Math.min(2, 1 + (seconds - toContact) / FOLLOW_THROUGH);
  if (stoppedAt === null || time <= stoppedAt) return after(time - start);

  // Coast on from the speed it had, slowing evenly to a stop.
  const held = stoppedAt - start;
  const stop = stopPoint(swing);
  const stopSeconds = stop <= 1 ? stop * toContact : toContact + (stop - 1) * FOLLOW_THROUGH;
  const left = Math.max(0, stopSeconds - held);
  const slowing = Math.min(SLOWEST_STOP, 2 * left);
  const f = slowing > 0 ? clamp01((time - stoppedAt) / slowing) : 1;
  return after(held + left * (1 - (1 - f) ** 2));
}

// How far the body and bat have turned at that point: from 0 to 1 on the way to
// contact, then from 1 to 2. They're moving at once, and don't slow at contact.
export function swingTurn(progress) {
  return progress <= 1 ? progress ** 1.4 : 2 - (2 - progress) ** 2.2;
}
