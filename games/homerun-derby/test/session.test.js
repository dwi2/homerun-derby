import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '@baseball/shared/config.js';
import { OUTS_PER_ROUND } from '../src/config.js';
import { XINZHUANG } from '@baseball/shared/parks/parks.js';
import { createPhysics } from '@baseball/shared/rules/physics.js';
import { createDerby } from '../src/rules/derby.js';
import { seeded } from '@baseball/shared/test/helpers.js';

const physics = await createPhysics();
const LEAD = 0.15;

const newSession = (seed = 1, mode = 'timing', difficulty = 'hard') =>
  createDerby({ physics, mode, difficulty, rng: seeded(seed) });

function runUntil(session, done, maxSeconds = 30) {
  const events = [];
  for (let i = 0; i < maxSeconds * 240 && !done(session); i++) events.push(...session.tick());
  assert.ok(done(session), 'never got there');
  return events;
}

const inPhase = (phase) => (s) => s.phase === phase;

// Plays one pitch, swinging dt seconds late. Returns every event up to the result.
function playPitch(session, dt, cursor) {
  runUntil(session, inPhase('pitch'));
  const clickAt = session.arrivalTime - LEAD + dt;
  const events = runUntil(session, (s) => s.time >= clickAt);
  assert.equal(session.swing(clickAt, cursor), true);
  return [...events, ...runUntil(session, (s) => s.phase === 'result' || s.phase === 'over')];
}

const find = (events, type) => events.find((e) => e.type === type);

test('a perfectly timed swing goes up the middle', () => {
  const contact = find(playPitch(newSession(), 0), 'contact');
  assert.ok(Math.abs(contact.hit.sprayDeg) < 1);
});

test('swinging early pulls the ball left', () => {
  assert.ok(find(playPitch(newSession(), -0.04), 'contact').hit.sprayDeg < -10);
});

test('the bat is shown where it met the ball', () => {
  const session = newSession();
  playPitch(session, 0);
  const { batAt } = session.swingInfo;
  assert.ok(Math.abs(batAt.x - session.pitch.target.x) < 0.25);
  assert.ok(batAt.y < session.pitch.target.y);
});

test('letting a pitch go is free', () => {
  const session = newSession();
  const events = runUntil(session, inPhase('result'));
  assert.equal(find(events, 'result').result.kind, 'take');
  assert.equal(session.round.outs, 0);
});

test('no swings while the ball is in play, or after the last out', () => {
  const session = newSession();
  playPitch(session, 0);
  assert.ok(session.swingInfo.hit);
  assert.equal(session.swing(session.time), false);

  const last = newSession();
  for (let i = 0; i < OUTS_PER_ROUND; i++) playPitch(last, 0.12);
  runUntil(last, (s) => s.time >= s.batSwing.contactAt + CONFIG.recovery.full);
  assert.equal(last.phase, 'result');
  assert.equal(last.swing(last.time), false);
});

test('a double click is one swing and one out', () => {
  const session = newSession();
  runUntil(session, inPhase('pitch'));
  assert.equal(session.swing(session.time), true);
  assert.equal(session.swing(session.time + 0.05), false);
  const events = runUntil(session, inPhase('result'));
  assert.equal(find(events, 'result').result.kind, 'miss');
  assert.equal(session.round.outs, 1);
});

test('Aim mode uses the cursor', () => {
  const solid = newSession(5, 'aim');
  runUntil(solid, inPhase('pitch'));
  const { x, y } = solid.pitch.target;
  assert.ok(find(playPitch(solid, 0, { x, y: y - 0.06 }), 'contact'));

  const wild = newSession(5, 'aim');
  const events = playPitch(wild, 0, { x, y: y - 0.5 });
  assert.equal(find(events, 'contact'), undefined);
  assert.equal(find(events, 'result').result.kind, 'miss');
});

test('every hit resolves within 12 seconds', () => {
  const rng = seeded(21);
  for (let i = 0; i < 50; i++) {
    const session = newSession(100 + i);
    const events = playPitch(session, (rng() - 0.5) * 0.18);
    const { result } = find(events, 'result');
    if (!find(events, 'contact')) continue;
    assert.ok(['homer', 'inPlay', 'foul'].includes(result.kind));
    assert.ok(Number.isFinite(result.distanceFt));
    assert.ok(session.time - session.arrivalTime <= 12.1);
  }
});

