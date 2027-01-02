import { CONFIG, FT, MPH } from '../config.js';
import { simulateFlight } from './aero.js';
import { batAxes, batLean } from './bat.js';
import { aimOffsets, launchState, resolveContact, timingOffsets } from './contact.js';
import { fenceEvent, isFair } from '../parks/field.js';
import { DERBY } from '../parks/parks.js';
import { choosePitch, releasePoint, solveRelease } from './pitching.js';

const { from, to, seconds } = CONFIG.returnThrow;
const THROW_BACK_MPH = (from.z - to.z) / seconds / MPH;

// Which way a swing missed the ball, ignoring its timing.
function whereMissed({ dy, dx }) {
  const { reachEnd, reachHands, reachY } = CONFIG.contact;
  if (dx > reachEnd) return 'end';
  if (dx < -reachHands) return 'hands';
  if (Math.abs(dy) >= reachY) return dy > 0 ? 'under' : 'over';
  return null;
}

// Runs one round: windup -> pitch -> flight -> result -> windup ... -> over.
// Knows nothing about drawing. Call tick() once per physics step.
// It doesn't know the score either, so each game brings its own:
// round: the score at the start. Play stops once its `over` is true.
// applyResult(round, result): the score after a pitch. Without it, play never ends.
export function createSession({
  physics, park = DERBY, mode, difficulty, bats = 'right', throws = 'right', rng,
  round = { over: false }, applyResult = (unchanged) => unchanged,
}) {
  physics.setPark(park);
  const level = CONFIG.difficulty[difficulty];
  const { timing } = CONFIG;
  let ticks = 0;
  let phase = null;
  let phaseStart = 0;
  let windupTime = timing.windup;
  let result = null; // of the latest pitch to finish
  let pitch = null;
  let release = null;
  let arrivalTime = 0;
  let swingInfo = null; // the swing at this pitch
  let batSwing = null; // the latest swing, which may be a practice one
  let launched = null;
  let caught = false; // whether the catcher has this pitch
  let ballPos = releasePoint(throws);
  let prevBallPos = ballPos;
  let events = [];

  const now = () => ticks * CONFIG.step;
  const emit = (type, data) => events.push({ type, ...data });

  function enter(next) {
    phase = next;
    phaseStart = now();
  }

  function startWindup() {
    pitch = choosePitch(mode, rng, level, throws);
    release = solveRelease(pitch);
    // The camera followed the last hit, so let it get back before the pitcher moves.
    windupTime = timing.windup + (swingInfo?.hit ? timing.cameraReturn : 0);
    arrivalTime = now() + windupTime + release.time;
    swingInfo = null;
    launched = null;
    caught = false;
    physics.hold(release.pos);
    ballPos = prevBallPos = { ...release.pos };
    enter('windup');
    emit('windup');
  }

  function moveBall() {
    physics.step();
    prevBallPos = ballPos;
    ballPos = physics.ball().pos;
  }

  // The catcher's throw back to the pitcher, a given time after letting go.
  function throwBack(time) {
    const { from, to, seconds } = CONFIG.returnThrow;
    const f = time / seconds;
    const toX = throws === 'left' ? -to.x : to.x;
    const next = {
      x: from.x + (toX - from.x) * f,
      y: from.y + (to.y - from.y) * f + (CONFIG.gravity / 2) * time * (seconds - time),
      z: from.z + (to.z - from.z) * f,
    };
    // It starts somewhere new, so don't draw it travelling there.
    prevBallPos = time === 0 ? next : ballPos;
    ballPos = next;
  }

  const batReady = (time) => {
    if (!batSwing) return true;
    const { stoppedAt, contactAt } = batSwing;
    const { heldUp, full } = CONFIG.recovery;
    return time >= (stoppedAt === null ? contactAt + full : stoppedAt + heldUp);
  };

  // A swing with no pitch to hit. Without a cursor, it goes through the middle of the zone.
  function practiceSwing(start, cursor) {
    const { bottom, top } = CONFIG.zone;
    const batAt = mode === 'aim' ? { ...cursor } : { x: 0, y: (bottom + top) / 2 };
    return {
      start,
      contactAt: start + timing.swing,
      hit: null,
      batAt,
      lean: batLean(batAt, bats),
      sprayDeg: 0,
      stoppedAt: null,
      checked: false,
    };
  }

  function finish(latest) {
    result = latest;
    round = applyResult(round, result);
    enter('result');
    if (result.kind === 'homer') emit('homer', { result });
    emit('result', { result });
  }

  function tickPitch() {
    moveBall();
    if (swingInfo?.hit) {
      if (now() < arrivalTime) return;
      launched = launchState(swingInfo.hit, ballPos);
      physics.launch(launched);
      enter('flight');
      emit('contact', { hit: swingInfo.hit });
      return;
    }
    if (!caught && ballPos.z >= CONFIG.catcherZ) {
      caught = true;
      emit('caught', { by: 'catcher', speedMph: pitch.speedMph });
    }
    const swingDone = swingInfo ? swingInfo.contactAt + timing.swing : 0;
    if (now() >= Math.max(arrivalTime + timing.afterPlate, swingDone)) {
      finish({ kind: !swingInfo ? 'take' : swingInfo.checked ? 'check' : 'miss' });
    }
  }

  function tickFlight() {
    moveBall();
    const { hit } = swingInfo;
    const crossed = fenceEvent(park, prevBallPos, ballPos);
    if (crossed === 'homer' || crossed === 'pole') {
      finish({ kind: 'homer', distanceFt: simulateFlight(launched).distanceFt, hit });
    } else if (crossed || physics.touched() || now() - phaseStart >= timing.maxFlight) {
      finish({
        kind: isFair(ballPos) ? 'inPlay' : 'foul',
        distanceFt: Math.hypot(ballPos.x, ballPos.z) / FT,
        hit,
      });
    }
  }

  function tickResult() {
    const pause = pitchReview()?.bat ? timing.missReview : timing.result[result.kind];
    const ticksLeft = Math.round((phaseStart + pause) / CONFIG.step) - ticks;
    const throwTicks = Math.round(CONFIG.returnThrow.seconds / CONFIG.step);
    if (swingInfo?.hit || round.over || ticksLeft > throwTicks) moveBall();
    else throwBack((throwTicks - ticksLeft) * CONFIG.step);

    if (now() - phaseStart < pause) return;
    if (round.over) {
      enter('over');
      emit('roundOver', { round });
    } else {
      if (!swingInfo?.hit) emit('caught', { by: 'pitcher', speedMph: THROW_BACK_MPH });
      startWindup();
    }
  }

  // Where the ball crossed the plate, after an Aim mode miss (with where the
  // sweet spot was) or a pitch let go or a check swing (bat is null).
  function pitchReview() {
    if (!pitch || now() < Math.max(arrivalTime, swingInfo?.contactAt ?? 0)) return null;
    const swung = swingInfo && !swingInfo.checked;
    if (swung && (swingInfo.hit || !swingInfo.cursor)) return null;
    return { bat: swung ? swingInfo.cursor : null, ball: { x: pitch.target.x, y: pitch.target.y } };
  }

  return {
    bats,
    throws,
    park,

    tick() {
      if (phase === 'over') return [];
      events = [];
      if (phase === null) startWindup();
      ticks++;

      if (phase === 'windup') {
        if (now() - phaseStart >= windupTime) {
          physics.launch(release);
          enter('pitch');
          arrivalTime = now() + release.time;
          emit('release', { pitch });
        }
      } else if (phase === 'pitch') {
        tickPitch();
      } else if (phase === 'flight') {
        tickFlight();
      } else if (phase === 'result') {
        tickResult();
      }
      return events;
    },

    // simTime is when the player clicked. Returns whether the batter swung. Only
    // the first swing after the release is at the pitch; others are for practice.
    swing(simTime, cursor) {
      if (!['windup', 'pitch', 'result'].includes(phase) || round.over || swingInfo?.hit) return false;
      if (!batReady(simTime)) return false;
      const released = phase === 'pitch' && simTime >= arrivalTime - release.time;
      if (!released || (swingInfo && simTime > arrivalTime)) {
        batSwing = practiceSwing(simTime, cursor);
        return true;
      }
      if (swingInfo) return false;
      const dt = simTime + timing.swing - arrivalTime;
      const offsets = mode === 'aim' ? aimOffsets(cursor, pitch.target, bats) : timingOffsets(dt, rng, level);
      const lean = batLean(mode === 'aim' ? cursor : pitch.target, bats);
      const { along, up } = batAxes(lean, bats);
      const hit = resolveContact({ dt, bats, ...offsets }, level);
      swingInfo = {
        start: simTime,
        contactAt: hit ? arrivalTime : simTime + timing.swing,
        hit,
        mistimed: Math.abs(dt) <= level.window ? null : dt < 0 ? 'early' : 'late',
        missed: hit ? null : whereMissed(offsets),
        cursor: mode === 'aim' ? { ...cursor } : null,
        // Where the sweet spot goes, for drawing the swing.
        batAt: {
          x: pitch.target.x - offsets.dx * along.x - offsets.dy * up.x,
          y: pitch.target.y - offsets.dx * along.y - offsets.dy * up.y,
        },
        lean,
        sprayDeg: hit?.sprayDeg ?? 0,
        stoppedAt: null, // when the batter held up, if they did
        checked: false, // held up before halfway
      };
      batSwing = swingInfo;
      return true;
    },

    // simTime is when the player held up. Returns whether that stopped the swing.
    holdUp(simTime) {
      if (!batSwing || batSwing.stoppedAt !== null || (batSwing.hit && phase !== 'pitch')) return false;
      const { halfway, commit } = CONFIG.checkSwing;
      const swungFor = simTime - batSwing.start;
      if (swungFor >= commit || simTime >= batSwing.contactAt) return false;
      const atPitch = batSwing === swingInfo;
      batSwing = { ...batSwing, hit: null, stoppedAt: simTime, checked: swungFor < halfway };
      if (atPitch) swingInfo = batSwing;
      return true;
    },

    get phase() { return phase; },
    get phaseTime() { return now() - phaseStart; },
    get time() { return now(); },
    get round() { return round; },
    get result() { return result; },
    get pitch() { return pitch; },
    get releaseTime() { return arrivalTime - (release?.time ?? 0); },
    get arrivalTime() { return arrivalTime; },
    get swingInfo() { return swingInfo; },
    get batSwing() { return batSwing; },
    get pitchReview() { return pitchReview(); },
    get ballPos() { return ballPos; },
    get prevBallPos() { return prevBallPos; },
    // Off the bat, in radians per second, until the ball lands on something.
    get hitSpin() { return launched && !physics.touched() ? launched.spin : null; },
  };
}
