import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPhysics } from '../src/rules/physics.js';
import { createSession } from '../src/rules/session.js';
import { seeded } from './helpers.js';

const physics = await createPhysics();
const start = (scoring) => createSession({ physics, mode: 'timing', difficulty: 'hard', rng: seeded(1), ...scoring });

// Lets every pitch go by.
function watch(session, seconds) {
  const events = [];
  for (let i = 0; i < seconds * 240; i++) events.push(...session.tick());
  return events;
}
const count = (events, type) => events.filter((event) => event.type === type).length;

test('without a score to keep, play goes on and on', () => {
  const session = start();
  assert.equal(session.result, null);
  const events = watch(session, 60);
  assert.ok(count(events, 'result') > 10);
  assert.equal(count(events, 'roundOver'), 0);
  assert.equal(session.result.kind, 'take');
});

test('a game keeps its own score, and says when the round is over', () => {
  const applyResult = ({ taken }, { kind }) => ({ taken: [...taken, kind], over: taken.length === 2 });
  const session = start({ round: { taken: [], over: false }, applyResult });
  const events = watch(session, 60);
  assert.equal(count(events, 'result'), 3);
  assert.equal(count(events, 'roundOver'), 1);
  assert.deepEqual(session.round, { taken: ['take', 'take', 'take'], over: true });
  assert.equal(session.phase, 'over');
});