test('ten late swings end the round, and then nothing moves', () => {
  const session = newSession();
  const events = [];
  for (let i = 0; i < 10; i++) events.push(...playPitch(session, 0.12));
  events.push(...runUntil(session, inPhase('over')));
  assert.equal(session.round.outs, 10);
  assert.equal(events.filter((e) => e.type === 'roundOver').length, 1);
  const { time } = session;
  assert.deepEqual(session.tick(), []);
  assert.equal(session.time, time);
});

test('practice carries on past ten late swings', () => {
  const session = createDerby({ physics, mode: 'timing', difficulty: 'hard', practice: true, rng: seeded(1) });
  const events = [];
  for (let i = 0; i < 12; i++) events.push(...playPitch(session, 0.12));
  events.push(...runUntil(session, inPhase('windup')));
  assert.equal(session.round.swings, 12);
  assert.equal(session.round.outs, 0);
  assert.equal(find(events, 'roundOver'), undefined);
});

test('the round plays at the chosen difficulty', () => {
  const easy = newSession(1, 'timing', 'easy');
  assert.equal(easy.round.difficulty, 'easy');
  assert.ok(find(playPitch(easy, 0.1), 'contact'));
  const hard = newSession(1, 'timing', 'hard');
  assert.equal(find(playPitch(hard, 0.1), 'contact'), undefined);
  assert.equal(hard.swingInfo.mistimed, 'late');
});

test('the round uses the chosen batting side', () => {
  const session = createDerby({ physics, mode: 'timing', difficulty: 'hard', bats: 'left', rng: seeded(1) });
  assert.equal(session.bats, 'left');
  assert.ok(find(playPitch(session, -0.04), 'contact').hit.sprayDeg > 10);
});

test('the round uses the chosen pitcher, right-handed by default', () => {
  assert.equal(newSession().throws, 'right');
  const session = createDerby({ physics, mode: 'timing', difficulty: 'hard', throws: 'left', rng: seeded(1) });
  assert.equal(session.throws, 'left');
  assert.equal(session.ballPos.x, -CONFIG.release.x);
  runUntil(session, inPhase('windup'));
  assert.equal(session.ballPos.x, -CONFIG.release.x);
  assert.ok(Math.abs(find(playPitch(session, 0), 'contact').hit.sprayDeg) < 1);
});

test('a round is played in the chosen park', () => {
  const session = createDerby({ physics, park: XINZHUANG, mode: 'timing', difficulty: 'hard', rng: seeded(1) });
  assert.equal(session.park, XINZHUANG);
  assert.equal(session.round.park, 'xinzhuang');
  assert.equal(newSession().round.park, 'derby');
});

test('a well-timed miss says where the bat went', () => {
  const missAt = (dx, dy, bats = 'right') => {
    const session = createDerby({ physics, mode: 'aim', difficulty: 'hard', bats, rng: seeded(5) });
    runUntil(session, inPhase('pitch'));
    const { x, y } = session.pitch.target;
    // Offsets are after forgiveness, so tuning it doesn't change what counts as a miss.
    const f = CONFIG.aimForgiveness;
    playPitch(session, 0, { x: x + dx / f, y: y + dy / f });
    return session.swingInfo.missed;
  };
  assert.equal(missAt(0, -0.15), 'under');
  assert.equal(missAt(0, 0.15), 'over');
  // A righty's bat points toward +x, so a bat too far that way meets the ball by the hands.
  assert.equal(missAt(0.35, 0), 'hands');
  assert.equal(missAt(-0.35, 0), 'end');
  assert.equal(missAt(0.35, 0, 'left'), 'end');
  assert.equal(missAt(0, -0.03), null);
});

test('after a miss in Aim mode, the bat and ball positions can be compared', () => {
  const session = newSession(5, 'aim');
  runUntil(session, inPhase('pitch'));
  const { x, y } = session.pitch.target;
  const cursor = { x, y: y - 0.4 };
  const clickAt = session.arrivalTime - LEAD;
  runUntil(session, (s) => s.time >= clickAt);
  session.swing(clickAt, cursor);
  assert.equal(session.pitchReview, null, 'not before the ball arrives');
  runUntil(session, inPhase('result'));
  assert.deepEqual(session.pitchReview, { bat: cursor, ball: { x, y } });
  runUntil(session, inPhase('windup'));
  assert.equal(session.pitchReview, null, 'gone for the next pitch');
});

