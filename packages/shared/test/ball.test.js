import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { ballScale } from '../src/scene/ball.js';

const camera = CONFIG.battingView.pos.z;
const looks = (distance, isHit) => ballScale(distance, isHit) / distance; // size on screen

test('a pitch looks bigger all the way from the hand to the plate', () => {
  let last = 0;
  for (let distance = camera - CONFIG.release.z; distance >= camera; distance -= 0.1) {
    const size = looks(distance, false);
    assert.ok(size > last, `${distance} m`);
    last = size;
  }
  assert.ok(looks(camera, false) > 2.5 * looks(camera - CONFIG.release.z, false));
});

test('a hit stays big enough to follow', () => {
  for (const distance of [20, 60, 130]) assert.ok(Math.abs(looks(distance, true) - looks(8, true)) < 1e-9);
});

test('the ball does not change size when it is hit', () => {
  assert.equal(ballScale(camera, false), ballScale(camera, true));
});
