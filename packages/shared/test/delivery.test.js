import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, DEG } from '../src/config.js';
import { deliveryPose } from '../src/scene/delivery.js';
import { ARM, LEG, hipJoint, shoulderJoint } from '../src/scene/joints.js';

const LANDING = -0.18; // when the front foot comes down
const RESET = 1.8; // back in the set position
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const handSpeed = (t, dt = 0.001) => apart(deliveryPose(t + dt).handR, deliveryPose(t - dt).handR) / (2 * dt);

test('the hand is where the ball is released, as it is released', () => {
  assert.ok(apart(deliveryPose(0).handR, CONFIG.release) < 1e-9);
});

test('the hand is whipping toward the plate at the release', () => {
  const dt = 0.001;
  const toPlate = (deliveryPose(dt).handR.z - deliveryPose(-dt).handR.z) / (2 * dt);
  assert.ok(toPlate >= 12, `${toPlate} m/s`);
  assert.ok(handSpeed(0) >= handSpeed(-0.1));
});

test('the hips open before the shoulders', () => {
  const { turn, hipTurn } = deliveryPose(LANDING);
  assert.ok(hipTurn - turn > 45 * DEG);
});

test('the front foot stays planted from landing until after the release', () => {
  const landed = deliveryPose(LANDING).footL;
  for (let t = LANDING; t < 0.3; t += 0.01) assert.ok(apart(deliveryPose(t).footL, landed) < 1e-9, `${t}`);
});

test('no arm or leg is stretched', () => {
  for (let t = -1.6; t < RESET; t += 0.005) {
    const pose = deliveryPose(t);
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const arm = apart(shoulderJoint(pose.chest, pose.turn, sign), pose[`hand${side}`]);
      const foot = pose[`foot${side}`];
      const leg = apart(hipJoint(pose.hips, pose.hipTurn, sign), { ...foot, x: foot.x, y: foot.y + LEG.ankle, z: foot.z });
      assert.ok(arm <= ARM.upper + ARM.lower + 0.005, `arm ${side} ${arm} at ${t}`);
      assert.ok(leg <= LEG.upper + LEG.lower + 0.005, `leg ${side} ${leg} at ${t}`);
    }
    const back = apart(pose.hips, pose.chest);
    assert.ok(back > 0.38 && back < 0.52, `back ${back} at ${t}`);
  }
});

test('nothing jumps, and it starts and ends in the set position', () => {
  const dt = 0.001;
  for (let t = -1.6; t < RESET + 0.1; t += dt) {
    const [a, b] = [deliveryPose(t), deliveryPose(t + dt)];
    for (const name of ['hips', 'chest', 'handL', 'handR', 'footL', 'footR']) {
      assert.ok(apart(a[name], b[name]) < 0.03, `${name} at ${t}`);
    }
  }
  const set = deliveryPose(-Infinity);
  assert.deepEqual(deliveryPose(-CONFIG.timing.windup), set);
  assert.deepEqual(deliveryPose(RESET), set);
  assert.deepEqual(deliveryPose(60), set);
  assert.ok(apart(set.handL, CONFIG.returnThrow.to) < 1e-9, 'the glove is up for the throw back');
});