test('there is nothing to compare after a hit or a Timing miss', () => {
  const hit = newSession(5, 'aim');
  runUntil(hit, inPhase('pitch'));
  const { x, y } = hit.pitch.target;
  playPitch(hit, 0, { x, y: y - 0.06 });
  assert.equal(hit.pitchReview, null);

  const timing = newSession(5, 'timing');
  playPitch(timing, 0.12);
  assert.equal(timing.pitchReview, null);
});

for (const mode of ['aim', 'timing']) {
  test(`letting a pitch go in ${mode} mode shows where it crossed`, () => {
    const session = newSession(5, mode);
    runUntil(session, inPhase('pitch'));
    assert.equal(session.pitchReview, null, 'not before the ball arrives');
    runUntil(session, inPhase('result'));
    const { x, y } = session.pitch.target;
    assert.equal(session.round.last.kind, 'take');
    assert.deepEqual(session.pitchReview, { bat: null, ball: { x, y } });
    runUntil(session, inPhase('windup'));
    assert.equal(session.pitchReview, null, 'gone for the next pitch');
  });
}

// Seconds from the start of the next windup to the ball leaving the hand.
function nextWindup(session) {
  runUntil(session, inPhase('windup'));
  const start = session.time;
  const expected = session.releaseTime;
  runUntil(session, inPhase('pitch'));
  assert.ok(Math.abs(session.time - expected) <= 2 * CONFIG.step, 'the pitcher is posed for the real release');
  return session.time - start;
}

const about = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 2 * CONFIG.step, `${actual} s, not ${expected}`);

test('after a hit, the pitcher waits for the camera to come back', () => {
  const session = newSession();
  assert.ok(find(playPitch(session, 0), 'contact'));
  about(nextWindup(session), CONFIG.timing.windup + CONFIG.timing.cameraReturn);
});

test('after a take or a miss, the pitcher does not wait', () => {
  const session = newSession();
  runUntil(session, inPhase('result'));
  about(nextWindup(session), CONFIG.timing.windup);
  assert.equal(find(playPitch(session, 0.12), 'contact'), undefined);
  about(nextWindup(session), CONFIG.timing.windup);
});

// Where the ball is, tick by tick, from the result until the next windup or the end of the round.
function ballAfterResult(session) {
  const path = [];
  runUntil(session, (s) => {
    if (s.phase === 'result') path.push({ now: s.ballPos, before: s.prevBallPos });
    return path.length > 0 && s.phase !== 'result';
  });
  return path;
}

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const throwStart = (path) => path.findIndex(({ now }) => gap(now, CONFIG.returnThrow.from) < 1e-9);

function assertThrownBack(path, side = 1) {
  const { to } = CONFIG.returnThrow;
  const start = throwStart(path);
  assert.ok(start >= 0, 'never thrown back');
  assert.deepEqual(path[start].before, path[start].now, 'no streak from where the pitch went');
  for (const { now, before } of path.slice(start + 1)) assert.ok(now.z < before.z);
  assert.ok(gap(path.at(-1).now, { ...to, x: to.x * side }) < 0.2);
}

test('a pitch let go is thrown back to the pitcher, without holding up the next one', () => {
  const session = newSession();
  runUntil(session, inPhase('result'));
  const start = session.time;
  assertThrownBack(ballAfterResult(session));
  about(session.time - start, CONFIG.timing.result.take);
});

test('a missed pitch is thrown back in both modes', () => {
  const timing = newSession();
  playPitch(timing, 0.12);
  assertThrownBack(ballAfterResult(timing));

  const aim = newSession(5, 'aim');
  runUntil(aim, inPhase('pitch'));
  const { x, y } = aim.pitch.target;
  playPitch(aim, 0, { x, y: y - 0.5 });
  assertThrownBack(ballAfterResult(aim));
});

test('a left-handed pitcher catches the throw on the other side', () => {
  const session = createDerby({ physics, mode: 'timing', difficulty: 'hard', throws: 'left', rng: seeded(1) });
  assertThrownBack(ballAfterResult(session), -1);
});

test('nothing is thrown back after a hit or the last out', () => {
  const hit = newSession();
  assert.ok(find(playPitch(hit, 0), 'contact'));
  assert.equal(throwStart(ballAfterResult(hit)), -1);

  const last = newSession();
  for (let i = 0; i < OUTS_PER_ROUND; i++) playPitch(last, 0.12);
  assert.equal(last.round.over, true);
  assert.equal(throwStart(ballAfterResult(last)), -1);
});

