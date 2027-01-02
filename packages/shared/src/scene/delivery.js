import { Vector3 } from 'three';
import { CONFIG, DEG } from '../config.js';

// How a pitcher throws. It only affects how things look: where the ball goes is
// in ../rules/pitching.js. Posed as a right-hander, for pose() in players.js.

const v = (x, y, z) => new Vector3(x, y, z);
const RELEASE = v(CONFIG.release.x, CONFIG.release.y, CONFIG.release.z);
const GLOVE = v(CONFIG.returnThrow.to.x, CONFIG.returnThrow.to.y, CONFIG.returnThrow.to.z);
const LANDED = v(0.05, 0.1, -16.95); // the front foot

const SET = {
  hips: v(0, 1.17, -18.35), chest: v(0, 1.62, -18.35), turn: -90 * DEG, hipTurn: -90 * DEG, headTilt: 0,
  handL: GLOVE, handR: v(-0.03, 1.47, -18.02), elbowR: v(-0.6, -1, 0),
  footL: v(0.14, 0.25, -18.35), footR: v(-0.14, 0.25, -18.4),
};

// Seconds from the release, and the pose then.
const KEYS = [
  [-1.3, SET],
  // Leg kick, coiled over the back leg.
  [-0.8, {
    hips: v(0, 1.18, -18.38), chest: v(0.03, 1.62, -18.44), turn: -205 * DEG, hipTurn: -192 * DEG, headTilt: 0.3,
    handL: v(-0.28, 1.56, -18.3), handR: v(-0.3, 1.5, -18.36), elbowR: v(-0.3, -1, -0.5),
    footL: v(-0.35, 0.95, -18.2), footR: v(-0.05, 0.25, -18.4),
  }],
  // Driving off the rubber, hands apart.
  [-0.4, {
    hips: v(-0.02, 1.0, -17.95), chest: v(0, 1.43, -18.1), turn: -192 * DEG, hipTurn: -165 * DEG, headTilt: 0.3,
    handL: v(-0.05, 1.5, -17.55), handR: v(-0.05, 1.05, -18.65), elbowR: v(0.2, -0.4, -1),
    footL: v(0.02, 0.3, -17.35), footR: v(-0.05, 0.25, -18.4),
  }],
  // The front foot lands: hips open, shoulders still closed.
  [-0.18, {
    hips: v(0, 0.9, -17.42), chest: v(-0.02, 1.34, -17.6), turn: -180 * DEG, hipTurn: -110 * DEG, headTilt: 0.3,
    handL: v(0, 1.5, -16.98), handR: v(-0.1, 1.75, -18.08), elbowR: v(0, -0.5, -1),
    footL: LANDED, footR: v(-0.08, 0.27, -18.12),
  }],
  // Chest out, arm laid back.
  [-0.08, {
    hips: v(0, 0.9, -17.3), chest: v(-0.03, 1.34, -17.24), turn: -125 * DEG, hipTurn: -85 * DEG, headTilt: 0.5,
    handL: v(0.3, 1.25, -16.95), handR: v(-0.5, 1.5, -17.7), elbowR: v(-1, 0, 0.3),
    footL: LANDED, footR: v(-0.1, 0.25, -17.95),
  }],
  [-0.04, {
    hips: v(0.01, 0.91, -17.22), chest: v(0.02, 1.34, -17.1), turn: -95 * DEG, hipTurn: -80 * DEG, headTilt: 0.7,
    handL: v(0.31, 1.23, -16.9), handR: v(-0.54, 1.64, -17.45), elbowR: v(-1, 0, 0.5),
    footL: LANDED, footR: v(-0.11, 0.25, -17.88),
  }],
  [0, {
    hips: v(0.02, 0.92, -17.15), chest: v(0.06, 1.34, -16.95), turn: -65 * DEG, hipTurn: -76 * DEG, headTilt: 0.8,
    handL: v(0.3, 1.22, -16.85), handR: RELEASE, elbowR: v(-1, 0, 0.6),
    footL: LANDED, footR: v(-0.13, 0.28, -17.8),
  }],
  [0.04, {
    hips: v(0.03, 0.92, -17.1), chest: v(0.11, 1.26, -16.82), turn: -48 * DEG, hipTurn: -73 * DEG, headTilt: 0.8,
    handL: v(0.32, 1.15, -16.78), handR: v(-0.2, 1.45, -16.26), elbowR: v(-1, 0, 0.3),
    footL: LANDED, footR: v(-0.17, 0.34, -17.73),
  }],
  // Bent over the front leg, the arm across the body.
  [0.12, {
    hips: v(0.04, 0.92, -17.0), chest: v(0.14, 1.1, -16.6), turn: -30 * DEG, hipTurn: -68 * DEG, headTilt: 0.8,
    handL: v(0.4, 1.02, -16.68), handR: v(0.35, 0.72, -16.45), elbowR: v(-0.8, -0.2, 0.8),
    footL: LANDED, footR: v(-0.25, 0.5, -17.6),
  }],
  // The back leg swings up and around.
  [0.35, {
    hips: v(0.06, 0.93, -16.9), chest: v(0.18, 1.17, -16.55), turn: -32 * DEG, hipTurn: -50 * DEG, headTilt: 0.7,
    handL: v(0.48, 1.05, -16.65), handR: v(0.4, 0.83, -16.48), elbowR: v(-0.8, -0.3, 0.8),
    footL: LANDED, footR: v(-0.32, 0.78, -17.3),
  }],
  // Ready to field.
  [0.8, {
    hips: v(0.02, 0.93, -16.85), chest: v(0.02, 1.34, -16.68), turn: -88 * DEG, hipTurn: -88 * DEG, headTilt: 0.3,
    handL: v(0.3, 1.1, -16.4), handR: v(-0.28, 1.05, -16.4), elbowR: v(-0.6, -1, 0),
    footL: v(0.2, 0.1, -16.95), footR: v(-0.25, 0.1, -16.85),
  }],
  [1.8, SET],
];

