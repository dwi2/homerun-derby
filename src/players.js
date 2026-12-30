import * as THREE from 'three';
import { BAT_PROFILE } from './bat.js';
import { CONFIG, DEG } from './config.js';

const UP = new THREE.Vector3(0, 1, 0);
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

// ---- A jointed figure, posed by where its hips, chest, hands and feet are ----

function createFigure(parent, { jersey, trousers, cap, glove = null }) {
  const material = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
  const skin = material('#b98262');
  const shirt = material(jersey);
  const legs = material(trousers);
  const dark = material(cap);
  const leather = glove && material(glove);
  const group = new THREE.Group();
  parent.add(group);

  // Capsules one unit long, stretched between joints.
  const limb = (r1, r2, mat) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, 1, 16), mat);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const ball = (r, mat) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  const parts = {
    torso: limb(0.15, 0.2, shirt), hips: ball(0.155, legs), chest: ball(0.2, shirt), belt: ball(0.16, material('#1b1b1f')), neck: limb(0.055, 0.055, skin),
    head: ball(0.115, skin), cap: ball(0.124, dark), brim: ball(0.1, dark),
  };
  // Bodies are wider across (local z) than deep (local x).
  parts.hips.scale.set(0.85, 0.8, 1.05);
  parts.belt.scale.set(0.86, 0.22, 1.06);
  parts.chest.scale.set(0.72, 0.7, 1.12);
  parts.cap.scale.y = 0.75;
  parts.brim.scale.set(1, 0.12, 1);
  for (const side of ['L', 'R']) {
    parts[`upperArm${side}`] = limb(0.06, 0.05, shirt);
    parts[`foreArm${side}`] = limb(0.047, 0.036, skin);
    parts[`shoulder${side}`] = ball(0.075, shirt);
    parts[`elbow${side}`] = ball(0.049, skin);
    parts[`hand${side}`] = ball(0.05, side === 'L' && leather ? leather : skin);
    if (side === 'L' && leather) parts.handL.scale.set(2.2, 2.6, 1.6);
    parts[`thigh${side}`] = limb(0.095, 0.07, legs);
    parts[`shin${side}`] = limb(0.07, 0.048, legs);
    parts[`knee${side}`] = ball(0.071, legs);
    parts[`foot${side}`] = ball(0.075, dark);
    parts[`foot${side}`].scale.set(1, 0.6, 1.8);
  }

  const direction = new THREE.Vector3();
  function stretch(mesh, a, b) {
    direction.subVectors(b, a);
    const length = direction.length() || 1e-4;
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    mesh.scale.y = length;
    mesh.quaternion.setFromUnitVectors(UP, direction.divideScalar(length));
  }

  const yaw = new THREE.Quaternion();
  function face(mesh, angle) {
    mesh.quaternion.multiply(yaw.setFromAxisAngle(UP, angle));
  }

  // Middle joint of a two-bone limb, bent toward `hint`.
  function bend(a, b, upper, lower, hint) {
    const axis = b.clone().sub(a);
    const reach = Math.min(axis.length(), (upper + lower) * 0.999);
    axis.normalize();
    const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
    const out = hint.clone().addScaledVector(axis, -hint.dot(axis)).normalize();
    return a.clone().addScaledVector(axis, along).addScaledVector(out, Math.sqrt(Math.max(0, upper * upper - along * along)));
  }

  // turn: which way the chest faces. 0 is +x, 90 degrees is -z (centre field).
  return function pose({ hips, chest, turn, hipTurn = turn, handL, handR, footL, footR, lookAt }) {
    const facing = (angle) => v(Math.cos(angle), 0, -Math.sin(angle));
    const left = (angle) => v(-Math.sin(angle), 0, -Math.cos(angle));
    const forward = facing(turn);

    parts.hips.position.copy(hips);
    parts.chest.position.copy(chest);
    stretch(parts.torso, hips, chest);
    face(parts.torso, turn);
    parts.torso.scale.x = 0.72;
    parts.torso.scale.z = 1.02;
    parts.chest.rotation.y = turn;
    parts.hips.rotation.y = hipTurn;
    parts.belt.position.copy(hips).lerp(chest, 0.22);
    parts.belt.quaternion.copy(parts.torso.quaternion); // stays round the waist when bending
    const headPos = chest.clone().add(v(0, 0.32, 0)).addScaledVector(forward, 0.03);
    stretch(parts.neck, chest, headPos);
    parts.head.position.copy(headPos);
    const gaze = lookAt.clone().sub(headPos).setY(0).normalize();
    parts.cap.position.copy(headPos).add(v(0, 0.045, 0));
    parts.brim.position.copy(headPos).add(v(0, 0.05, 0)).addScaledVector(gaze, 0.1);

    for (const [side, sign, hand, foot] of [['L', 1, handL, footL], ['R', -1, handR, footR]]) {
      const shoulder = chest.clone().addScaledVector(left(turn), 0.2 * sign).add(v(0, 0.05, 0));
      const elbowHint = left(turn).multiplyScalar(0.6 * sign).add(v(0, -1, 0));
      const elbow = bend(shoulder, hand, 0.3, 0.28, elbowHint);
      parts[`shoulder${side}`].position.copy(shoulder);
      parts[`elbow${side}`].position.copy(elbow);
      parts[`hand${side}`].position.copy(hand);
      stretch(parts[`upperArm${side}`], shoulder, elbow);
      stretch(parts[`foreArm${side}`], elbow, hand);

      const hip = hips.clone().addScaledVector(left(hipTurn), 0.1 * sign);
      const ankle = foot.clone().add(v(0, 0.08, 0));
      const knee = bend(hip, ankle, 0.46, 0.46, facing(hipTurn).add(v(0, 0.2, 0)));
      parts[`knee${side}`].position.copy(knee);
      stretch(parts[`thigh${side}`], knee, hip);
      stretch(parts[`shin${side}`], ankle, knee);
      const toe = facing(hipTurn);
      parts[`foot${side}`].position.copy(foot).add(v(0, 0.04, 0)).addScaledVector(toe, 0.06);
      parts[`foot${side}`].rotation.y = Math.atan2(toe.x, toe.z);
    }
  };
}

