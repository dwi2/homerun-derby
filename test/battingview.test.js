import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, DEG, RPM } from '../src/config.js';
import { stepFlight } from '../src/aero.js';
import { standsPoint, wallSegments } from '../src/ballpark.js';
import { solveRelease } from '../src/pitching.js';

const { pos: view } = CONFIG.battingView;

function pitchPath(type, target, speedMph) {
  const rpm = CONFIG.pitchSpin[type];
  const spin = { x: rpm.x * RPM, y: rpm.y * RPM, z: rpm.z * RPM };
  let state = solveRelease({ speedMph, spin, target: { ...target, z: 0 } });
  const path = [state.pos];
  while (state.pos.z < 0) {
    state = stepFlight(state, CONFIG.step);
    path.push(state.pos);
  }
  return path;
}

// Where the line from the camera through the ball reaches a distance downfield.
function behind(camera, ball, z) {
  const f = (z - camera.z) / (ball.z - camera.z);
  return { x: camera.x + f * (ball.x - camera.x), y: camera.y + f * (ball.y - camera.y) };
}

test("above the wall, every pitch is seen against the batter's eye", () => {
  const eye = wallSegments().filter((s) => s.battersEye);
  const ends = eye.flatMap((s) => [s.a, s.b]);
  const edge = Math.max(...ends.map((c) => standsPoint(c, 0).x));
  const front = Math.max(...ends.map((c) => standsPoint(c, 0).z));
  const back = standsPoint(ends.find((c) => c.x === 0), 1);
  const { halfWidth, bottom, top } = CONFIG.zone;
  let checked = 0;

  for (const [mode, { speedMph, breaking, outside }] of Object.entries(CONFIG.pitches)) {
    for (const type of ['fastball', ...breaking]) {
      for (const level of Object.values(CONFIG.difficulty)) {
        for (const mph of speedMph) {
          for (const x of [-halfWidth - outside, halfWidth + outside]) {
            for (const y of [bottom - outside, top + outside]) {
              for (const ball of pitchPath(type, { x, y }, mph * level.pitchSpeed)) {
                for (const side of [-1, 1]) {
                  const camera = { ...view, x: side * view.x };
                  if (behind(camera, ball, front).y < CONFIG.fence.height) continue;
                  checked++;
                  const label = `${mode} ${type} to ${x}, ${y}, ball at z ${ball.z}`;
                  assert.ok(Math.abs(behind(camera, ball, front).x) < edge, `beside it: ${label}`);
                  assert.ok(behind(camera, ball, back.z).y < back.y, `above it: ${label}`);
                }
              }
            }
          }
        }
      }
    }
  }
  assert.ok(checked > 0);
});

test('a curve visibly rises before it dives', () => {
  const path = pitchPath('curve', { x: 0, y: 0.775 }, 69);
  const rise = (height) => {
    const angles = path.map((p) => Math.atan2(p.y - height, view.z - p.z) / DEG);
    return Math.max(...angles) - angles[0];
  };
  assert.ok(rise(view.y) > 2 * rise(1.95), `${rise(view.y)} degrees, was ${rise(1.95)}`);
});
