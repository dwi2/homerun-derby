import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInput, isSwingEvent } from '../src/ui/input.js';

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

// ---- Fingers ----

function fingers(aims) {
  const target = new EventTarget();
  const log = [];
  const input = createInput(target, {
    aims: () => aims,
    onSwing: (time) => log.push(['swing', time]),
    onRelease: (time) => log.push(['release', time]),
    onDrag: (dx, dy) => log.push(['drag', dx, dy]),
    onMove: () => log.push(['move']),
  }, { x: 0, y: 0 });
  const send = (type, x, y, extra) => {
    const event = new Event(type);
    const fields = { pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y, timeStamp: 5, target: field, ...extra };
    for (const [name, value] of Object.entries(fields)) Object.defineProperty(event, name, { value });
    target.dispatchEvent(event);
  };
  return { log, send, input };
}

test('in Timing mode a finger swings as it lands, and only then', () => {
  const { log, send } = fingers(false);
  send('pointerdown', 10, 10);
  send('pointermove', 20, 20);
  send('pointerup', 20, 20);
  assert.deepEqual(log, [['swing', 5]]);
});

test('in Aim mode a finger drags, and swings as it lifts', () => {
  const { log, send } = fingers(true);
  send('pointerdown', 100, 100);
  send('pointermove', 110, 95);
  send('pointermove', 112, 95);
  send('pointerup', 113, 95, { timeStamp: 9 });
  send('pointermove', 200, 200);
  assert.deepEqual(log, [['drag', 10, -5], ['drag', 2, 0], ['drag', 1, 0], ['release', 9]]);
});

test('a second finger does nothing during a drag', () => {
  const { log, send } = fingers(true);
  send('pointerdown', 100, 100);
  send('pointerdown', 300, 300, { pointerId: 2, isPrimary: false });
  send('pointermove', 310, 300, { pointerId: 2, isPrimary: false });
  send('pointerup', 310, 300, { pointerId: 2, isPrimary: false });
  assert.deepEqual(log, []);
});

test('an interrupted drag never swings', () => {
  const { log, send, input } = fingers(true);
  send('pointerdown', 100, 100);
  send('pointercancel', 100, 100);
  send('pointerup', 100, 100);
  send('pointerdown', 100, 100);
  input.cancelDrag();
  send('pointerup', 100, 100);
  assert.deepEqual(log, []);
});

test('fingers on buttons and menus never swing', () => {
  for (const aims of [true, false]) {
    const { log, send } = fingers(aims);
    send('pointerdown', 1, 1, { target: button });
    send('pointerup', 1, 1, { target: button });
    assert.deepEqual(log, []);
  }
});

test('a mouse still aims by hovering and swings on the press in Aim mode', () => {
  const { log, send } = fingers(true);
  send('pointermove', 5, 5, { pointerType: 'mouse' });
  send('pointerdown', 5, 5, { pointerType: 'mouse' });
  send('pointerup', 5, 5, { pointerType: 'mouse' });
  assert.deepEqual(log, [['move'], ['move'], ['swing', 5]]);
});

// ---- Holding up a swing ----

// counts: whether the swings happen. The game ignores some, such as between pitches.
function holdUps(aims, counts = true) {
  const target = new EventTarget();
  const log = [];
  const swing = (time) => {
    log.push(['swing', time]);
    return counts;
  };
  const input = createInput(target, {
    aims: () => aims,
    onSwing: swing,
    onRelease: swing,
    onHoldUp: (time) => log.push(['holdUp', time]),
    onDrag: () => {},
    onPause: () => {},
  }, { x: 0, y: 0 });
  const send = (type, timeStamp, extra) => {
    const event = new Event(type);
    const fields = { pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: 0, target: field, timeStamp, ...extra };
    for (const [name, value] of Object.entries(fields)) Object.defineProperty(event, name, { value });
    target.dispatchEvent(event);
  };
  return { log, send, input };
}
const touch = { pointerType: 'touch' };
const space = { code: 'Space', repeat: false };

test('letting go of the mouse, Space or a Timing touch holds up the swing', () => {
  for (const [aims, down, up, extra] of [
    [false, 'pointerdown', 'pointerup', {}],
    [true, 'pointerdown', 'pointerup', {}],
    [false, 'keydown', 'keyup', space],
    [false, 'pointerdown', 'pointerup', touch],
  ]) {
    const { log, send } = holdUps(aims);
    send(down, 5, extra);
    send(up, 9, extra);
    send(up, 12, extra);
    assert.deepEqual(log, [['swing', 5], ['holdUp', 9]]);
  }
});

test('in Aim mode a finger holds up by touching again, and lifting it is not another hold', () => {
  const { log, send } = holdUps(true);
  send('pointerdown', 1, touch);
  send('pointerup', 5, touch);
  send('pointerdown', 9, { ...touch, pointerId: 2 });
  assert.deepEqual(log, [['swing', 5], ['holdUp', 9]]);
  send('pointerup', 20, { ...touch, pointerId: 2 });
  assert.deepEqual(log.at(-1), ['swing', 20], 'it was dragging the bat');
});

test('only what started the swing holds it up', () => {
  const { log, send } = holdUps(false);
  send('pointerdown', 5);
  send('keyup', 6, space);
  send('pointerup', 7, { ...touch, pointerId: 2 });
  assert.deepEqual(log, [['swing', 5]]);

  const ignored = holdUps(false, false);
  ignored.send('pointerdown', 5);
  ignored.send('pointerup', 6);
  assert.deepEqual(ignored.log, [['swing', 5]], 'no swing to hold up');
});

test('an interrupted press is a full swing', () => {
  const cancelled = holdUps(false);
  cancelled.send('pointerdown', 5, touch);
  cancelled.send('pointercancel', 6, touch);
  cancelled.send('pointerup', 7, touch);
  assert.deepEqual(cancelled.log, [['swing', 5]]);

  const paused = holdUps(false);
  paused.send('keydown', 5, space);
  paused.input.cancelDrag();
  paused.send('keyup', 6, space);
  assert.deepEqual(paused.log, [['swing', 5]]);
});

test('a lift says whether it was a quick tap, not a drag', () => {
  const taps = [];
  const target = new EventTarget();
  createInput(target, { aims: () => true, onRelease: (_time, tapped) => taps.push(tapped) , onDrag: () => {} }, { x: 0, y: 0 });
  const send = (type, timeStamp, clientX) => {
    const event = new Event(type);
    const fields = { ...touch, pointerId: 1, clientX, clientY: 0, target: field, timeStamp };
    for (const [name, value] of Object.entries(fields)) Object.defineProperty(event, name, { value });
    target.dispatchEvent(event);
  };
  const press = (seconds, ...xs) => {
    send('pointerdown', 0, 0);
    for (const x of xs) send('pointermove', 1, x);
    send('pointerup', seconds * 1000, xs.at(-1) ?? 0);
  };
  press(0.1);
  press(0.1, 4);
  press(0.1, 40);
  press(0.1, 40, 0);
  press(0.6);
  assert.deepEqual(taps, [true, true, false, false, false]);
});
