import { Vector3 } from 'three';
import { CONFIG, DEG } from '../config.js';
import { blendThrough } from './keyframes.js';
import { FOLLOW_THROUGH, swingProgress } from './swing.js';

// How a batter stands, loads and swings. It only affects how things look: what a
// swing does is in ../rules/. Posed as a right-hander, for pose() in players.js.

const v = (x, y, z) => new Vector3(x, y, z);

export const HANDS = 0.1; // from the knob
const SWEET_SPOT = CONFIG.bat.length - CONFIG.bat.sweetSpotFromEnd - HANDS; // from the hands

// yaw: 0 points the bat across the plate, 90 degrees points it at the pitcher.
export const batDirection = (yaw, lift) => v(Math.cos(yaw) * Math.cos(lift), Math.sin(lift), -Math.sin(yaw) * Math.cos(lift));

const STANCE = {
  hips: v(-1.0, 0.905, 0.12), chest: v(-0.98, 1.36, 0.14), turn: -12 * DEG, hipTurn: 0,
  hands: v(-0.86, 1.46, 0.42), yaw: -150 * DEG, lift: 58 * DEG, footL: v(-0.95, 0, -0.28), footR: v(-0.95, 0, 0.45),
};
// Coiled over the back leg, front foot in the air.
const GATHER = {
  hips: v(-1.0, 0.905, 0.19), chest: v(-0.98, 1.36, 0.22), turn: -32 * DEG, hipTurn: -18 * DEG,
  hands: v(-0.9, 1.48, 0.5), yaw: -158 * DEG, lift: 62 * DEG, footL: v(-0.93, 0.17, -0.2), footR: STANCE.footR,
};
// The stride is down, and the hands are still back.
const STRIDE = v(-0.95, 0, -0.45);
const LOADED = {
  hips: v(-0.99, 0.87, 0.07), chest: v(-0.98, 1.31, 0.15), turn: -28 * DEG, hipTurn: -4 * DEG,
  hands: v(-0.9, 1.45, 0.49), yaw: -154 * DEG, lift: 58 * DEG, footL: STRIDE, footR: STANCE.footR,
};

const BAT_BACK = 0.3; // seconds to take the bat back to the shoulder, at the end of CONFIG.recovery

// Waggles the bat while waiting, and loads up for each pitch.
function readyPose({ releaseTime, arrivalTime }, time) {
  const stance = {
    ...STANCE,
    yaw: STANCE.yaw + Math.sin(time * 2.6) * 0.07,
    lift: STANCE.lift + Math.sin(time * 5.2) * 0.04,
    chest: STANCE.chest.clone().add(v(0, Math.sin(time * 2.1) * 0.006, 0)),
  };
  if (releaseTime === undefined) return stance;
  return blendThrough([
    [releaseTime - 0.75, stance],
    [releaseTime - 0.25, GATHER],
    [releaseTime + 0.12, LOADED],
    [arrivalTime + 0.1, LOADED],
    [arrivalTime + 0.6, stance],
  ])(time);
}

function contactPose(swing, side) {
  // An early swing meets the ball with the bat turned further round.
  const yaw = -swing.sprayDeg * side * 0.5 * DEG;
  const lift = -swing.lean;
  const sweetSpot = v(swing.batAt.x * side, swing.batAt.y, 0);
  const hands = sweetSpot.addScaledVector(batDirection(yaw, lift), -SWEET_SPOT);
  // Bend over the plate for pitches that are low or far away.
  const chestX = Math.min(-0.67, Math.max(-0.98, hands.x - 0.28));
  return {
    hips: v(-0.96, 0.84 - swing.lean * 0.16, -0.1), chest: v(chestX, 1.3 - swing.lean * 0.38, 0.05), turn: 62 * DEG, hipTurn: 88 * DEG,
    hands,
    yaw, lift, footL: STRIDE, footR: v(-0.93, 0.09, 0.36),
  };
}

// Seconds from the start of a swing at the usual speed. from: the pose it started in.
function swingKeys(from, contact) {
  const atContact = CONFIG.timing.swing;
  return [
    [0, from],
    // The hips fire, and the hands stay back.
    [atContact * 0.35, {
      hips: v(-0.97, 0.86, 0.01), chest: v(-0.97, 1.3, 0.13), turn: -10 * DEG, hipTurn: 34 * DEG,
      hands: v(-0.86, 1.36, 0.4), yaw: -136 * DEG, lift: 24 * DEG, footL: STRIDE, footR: v(-0.95, 0.02, 0.45),
    }],
    // The shoulders follow, with the bat trailing flat behind the hands.
    [atContact * 0.7, {
      hips: v(-0.97, (contact.hips.y + 0.84) / 2, -0.05), chest: v((contact.chest.x - 0.97) / 2, (contact.chest.y + 1.3) / 2, 0.1), turn: 28 * DEG, hipTurn: 68 * DEG,
      hands: v(-0.74, contact.hands.y + (1.36 - contact.hands.y) * 0.4, 0.22), yaw: -95 * DEG, lift: contact.lift * 0.5, footL: STRIDE, footR: v(-0.94, 0.06, 0.41),
    }],
    [atContact, contact],
    // Arms out toward the pitcher.
    [atContact + 0.045, {
      hips: v(-0.96, 0.85, -0.11), chest: v(-0.96, 1.3, 0.07), turn: 92 * DEG, hipTurn: 94 * DEG,
      hands: v(-0.84, 1.17, -0.3), yaw: 85 * DEG, lift: 8 * DEG, footL: STRIDE, footR: v(-0.93, 0.1, 0.34),
    }],
    [atContact + 0.12, {
      hips: v(-0.96, 0.86, -0.11), chest: v(-0.98, 1.3, 0.1), turn: 115 * DEG, hipTurn: 97 * DEG,
      hands: v(-1.12, 1.43, -0.27), yaw: 165 * DEG, lift: 25 * DEG, footL: STRIDE, footR: v(-0.92, 0.1, 0.33),
    }],
    // All the way round.
    [atContact + FOLLOW_THROUGH, {
      hips: v(-0.96, 0.87, -0.1), chest: v(-1.0, 1.3, 0.14), turn: 130 * DEG, hipTurn: 99 * DEG,
      hands: v(-1.3, 1.54, 0.02), yaw: 245 * DEG, lift: 15 * DEG, footL: STRIDE, footR: v(-0.92, 0.1, 0.32),
    }],
  ];
}

// swingProgress() in those seconds.
const secondsIn = (progress) =>
  progress <= 1 ? progress * CONFIG.timing.swing : CONFIG.timing.swing + (progress - 1) * FOLLOW_THROUGH;

// session: what is going on, if anything. side: 1 for a right-hander, -1 for a left-hander.
export function battingPose(session, time, side) {
  const pitch = session?.phase ? session : {};
  const ready = readyPose(pitch, time);
  const swing = pitch.batSwing;
  if (!swing) return ready;

  const { heldUp, full } = CONFIG.recovery;
  const held = swing.stoppedAt !== null;
  const over = held ? swing.stoppedAt + heldUp : swing.contactAt + full;
  if (time >= over) return ready;
  const swinging = blendThrough(swingKeys(readyPose(pitch, swing.start), contactPose(swing, side)));
  const pose = swinging(secondsIn(swingProgress(swing, time)));
  if (time <= over - BAT_BACK) return pose;
  // A full swing goes on round to the shoulder, which is nearly where it finished.
  const back = held ? ready : { ...ready, yaw: ready.yaw + 2 * Math.PI };
  return blendThrough([[over - BAT_BACK, pose], [over, back]])(time);
}