// Blends keyframes ([time, pose], sorted by time) at time t.
function blendKeys(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  const f = smooth(clamp01((t - t0) / (t1 - t0)));
  const out = {};
  for (const name of Object.keys(a)) {
    out[name] = a[name].isVector3 ? a[name].clone().lerp(b[name], f) : a[name] + (b[name] - a[name]) * f;
  }
  return out;
}

// ---- Pitcher ----
// Posed as a right-hander. A left-hander is the same pitcher mirrored.

const RELEASE_KEY = 1.6; // when the ball leaves the hand in the keyframes below
const RELEASE = v(CONFIG.release.x, CONFIG.release.y, CONFIG.release.z);
const SET = {
  hips: v(0, 1.17, -18.35), chest: v(0, 1.62, -18.35), turn: -90 * DEG,
  handL: v(0.05, 1.5, -18.02), handR: v(-0.03, 1.47, -18.02),
  footL: v(0.14, 0.25, -18.35), footR: v(-0.14, 0.25, -18.4),
};
const PITCH_KEYS = [
  [0, SET],
  [0.35, SET],
  [0.85, { ...SET, turn: -170 * DEG, footL: v(0.02, 1.0, -18.1), handL: v(-0.2, 1.6, -18.1), handR: v(-0.24, 1.55, -18.14) }],
  [1.3, {
    hips: v(-0.02, 1.02, -17.75), chest: v(-0.03, 1.45, -17.85), turn: -165 * DEG,
    handL: v(0.0, 1.6, -17.25), handR: v(-0.2, 1.75, -18.4), footL: v(0.05, 0.12, -16.95), footR: v(-0.1, 0.25, -18.4),
  }],
  [RELEASE_KEY, {
    hips: v(0, 0.95, -17.25), chest: v(-0.08, 1.38, -17.05), turn: -80 * DEG,
    handL: v(0.2, 1.2, -16.95), handR: RELEASE, footL: v(0.05, 0.1, -16.95), footR: v(-0.12, 0.27, -18.3),
  }],
  [1.9, {
    hips: v(0.02, 0.95, -17.05), chest: v(0.12, 1.25, -16.7), turn: -45 * DEG,
    handL: v(0.4, 1.15, -16.75), handR: v(0.4, 0.75, -16.5), footL: v(0.05, 0.1, -16.95), footR: v(-0.3, 0.5, -17.6),
  }],
  [2.4, {
    hips: v(0, 1.0, -17.0), chest: v(0, 1.45, -16.9), turn: -90 * DEG,
    handL: v(0.3, 1.2, -16.6), handR: v(-0.3, 1.1, -16.6), footL: v(0.22, 0.1, -16.95), footR: v(-0.25, 0.1, -16.95),
  }],
  [3.4, SET],
];

// ---- Batter ----
// Posed as a right-hander. A left-hander is the same batter mirrored across the plate.

const HANDS = 0.1; // from the knob
const SWEET_SPOT = CONFIG.bat.length - CONFIG.bat.sweetSpotFromEnd - HANDS; // from the hands
const FOLLOW_THROUGH = 0.32;

// yaw: 0 points the bat across the plate, 90 degrees points it at the pitcher.
const batDirection = (yaw, lift) => v(Math.cos(yaw) * Math.cos(lift), Math.sin(lift), -Math.sin(yaw) * Math.cos(lift));

const LOAD = {
  hips: v(-1.0, 0.92, 0.12), chest: v(-0.98, 1.36, 0.14), turn: -12 * DEG, hipTurn: 0,
  hands: v(-0.86, 1.46, 0.42), yaw: -150 * DEG, lift: 58 * DEG, footL: v(-0.95, 0, -0.28), footR: v(-0.95, 0, 0.45),
};
const FINISH = {
  hips: v(-0.97, 0.92, 0.0), chest: v(-1.0, 1.38, 0.06), turn: 100 * DEG, hipTurn: 85 * DEG,
  hands: v(-1.2, 1.55, -0.2), yaw: 215 * DEG, lift: 25 * DEG, footL: v(-0.95, 0, -0.42), footR: v(-0.95, 0.07, 0.4),
};