// Who catches the ball and when, from now until the next windup or the end of the round.
function catches(session) {
  const seen = [];
  const note = (events) => seen.push(...events.filter((event) => event.type === 'caught').map(({ by, speedMph }) => ({ by, speedMph, at: session.time })));
  while (session.phase !== 'result') note(session.tick());
  while (session.phase === 'result') note(session.tick());
  return seen;
}

test('a pitch that is not hit is caught by the catcher, then by the pitcher', () => {
  for (const swing of [null, 0.12]) {
    const session = newSession();
    runUntil(session, inPhase('pitch'));
    const { arrivalTime, pitch } = session;
    if (swing !== null) {
      runUntil(session, (s) => s.time >= arrivalTime - LEAD + swing);
      session.swing(arrivalTime - LEAD + swing);
    }
    const [first, second, ...more] = catches(session);
    assert.deepEqual([first.by, second.by, more.length], ['catcher', 'pitcher', 0]);
    assert.ok(first.at > arrivalTime && first.at < arrivalTime + 0.08, 'just after the plate');
    assert.equal(first.speedMph, pitch.speedMph);
    assert.ok(Math.abs(second.at - session.time) < 2 * CONFIG.step, 'as the next windup starts');
  }
});

test('nobody catches a hit, and the last out is not thrown back', () => {
  const hit = newSession();
  runUntil(hit, inPhase('pitch'));
  const start = hit.arrivalTime - LEAD;
  runUntil(hit, (s) => s.time >= start);
  hit.swing(start);
  assert.deepEqual(catches(hit), []);

  const last = newSession();
  for (let i = 0; i < OUTS_PER_ROUND - 1; i++) playPitch(last, 0.12);
  runUntil(last, inPhase('pitch'));
  const late = last.arrivalTime - LEAD + 0.12;
  runUntil(last, (s) => s.time >= late);
  last.swing(late);
  assert.deepEqual(catches(last).map(({ by }) => by), ['catcher']);
  assert.equal(last.phase, 'over');
});

// ---- Check swings ----

// Swings dt seconds late, holds up after `held` seconds, and plays on to the result.
function holdUpAfter(session, held, { dt = 0, cursor } = {}) {
  runUntil(session, inPhase('pitch'));
  const start = session.arrivalTime - LEAD + dt;
  runUntil(session, (s) => s.time >= start);
  assert.equal(session.swing(start, cursor), true);
  runUntil(session, (s) => s.time >= start + held);
  const stopped = session.holdUp(start + held);
  return { stopped, kind: find(runUntil(session, inPhase('result')), 'result').result.kind };
}

test('holding up early is a free check swing, and the ball is thrown back', () => {
  for (const held of [0, 0.05, 0.099]) {
    const session = newSession();
    assert.deepEqual(holdUpAfter(session, held), { stopped: true, kind: 'check' });
    assert.equal(session.round.outs, 0);
    assert.equal(session.round.swings, 0);
    assertThrownBack(ballAfterResult(session));
  }
});

test('holding up past halfway is a miss, even on a pitch the bat would have hit', () => {
  for (const held of [0.101, 0.124]) {
    const session = newSession();
    assert.deepEqual(holdUpAfter(session, held), { stopped: true, kind: 'miss' });
    assert.equal(session.round.outs, 1);
    assert.equal(session.round.contacts, 0);
  }
});

test('after the point of no return it is a full swing', () => {
  const session = newSession();
  runUntil(session, inPhase('pitch'));
  const start = session.arrivalTime - LEAD;
  runUntil(session, (s) => s.time >= start);
  session.swing(start);
  assert.equal(session.holdUp(start + 0.126), false);
  assert.ok(find(runUntil(session, inPhase('result')), 'contact'));
});

test('holding up after the bat has met the ball does nothing', () => {
  const session = newSession(1, 'timing', 'easy');
  runUntil(session, inPhase('pitch'));
  const start = session.arrivalTime - 0.05; // late, so contact comes 0.05 s into the swing
  runUntil(session, (s) => s.time >= start);
  session.swing(start);
  assert.ok(session.swingInfo.hit);
  assert.equal(session.holdUp(start + 0.06), false, 'let go after contact, before the game got there');
  runUntil(session, inPhase('flight'));
  assert.equal(session.holdUp(start + 0.07), false);
  assert.ok(session.swingInfo.hit);
});

