import * as THREE from 'three';
import { BAT_PROFILE } from '../rules/bat.js';
import { CONFIG, DEG } from '../config.js';
import { swingProgress, swingTurn } from './swing.js';
import { paint } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

// ---- A jointed figure, posed by where its hips, chest, hands and feet are ----

function createFigure(parent, { jersey, trousers, cap, shoes = cap, glove = null }) {
  const material = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
  const skin = material('#b98262');
  const shirt = material(jersey);
  const sleeve = material(jersey);
  const legs = material(trousers);
  const dark = material(cap);
  const shoe = material(shoes);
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
    parts[`upperArm${side}`] = limb(0.06, 0.05, sleeve);
    parts[`foreArm${side}`] = limb(0.047, 0.036, skin);
    parts[`shoulder${side}`] = ball(0.075, sleeve);
    parts[`elbow${side}`] = ball(0.049, skin);
    parts[`hand${side}`] = ball(0.05, side === 'L' && leather ? leather : skin);
    if (side === 'L' && leather) parts.handL.scale.set(2.2, 2.6, 1.6);
    parts[`thigh${side}`] = limb(0.095, 0.07, legs);
    parts[`shin${side}`] = limb(0.07, 0.048, legs);
    parts[`knee${side}`] = ball(0.071, legs);
    parts[`foot${side}`] = ball(0.075, shoe);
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
  function pose({ hips, chest, turn, hipTurn = turn, handL, handR, footL, footR, lookAt }) {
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
      const beside = (joint, r) => joint.clone().addScaledVector(left(hipTurn), r * sign);
      stretch(piping[side][0], beside(knee, 0.093), beside(hip, 0.068));
      stretch(piping[side][1], beside(ankle, 0.068), beside(knee, 0.047));
      const toe = facing(hipTurn);
      parts[`foot${side}`].position.copy(foot).add(v(0, 0.04, 0)).addScaledVector(toe, 0.06);
      parts[`foot${side}`].rotation.y = Math.atan2(toe.x, toe.z);
    }
  }

  // Extras for some uniforms, fixed to the body so they move with it.
  const cuffMaterial = material('#ffffff');
  const cuffs = ['L', 'R'].map((side) => {
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.13, 16), cuffMaterial);
    cuff.position.y = 0.42; // by the elbow
    parts[`upperArm${side}`].add(cuff);
    return cuff;
  });
  // A curved patch across the back. The chest faces local +x.
  const backWidth = 1.5; // radians
  const back = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.186, 0.56, 16, 1, true, 1.5 * Math.PI - backWidth / 2, backWidth),
    new THREE.MeshStandardMaterial({ roughness: 0.75, transparent: true }),
  );
  back.position.y = 0.04;
  parts.torso.add(back);

  // A stripe down the outside of each trouser leg, set in place by pose().
  const pipingMaterial = material('#ffffff');
  const piping = {};
  for (const side of ['L', 'R']) piping[side] = [limb(0.016, 0.016, pipingMaterial), limb(0.016, 0.016, pipingMaterial)];

  // Changes into another uniform (see batter in ../parks/parks.js).
  function wear(uniform) {
    shirt.color.set(uniform.jersey);
    sleeve.color.set(uniform.jersey);
    legs.color.set(uniform.trousers);
    dark.color.set(uniform.cap);
    shoe.color.set(uniform.shoes);
    for (const [mat, count] of [[shirt, 26], [sleeve, 9]]) {
      mat.map?.dispose();
      mat.map = uniform.pinstripes ? pinstripes(uniform, count) : null;
      if (mat.map) mat.color.set('#ffffff'); // the cloth's colour is in the picture
      mat.needsUpdate = true;
    }
    for (const cuff of cuffs) cuff.visible = Boolean(uniform.cuffs);
    if (uniform.cuffs) cuffMaterial.color.set(uniform.cuffs);
    for (const stripe of [...piping.L, ...piping.R]) stripe.visible = Boolean(uniform.piping);
    if (uniform.piping) pipingMaterial.color.set(uniform.piping);
    back.visible = Boolean(uniform.number);
    back.material.map?.dispose();
    back.material.map = uniform.number ? numberPicture(uniform.number) : null;
    back.material.needsUpdate = true;
  }

  // A left-hander is drawn mirrored, so the number has to be turned back.
  function mirrorNumber(mirrored) {
    const { map } = back.material;
    if (!map) return;
    map.repeat.x = mirrored ? -1 : 1;
    map.offset.x = mirrored ? 1 : 0;
  }

  return { pose, wear, mirrorNumber };
}