// The slope at each key of a smooth curve through all of them. It carries speed
// through a key, never overshoots one, and stays still between two the same
// (Fritsch and Butland's monotone cubic).
function slopes(values) {
  const steps = values.slice(1).map((value, i) => (value - values[i]) / (KEYS[i + 1][0] - KEYS[i][0]));
  return values.map((_, i) => {
    const before = steps[i - 1];
    const after = steps[i];
    if (before === undefined || after === undefined || before * after <= 0) return 0;
    const h0 = KEYS[i][0] - KEYS[i - 1][0];
    const h1 = KEYS[i + 1][0] - KEYS[i][0];
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / before + (h1 + 2 * h0) / after);
  });
}

function curve(read) {
  const values = KEYS.map(([, pose]) => read(pose));
  const slope = slopes(values);
  return (i, f, seconds) => {
    if (f === 0) return values[i];
    if (f === 1) return values[i + 1];
    const g = 1 - f;
    return values[i] * g * g * (1 + 2 * f) + values[i + 1] * f * f * (3 - 2 * f)
      + seconds * f * g * (slope[i] * g - slope[i + 1] * f);
  };
}

const CURVES = Object.entries(SET).map(([name, value]) => [
  name,
  value.isVector3 ? ['x', 'y', 'z'].map((axis) => curve((pose) => pose[name][axis])) : curve((pose) => pose[name]),
]);

// The pitcher's pose, this many seconds after letting go of the ball (before is negative).
export function deliveryPose(sinceRelease) {
  const t = Math.min(KEYS.at(-1)[0], Math.max(KEYS[0][0], sinceRelease));
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const seconds = KEYS[i + 1][0] - KEYS[i][0];
  const f = (t - KEYS[i][0]) / seconds;
  return Object.fromEntries(CURVES.map(([name, at]) => [
    name,
    Array.isArray(at) ? v(...at.map((axis) => axis(i, f, seconds))) : at(i, f, seconds),
  ]));
}
