import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, DEG } from '../src/config.js';
import { batLean } from '../src/rules/bat.js';
import { HANDS, batDirection, battingPose } from '../src/scene/batting.js';
import { ARM, LEG, hipJoint, shoulderJoint } from '../src/scene/joints.js';

const RELEASE = 20;
const ARRIVAL = 20.45;
const middle = { x: 0, y: 0.78 };
function swingAt({ batAt = middle, toContact = 0.15, held = null, sprayDeg = 0, start = ARRIVAL - toContact, bats = 'right' } = {}) {
  return {
    start, contactAt: start + toContact, batAt, lean: batLean(batAt, bats), sprayDeg,
    stoppedAt: held === null ? null : start + held, checked: held !== null && held < CONFIG.checkSwing.halfway,
  };
}
const during = (batSwing) => ({ phase: 'pitch', releaseTime: RELEASE, arrivalTime: ARRIVAL, batSwing });
// What a player sees at a time: there is no swing until it starts.
const seenAt = (swing, t) => battingPose(during(swing && t >= swing.start ? swing : null), t, 1);
const poseAt = (swing, seconds, side = 1) => battingPose(during(swing), swing.start + seconds, side);
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const pointing = ({ yaw, lift }) => batDirection(yaw, lift);

test('the sweet spot meets the ball at contact, wherever it is', () => {
  const fromHands = CONFIG.bat.length - CONFIG.bat.sweetSpotFromEnd - HANDS;
  for (const bats of ['right', 'left']) {
    const side = bats === 'left' ? -1 : 1;
    for (const batAt of [middle, { x: 0.3, y: 0.4 }, { x: -0.3, y: 1.2 }]) {
      for (const toContact of [0.06, 0.15, 0.28]) {
        const swing = swingAt({ batAt, toContact, bats, sprayDeg: 20 });
        const pose = poseAt(swing, toContact, side);
        const sweetSpot = pose.hands.clone().addScaledVector(pointing(pose), fromHands);
        assert.ok(apart(sweetSpot, { x: batAt.x * side, y: batAt.y, z: 0 }) < 1e-6);
      }
    }
  }
});

test('the hips lead, then the shoulders, then the bat', () => {
  const [start, now, contact] = [0, 0.08, 0.15].map((t) => poseAt(swingAt(), t));
  const share = (name) => (now[name] - start[name]) / (contact[name] - start[name]);
  assert.ok(share('hipTurn') > share('turn') + 0.15);
  assert.ok(share('turn') > share('yaw') + 0.1);
});

test('the bat is at its fastest around contact', () => {
  const dt = 0.002;
  const speed = (t) => (poseAt(swingAt(), t + dt).yaw - poseAt(swingAt(), t - dt).yaw) / (2 * dt);
  assert.ok(speed(0.15) > 1700 * DEG, `${speed(0.15) / DEG} degrees a second`);
  for (const t of [0.03, 0.08, 0.25, 0.35]) assert.ok(speed(0.15) > speed(t), `${t}`);
});

test('the bat has clearly moved after one frame', () => {
  const moved = pointing(poseAt(swingAt(), 0)).angleTo(pointing(poseAt(swingAt(), 1 / 60)));
  assert.ok(moved > 5 * DEG, `${moved / DEG} degrees`);
});

test('a check swing stops with the bat short of the plate', () => {
  for (const held of [0.02, 0.06, 0.099]) assert.ok(poseAt(swingAt({ held }), 0.3).yaw < -10 * DEG, `${held}`);
});

test('the batter loads for a pitch, and settles again if there is no swing', () => {
  const at = (t) => battingPose(during(null), t, 1);
  const waiting = at(RELEASE - 1);
  assert.ok(at(RELEASE - 0.25).footL.y > 0.1, 'front foot up');
  assert.ok(at(RELEASE + 0.2).turn < waiting.turn - 10 * DEG, 'coiled');
  assert.ok(apart(at(ARRIVAL + 0.6).footL, waiting.footL) < 1e-9);
  assert.ok(battingPose(null, 0, 1).hands, 'there is a batter before the first round');
});

test('nothing jumps, before, during or after a swing', () => {
  const dt = 0.001;
  const swings = [null, swingAt(), swingAt({ held: 0.06 }), swingAt({ held: 0.12 }), swingAt({ toContact: 0.28 }), swingAt({ start: RELEASE - 0.5 })];
  for (const swing of swings) {
    for (let t = RELEASE - 1; t < ARRIVAL + 1.2; t += dt) {
      const [a, b] = [seenAt(swing, t), seenAt(swing, t + dt)];
      for (const name of ['hips', 'chest', 'hands', 'footL', 'footR']) assert.ok(apart(a[name], b[name]) < 0.03, `${name} at ${t}`);
      assert.ok(pointing(a).angleTo(pointing(b)) < 4 * DEG, `bat at ${t}`);
    }
  }
});

test('no arm or leg is stretched, for a pitch in the zone', () => {
  const { halfWidth, bottom, top } = CONFIG.zone;
  for (const x of [-halfWidth, 0, halfWidth]) {
    for (const y of [bottom, middle.y, top]) {
      const swing = swingAt({ batAt: { x, y } });
      for (let t = RELEASE - 1; t < ARRIVAL + 1; t += 0.005) {
        const pose = seenAt(swing, t);
        for (const [side, sign, along] of [['L', 1, -0.05], ['R', -1, 0.05]]) {
          const hand = pose.hands.clone().addScaledVector(pointing(pose), along);
          const arm = apart(shoulderJoint(pose.chest, pose.turn, sign), hand);
          const ankle = pose[`foot${side}`].clone();
          ankle.y += LEG.ankle;
          const leg = apart(hipJoint(pose.hips, pose.hipTurn, sign), ankle);
          const label = `${side} at ${(t - swing.start).toFixed(3)} for ${x}, ${y}`;
          assert.ok(arm <= ARM.upper + ARM.lower + 0.03, `arm ${label}: ${arm}`);
          assert.ok(leg <= LEG.upper + LEG.lower + 0.005, `leg ${label}: ${leg}`);
        }
      }
    }
  }
});
