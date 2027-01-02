import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAim } from '../src/scene/aim.js';
import { withinReach } from '../src/rules/bat.js';
import { createCameraRig, homeFov, metresPerPixel } from '../src/scene/camera.js';
import { CONFIG, DEG } from '../src/config.js';
import { createDragBat } from '../src/ui/dragbat.js';
import { createQuality } from '../src/scene/quality.js';

const { pos, fov } = CONFIG.battingView;
const halfWidthAtPlate = (w, h) => pos.z * Math.tan((homeFov(w, h) * DEG) / 2) * (w / h);

test('desktop windows keep the original view', () => {
  for (const [w, h] of [[1280, 720], [1920, 970], [1200, 800], [1024, 768], [2560, 1000]]) assert.equal(homeFov(w, h), fov);
});

test('upright phones see the batter on either side of the plate', () => {
  // The batter's hips are 1 m from the middle of the plate, and the camera leans their way or away.
  for (const [w, h] of [[320, 454], [375, 553], [390, 664], [412, 780], [430, 932]]) {
    assert.ok(halfWidthAtPlate(w, h) - pos.x > 1.15, `${w}x${h}`);
    assert.ok(homeFov(w, h) < 85, `${w}x${h}`);
  }
});

test('phones on their side are zoomed in a little', () => {
  assert.ok(homeFov(844, 340) < fov);
});

test('after a long hit, the camera is back before the pitcher moves', () => {
  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 600);
  const rig = createCameraRig(camera);
  rig.resize(1280, 720);
  const ball = new THREE.Vector3(40, 2, -120);
  const frame = 1 / 60;
  const homer = { phase: 'result', swingInfo: { hit: true }, result: { kind: 'homer' } };
  for (let t = 0; t < 6; t += frame) rig.update(homer, ball, frame, 'right');
  const home = new THREE.Vector3(pos.x, pos.y, pos.z);
  assert.ok(camera.position.distanceTo(home) > 50, 'it followed the ball');
  for (let t = 0; t < CONFIG.timing.cameraReturn; t += frame) rig.update({ phase: 'windup' }, ball, frame, 'right');
  assert.ok(camera.position.distanceTo(home) < 0.3, `${camera.position.distanceTo(home)} m away`);
  assert.ok(Math.abs(camera.fov - fov) < 0.3, `${camera.fov} degrees`);
});

test('a drag moves the bat as far as the finger, whatever its starting point', () => {
  const scale = metresPerPixel(390, 664);
  assert.ok(Math.abs(scale * 390 - 2 * halfWidthAtPlate(390, 664)) < 1e-9);
  const bat = createDragBat();
  const start = bat.pos;
  bat.move(10, 20, 0.01);
  assert.ok(Math.abs(bat.pos.x - start.x - 0.1) < 1e-9);
  assert.ok(Math.abs(bat.pos.y - start.y + 0.2) < 1e-9, 'down the screen is down');
});

test('the bat stays around the zone, and comes straight back from the edge', () => {
  const bat = createDragBat();
  bat.move(9999, 9999, 0.01);
  const edge = bat.pos;
  const { halfWidth, bottom } = CONFIG.zone;
  assert.ok(edge.x > halfWidth && edge.x < 1 && edge.y < bottom && edge.y > 0);
  bat.move(-10, 0, 0.01);
  assert.ok(Math.abs(edge.x - bat.pos.x - 0.1) < 1e-9);
});

test('the mouse can only take the bat where a finger can', (t) => {
  const [width, height] = [1280, 800];
  globalThis.window = { innerWidth: width, innerHeight: height };
  t.after(() => delete globalThis.window);
  const { look } = CONFIG.battingView;
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 600);
  camera.position.set(pos.x, pos.y, pos.z);
  camera.lookAt(look.x, look.y, look.z);
  camera.updateMatrixWorld();
  const { cursorAt } = createAim(new THREE.Scene(), camera);
  for (const [x, y, dx, dy] of [[0, 0, -1, -1], [width, 0, 1, -1], [0, height, -1, 1], [width, height, 1, 1]]) {
    const bat = createDragBat();
    bat.move(9999 * dx, 9999 * dy, 0.01);
    assert.deepEqual(cursorAt(x, y), bat.pos);
  }
  // Inside the limits it goes exactly where the pointer is.
  const spot = new THREE.Vector3(0.1, 0.7, 0).project(camera);
  const at = cursorAt(((spot.x + 1) / 2) * width, ((1 - spot.y) / 2) * height);
  assert.ok(Math.hypot(at.x - 0.1, at.y - 0.7) < 1e-6);
});

test('the bat reaches every pitch, and room to get under it, but no wider', () => {
  const { halfWidth, bottom, top } = CONFIG.zone;
  const { outside } = CONFIG.pitches.aim;
  const wide = halfWidth + outside;
  for (const x of [-wide, wide]) {
    for (const y of [bottom - outside - 0.08, top + outside]) assert.deepEqual(withinReach({ x, y }), { x, y });
    assert.equal(withinReach({ x: x * 3, y: top }).x, x);
  }
});

function runQuality(frame, seconds, steps = 3) {
  const applied = [];
  const quality = createQuality(steps, (level) => applied.push(level));
  for (let t = 0; t < seconds; t += frame) quality.frame(frame);
  return applied;
}

test('slow frames lower the quality one step at a time', () => {
  assert.deepEqual(runQuality(0.06, 3), [1]);
  assert.deepEqual(runQuality(0.06, 60), [1, 2, 3]);
});

test('30 frames a second, or one long pause, changes nothing', () => {
  assert.deepEqual(runQuality(1 / 30, 60), []);
  assert.deepEqual(runQuality(5, 60), []);
});
