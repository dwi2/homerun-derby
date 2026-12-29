import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInput, isSwingEvent } from '../src/input.js';

const field = { closest: () => null };
const button = { closest: (selector) => (selector.includes('button') ? {} : null) };
const press = (extra) => ({ type: 'pointerdown', button: 0, isPrimary: true, target: field, ...extra });
const key = (extra) => ({ type: 'keydown', code: 'Space', repeat: false, target: field, ...extra });

test('left click and Space swing', () => {
  assert.equal(isSwingEvent(press()), true);
  assert.equal(isSwingEvent(key()), true);
});

test('other buttons, other keys and held Space do not', () => {
  assert.equal(isSwingEvent(press({ button: 2 })), false);
  assert.equal(isSwingEvent(key({ code: 'KeyA' })), false);
  assert.equal(isSwingEvent(key({ repeat: true })), false);
});

test('using a menu button never swings', () => {
  assert.equal(isSwingEvent(press({ target: button })), false);
  assert.equal(isSwingEvent(key({ target: button })), false);
});

test('Space before the mouse has moved swings at the starting cursor position', () => {
  const target = new EventTarget();
  const swings = [];
  createInput(target, { onSwing: (_time, x, y) => swings.push([x, y]) }, { x: 640, y: 600 });
  target.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Space', repeat: false }));
  assert.deepEqual(swings, [[640, 600]]);
});
