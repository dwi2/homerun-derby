import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the browser and the tests use the same physics engine', () => {
  const wasm = (path) => readFileSync(new URL(`../node_modules/@dimforge/${path}/rapier_wasm3d_bg.wasm`, import.meta.url));
  assert.ok(wasm('rapier3d').equals(wasm('rapier3d-compat/dist')));
});