test('there is one swing per pitch, checked or not', () => {
  const session = newSession();
  runUntil(session, inPhase('pitch'));
  assert.equal(session.holdUp(session.time), false, 'nothing to hold up');
  session.swing(session.time);
  assert.equal(session.holdUp(session.time + 0.05), true);
  assert.equal(session.holdUp(session.time + 0.11), false, 'already stopped');
  assert.equal(session.swing(session.time + 0.2), false);
  runUntil(session, inPhase('windup'));
  runUntil(session, inPhase('pitch'));
  assert.equal(session.swing(session.time), true, 'the next pitch is a new chance');
});

test('in Aim mode a check swing shows only where the pitch crossed', () => {
  const cursor = { x: 0, y: 0.4 };
  const checked = newSession(5, 'aim');
  holdUpAfter(checked, 0.05, { cursor });
  const { x, y } = checked.pitch.target;
  assert.deepEqual(checked.pitchReview, { bat: null, ball: { x, y } });

  const tooFar = newSession(5, 'aim');
  holdUpAfter(tooFar, 0.11, { cursor });
  assert.deepEqual(tooFar.pitchReview, { bat: cursor, ball: { x, y } });
});

// ---- Practice swings ----

test('a swing before the pitch is free, and the pitch can still be hit', () => {
  for (const [mode, cursor] of [['timing', undefined], ['aim', { x: 0, y: 0.8 }]]) {
    const session = newSession(1, mode);
    session.tick();
    assert.equal(session.swing(session.time, cursor), true);
    assert.equal(session.swingInfo, null, 'it is not a swing at the pitch');
    assert.equal(session.batSwing.hit, null);
    runUntil(session, inPhase('pitch'));
    const { x, y } = session.pitch.target;
    assert.ok(find(playPitch(session, 0, { x, y: y - 0.06 }), 'contact'));
    assert.equal(session.round.swings, 1);
  }
});

test('practice swings on their own leave a pitch let go', () => {
  const session = newSession();
  session.tick();
  session.swing(session.time);
  runUntil(session, inPhase('result'));
  assert.equal(session.round.last.kind, 'take');
  assert.equal(session.round.swings, 0);
});

test('the batter can swing after a pitch, without changing its result', () => {
  const session = newSession(5, 'aim');
  runUntil(session, inPhase('result'));
  const { pitchReview, round } = session;
  assert.equal(session.swing(session.time, { x: 0, y: 0.8 }), true);
  assert.deepEqual(session.pitchReview, pitchReview);
  assert.equal(session.round, round);
  runUntil(session, inPhase('windup'));
  assert.ok(session.batSwing, 'still under way as the next windup starts');
});

test('a swing dated just before the release is a practice swing', () => {
  const session = newSession();
  runUntil(session, inPhase('pitch'));
  assert.equal(session.swing(session.releaseTime - 0.01), true);
  assert.equal(session.swingInfo, null);
});

test('the next swing waits for the bat to get back', () => {
  const { heldUp, full } = CONFIG.recovery;
  const session = newSession();
  session.tick();
  const start = session.time;
  session.swing(start);
  const back = start + LEAD + full;
  assert.equal(session.swing(back - 0.01), false);
  assert.equal(session.swing(back + 0.01), true);

  const checked = newSession();
  checked.tick();
  checked.swing(checked.time);
  const stopped = checked.time + 0.05;
  assert.equal(checked.holdUp(stopped), true);
  assert.equal(checked.batSwing.checked, true);
  assert.equal(checked.swing(stopped + heldUp - 0.01), false);
  assert.equal(checked.swing(stopped + heldUp + 0.01), true);
});

test('a practice swing just before the release can leave the batter too late', () => {
  const session = newSession();
  runUntil(session, (s) => s.phase === 'windup' && s.releaseTime - s.time < 0.05);
  assert.equal(session.swing(session.time), true);
  runUntil(session, inPhase('pitch'));
  assert.equal(session.swing(session.time), false);
});

test('there is only one swing at a pitch, even when the bat is back in time', () => {
  const session = newSession(1, 'timing', 'easy');
  runUntil(session, inPhase('pitch'));
  session.swing(session.time);
  session.holdUp(session.time);
  assert.equal(session.swing(session.arrivalTime - 0.01), false);
});