function pinstripes({ jersey, pinstripes: color }, count) {
  const texture = paint(64, 8, (ctx, w, h) => {
    ctx.fillStyle = jersey;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(28, 0, 8, h);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.x = count;
  return texture;
}

function numberPicture({ text, color, outline = '#ffffff' }) {
  const texture = paint(256, 256, (ctx, w, h) => {
    ctx.font = '800 230px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 22;
    ctx.strokeText(text, w / 2, h / 2 + 8, w - 24);
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, h / 2 + 8, w - 24);
  });
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

// Blends keyframes ([time, pose], sorted by time) at time t.
function blendKeys(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  return mix(a, b, smooth(clamp01((t - t0) / (t1 - t0))));
}

function mix(a, b, f) {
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
const GLOVE = v(CONFIG.returnThrow.to.x, CONFIG.returnThrow.to.y, CONFIG.returnThrow.to.z);
const SET = {
  hips: v(0, 1.17, -18.35), chest: v(0, 1.62, -18.35), turn: -90 * DEG,
  handL: GLOVE, handR: v(-0.03, 1.47, -18.02),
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
  const yaw = -swing.sprayDeg * side * 0.5 * DEG;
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

// The batter during a swing, before the bat goes back. from: the stance it started in.
function swingPose(swing, from, contact, time) {
  const turned = swingTurn(swingProgress(swing, time));
  return turned <= 1 ? mix(from, contact, turned) : mix(contact, FINISH, turned - 1);
}

const BAT_BACK = 0.3; // seconds to take the bat back to the shoulder, at the end of CONFIG.recovery

function createBat(parent) {
  const geometry = new THREE.LatheGeometry(BAT_PROFILE.map(([radius, y]) => new THREE.Vector2(radius, y - HANDS)), 20);
  const bat = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#d9a865', roughness: 0.45 }));
  bat.castShadow = true;
  parent.add(bat);
  return bat;
}

export function createPlayers(scene, firstPark, firstVisitors) {
  const pitcher = new THREE.Group();
  scene.add(pitcher);
  const visitor = createFigure(pitcher, { ...firstVisitors, glove: '#7a4a26' });
  visitor.wear(firstVisitors);
  const batter = new THREE.Group();
  scene.add(batter);
  const { pose: poseBatter, wear, mirrorNumber } = createFigure(batter, firstPark.batter);
  wear(firstPark.batter);
  const bat = createBat(batter);
  const plate = v(0, 1, 0);
  const pitcherHand = RELEASE.clone(); // in the world, so already mirrored

  function updatePitcher(session, time, throws) {
    const side = throws === 'left' ? -1 : 1;
    pitcher.scale.x = side;
    visitor.mirrorNumber(side < 0);
    let t = 0;
    if (session?.phase) {
      const releasedAt = session.releaseTime;
      t = RELEASE_KEY + (time - releasedAt);
    }
    const pose = blendKeys(PITCH_KEYS, Math.max(0, t));
    pitcherHand.copy(pose.handR);
    pitcherHand.x *= side;
    visitor.pose({ ...pose, lookAt: plate });
  }

  function updateBatter(session, time, bats) {
    const side = bats === 'left' ? -1 : 1;
    batter.scale.x = side;
    mirrorNumber(side < 0);
    const swing = session?.batSwing;
    // Waggle the bat while waiting.
    const stanceAt = (t) => ({
      ...LOAD,
      yaw: LOAD.yaw + Math.sin(t * 2.6) * 0.07,
      lift: LOAD.lift + Math.sin(t * 5.2) * 0.04,
      chest: LOAD.chest.clone().add(v(0, Math.sin(t * 2.1) * 0.006, 0)),
    });
    const stance = stanceAt(time);
    let pose = stance;
    if (swing) {
      const { heldUp, full } = CONFIG.recovery;
      const held = swing.stoppedAt !== null;
      const ready = held ? swing.stoppedAt + heldUp : swing.contactAt + full;
      if (time < ready) pose = swingPose(swing, stanceAt(swing.start), contactPose(swing, side), time);
      // Yaw 215 and -150 degrees are nearly the same way round, so a full swing goes on round.
      const back = held ? stance : { ...stance, yaw: stance.yaw + 2 * Math.PI };
      if (time < ready && time > ready - BAT_BACK) pose = blendKeys([[ready - BAT_BACK, pose], [ready, back]], time);
    }
    const direction = batDirection(pose.yaw, pose.lift);
    bat.position.copy(pose.hands);
    bat.quaternion.setFromUnitVectors(UP, direction);
    poseBatter({
      ...pose,
      handL: pose.hands.clone().addScaledVector(direction, -0.05),
      handR: pose.hands.clone().addScaledVector(direction, 0.05),
      lookAt: session?.swingInfo?.hit && time > swing.contactAt ? v(0, 1, -40) : v(-0.3, 1, -18),
    });
  }

  return {
    pitcherHand,
    // The batter plays for the home team.
    dressFor: (park) => wear(park.batter),
    dressVisitors: visitor.wear,
    update(session, time, bats, throws) {
      updatePitcher(session, time, throws);
      updateBatter(session, time, bats);
    },
  };
}