function contactPose(swing, side) {
  // An early swing meets the ball with the bat turned further round.
  const yaw = (swing.hit ? -swing.hit.sprayDeg * side * 0.5 : 0) * DEG;
  const lift = -swing.lean;
  const sweetSpot = v(swing.batAt.x * side, swing.batAt.y, 0);
  const hands = sweetSpot.addScaledVector(batDirection(yaw, lift), -SWEET_SPOT);
  // Bend over the plate for pitches that are low or far away.
  const chestX = Math.min(-0.72, Math.max(-0.98, hands.x - 0.4));
  return {
    hips: v(-0.97, 0.9, 0.04), chest: v(chestX, 1.34 - swing.lean * 0.18, 0.08), turn: 55 * DEG, hipTurn: 65 * DEG,
    hands,
    yaw, lift, footL: v(-0.95, 0, -0.42), footR: v(-0.95, 0.05, 0.42),
  };
}

function createBat(parent) {
  const geometry = new THREE.LatheGeometry(BAT_PROFILE.map(([radius, y]) => new THREE.Vector2(radius, y - HANDS)), 20);
  const bat = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#d9a865', roughness: 0.45 }));
  bat.castShadow = true;
  parent.add(bat);
  return bat;
}

export function createPlayers(scene) {
  const pitcher = new THREE.Group();
  scene.add(pitcher);
  const posePitcher = createFigure(pitcher, { jersey: '#c8453b', trousers: '#dcdcd6', cap: '#7f1f1b', glove: '#7a4a26' });
  const batter = new THREE.Group();
  scene.add(batter);
  const poseBatter = createFigure(batter, { jersey: '#f2f2ee', trousers: '#e6e6e0', cap: '#1d3b73' });
  const bat = createBat(batter);
  const plate = v(0, 1, 0);
  const pitcherHand = RELEASE.clone(); // in the world, so already mirrored

  function updatePitcher(session, time, throws) {
    const side = throws === 'left' ? -1 : 1;
    pitcher.scale.x = side;
    let t = 0;
    if (session?.phase) {
      const releasedAt = session.releaseTime;
      t = RELEASE_KEY + (time - releasedAt);
    }
    const pose = blendKeys(PITCH_KEYS, Math.max(0, t));
    pitcherHand.copy(pose.handR);
    pitcherHand.x *= side;
    posePitcher({ ...pose, lookAt: plate });
  }

  function updateBatter(session, time, bats) {
    const side = bats === 'left' ? -1 : 1;
    batter.scale.x = side;
    const swing = session?.swingInfo;
    // Waggle the bat while waiting.
    const stance = {
      ...LOAD,
      yaw: LOAD.yaw + Math.sin(time * 2.6) * 0.07,
      lift: LOAD.lift + Math.sin(time * 5.2) * 0.04,
      chest: LOAD.chest.clone().add(v(0, Math.sin(time * 2.1) * 0.006, 0)),
    };
    let pose = stance;
    const resetAt = swing ? swing.contactAt + 1.1 : Infinity;
    if (swing && time > resetAt) {
      // Walk the bat back to the shoulder. Yaw 215 and -150 degrees are nearly the same way round.
      pose = blendKeys([[resetAt, FINISH], [resetAt + 0.5, { ...stance, yaw: stance.yaw + 2 * Math.PI }]], time);
    } else if (swing) {
      const contact = contactPose(swing, side);
      pose = blendKeys(
        [[swing.start, LOAD], [swing.contactAt, contact], [swing.contactAt + FOLLOW_THROUGH, FINISH]],
        time,
      );
      // Speed up into the ball instead of easing to a stop at contact.
      const intoBall = clamp01((time - swing.start) / Math.max(0.01, swing.contactAt - swing.start));
      const past = clamp01((time - swing.contactAt) / FOLLOW_THROUGH);
      const [from, to, f] = past > 0 ? [contact, FINISH, 1 - (1 - past) ** 2.2] : [LOAD, contact, intoBall ** 1.8];
      pose.yaw = from.yaw + (to.yaw - from.yaw) * f;
      pose.lift = from.lift + (to.lift - from.lift) * f;
      pose.hands = from.hands.clone().lerp(to.hands, f);
    }
    const direction = batDirection(pose.yaw, pose.lift);
    bat.position.copy(pose.hands);
    bat.quaternion.setFromUnitVectors(UP, direction);
    poseBatter({
      ...pose,
      handL: pose.hands.clone().addScaledVector(direction, -0.05),
      handR: pose.hands.clone().addScaledVector(direction, 0.05),
      lookAt: swing?.hit && time > swing.contactAt ? v(0, 1, -40) : v(-0.3, 1, -18),
    });
  }

  return {
    pitcherHand,
    update(session, time, bats, throws) {
      updatePitcher(session, time, throws);
      updateBatter(session, time, bats);
    },
  };
}
