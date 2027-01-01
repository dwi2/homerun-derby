import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../src/ui/storage.js';

function memory(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, value) => data.set(k, String(value)), data };
}
const round = (extra) => ({ mode: 'timing', difficulty: 'normal', homers: 3, longestFt: 410, ...extra });
const none = { homers: 0, longestFt: 0 };

test('a new best is saved and survives a reload', () => {
  const store = memory();
  assert.equal(createStorage(() => store).saveRound(round()), true);
  assert.deepEqual(createStorage(() => store).getBest('timing', 'normal'), { homers: 3, longestFt: 410 });
});

test('each mode and difficulty has its own best', () => {
  const store = memory();
  const storage = createStorage(() => store);
  storage.saveRound(round());
  assert.deepEqual(storage.getBest('aim', 'normal'), none);
  assert.deepEqual(storage.getBest('timing', 'hard'), none);
});

test('more homers wins, and a tie goes to the longer homer', () => {
  const store = memory();
  const storage = createStorage(() => store);
  storage.saveRound(round());
  assert.equal(storage.saveRound(round({ homers: 2, longestFt: 480 })), false);
  assert.equal(storage.saveRound(round({ longestFt: 410 })), false);
  assert.equal(storage.saveRound(round({ longestFt: 430 })), true);
  assert.equal(storage.saveRound(round({ homers: 4, longestFt: 380 })), true);
  assert.deepEqual(storage.getBest('timing', 'normal'), { homers: 4, longestFt: 380 });
});

test('a round without homers is never a best', () => {
  const store = memory();
  assert.equal(createStorage(() => store).saveRound(round({ homers: 0, longestFt: 0 })), false);
});

test('damaged saves count as no best', () => {
  const store = memory();
  createStorage(() => store).saveRound(round());
  const [key] = store.data.keys();
  for (const bad of ['{oops', 'null', '5', '{"timing-normal":{"homers":"x"}}', '{"timing-normal":null}']) {
    const storage = createStorage(() => memory({ [key]: bad }));
    assert.deepEqual(storage.getBest('timing', 'normal'), none, bad);
    assert.equal(storage.saveRound(round()), true, bad);
  }
});

test('blocked storage never breaks the game, and bests last for the visit', () => {
  const fail = () => { throw new Error('blocked'); };
  for (const backend of [fail, () => ({ getItem: fail, setItem: fail })]) {
    const storage = createStorage(backend);
    assert.deepEqual(storage.getBest('timing', 'normal'), none);
    assert.equal(storage.saveRound(round()), true);
    assert.equal(storage.getBest('timing', 'normal').homers, 3);
  }
});

test('each stadium has its own best, and scores from before the choice belong to Derby Park', () => {
  const store = memory({ 'homerun-derby-bests': '{"timing-normal":{"homers":5,"longestFt":440}}' });
  const storage = createStorage(() => store);
  assert.equal(storage.getBest('timing', 'normal', 'derby').homers, 5);
  assert.deepEqual(storage.getBest('timing', 'normal', 'xinzhuang'), none);
  assert.equal(storage.saveRound(round({ park: 'xinzhuang' })), true);
  assert.equal(storage.getBest('timing', 'normal', 'xinzhuang').homers, 3);
  assert.equal(storage.getBest('timing', 'normal', 'derby').homers, 5);
});

test('an unlocked stadium stays unlocked after a reload, and is only new once', () => {
  const store = memory();
  const storage = createStorage(() => store);
  assert.equal(storage.isUnlocked('es-con'), false);
  assert.equal(storage.unlock('es-con'), true);
  assert.equal(storage.unlock('es-con'), false);
  const reloaded = createStorage(() => store);
  assert.equal(reloaded.isUnlocked('es-con'), true);
  assert.equal(reloaded.unlock('es-con'), false);
  assert.deepEqual(reloaded.getBest('timing', 'normal'), none);
});

test('damaged or blocked storage never breaks unlocking', () => {
  for (const bad of ['{oops', 'null', '5', '{}', '"es-con"', '[null, 3]']) {
    const storage = createStorage(() => memory({ 'homerun-derby-unlocked': bad }));
    assert.equal(storage.isUnlocked('es-con'), false, bad);
    assert.equal(storage.unlock('es-con'), true, bad);
  }
  const storage = createStorage(() => { throw new Error('blocked'); });
  assert.equal(storage.unlock('es-con'), true);
  assert.equal(storage.isUnlocked('es-con'), true);
});
