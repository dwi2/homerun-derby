import * as THREE from 'three';
import { createAim } from '@baseball/shared/scene/aim.js';
import { boardFor } from './ui/board.js';
import { createAudio } from '@baseball/shared/sound/audio.js';
import { ballScale, createBall } from '@baseball/shared/scene/ball.js';
import { createCameraRig, metresPerPixel } from '@baseball/shared/scene/camera.js';
import { createClock } from '@baseball/shared/rules/clock.js';
import { CONFIG } from '@baseball/shared/config.js';
import { isCrushed } from '@baseball/shared/rules/contact.js';
import { crowdReaction } from '@baseball/shared/sound/crowdvoice.js';
import { createDragBat } from '@baseball/shared/ui/dragbat.js';
import { createEffects } from '@baseball/shared/scene/effects.js';
import { createInput } from '@baseball/shared/ui/input.js';
import { createPlayers } from '@baseball/shared/scene/players.js';
import { createQuality } from '@baseball/shared/scene/quality.js';
import { seenSpin } from '@baseball/shared/scene/seams.js';
import { earnedByBests, earns, mustBeEarned } from './rules/unlock.js';
import { PARKS } from '@baseball/shared/parks/parks.js';
import { createDerby } from './rules/derby.js';
import { pickVisitors } from '@baseball/shared/rules/visitors.js';
import { createStadium } from '@baseball/shared/stadium/stadium.js';

// Connects the rules and physics to the graphics, input and sound.
export function startGame({ hud, storage, units, text }) {
  // The biggest download by far, and only needed once the ball is in play. So
  // it arrives while the player picks a stadium.
  let physics = null;
  const loadingPhysics = import('@baseball/shared/rules/physics.js')
    .then(({ createPhysics }) => createPhysics())
    .then((loaded) => {
      physics = loaded;
    });
  loadingPhysics.catch(console.error); // shown to the player when they start a round

  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600);
  const rig = createCameraRig(camera);
  const stadium = createStadium(scene, units, text.board.font);
  const showScore = (round) => stadium.showScore(boardFor(round, units, text.board));
  showScore();
  // A club from one of the stadiums the player can choose, except the home one.
  const someVisitors = (last) => pickVisitors(
    hud.chosenPark(),
    PARKS.filter((park) => !mustBeEarned(park) || storage.isUnlocked(park.id)),
    Math.random,
    last,
  );
  let visitors = someVisitors();
  stadium.show(hud.chosenPark(), visitors);
  const players = createPlayers(scene, hud.chosenPark(), visitors);
  function newVisitors() {
    visitors = someVisitors(visitors);
    stadium.show(hud.chosenPark(), visitors);
    players.dressVisitors(visitors);
  }
  const effects = createEffects(scene);
  const audio = createAudio();
  const aim = createAim(scene, camera);
  const mouse = { x: window.innerWidth / 2, y: window.innerHeight * 0.6 }; // mid-zone
  const dragBat = createDragBat();
  let touching = false; // whether a finger, not the mouse, last placed the bat
  const cursor = () => (touching ? dragBat.pos : aim.cursorAt(mouse.x, mouse.y));
  let pixelRatio = 2; // at most
  const quality = createQuality(3, (level) => {
    if (level === 3) stadium.dropShadows();
    else {
      pixelRatio = level === 1 ? 1.5 : 1;
      resize();
    }
  });
  const baseball = createBall(scene);
  const ball = baseball.mesh;

  let clock = createClock();
  let session = null;
  let lastFrame = performance.now();
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const playing = () => session !== null && session.phase !== 'over';

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    rig.resize(window.innerWidth, window.innerHeight);
  }

  function setPaused(on) {
    if (!playing() || on === clock.paused) return;
    if (on) {
      input.cancelDrag();
      clock.pause();
      document.body.classList.remove('aiming'); // bring the pointer back for the menu
    }
    else clock.resume(performance.now());
    audio.pause(on);
    audio.music(on);
    hud.showPause(on);
  }

  // The roof opening for a new best, before the summary. Null when it isn't.
  let ceremony = null;
  function endCeremony() {
    const { round } = ceremony;
    ceremony = null;
    stadium.openRoof(true);
    endRound(round, true);
  }

  function endRound(round, isBest) {
    hud.showSummary(round, isBest);
    audio.music(true);
    congratulate();
  }

  let newPark = null; // unlocked, but not yet congratulated on
  function unlock(park) {
    if (!storage.unlock(park.id)) return false;
    hud.addPark(park);
    newPark = park;
    return true;
  }
  const locked = () => PARKS.filter((park) => mustBeEarned(park) && !storage.isUnlocked(park.id));
  function congratulate() {
    if (!newPark) return;
    hud.showUnlocked(newPark, pickPark);
    newPark = null;
  }

  // unusedSteps: how many of this frame's steps come after this one.
  function handle(event, unusedSteps) {
    if (event.type === 'windup') {
      hud.clearPitch();
      effects.trail(null);
    }
    if (event.type === 'caught') audio.caught(event.by, event.speedMph);
    if (event.type === 'contact') {
      hud.showHit(event.hit);
      if (isCrushed(event.hit)) {
        audio.rocket(); // in place of the crack
        effects.crush(session.ballPos, { flash: !lessMotion.matches });
        if (!lessMotion.matches) {
          rig.kick();
          clock.hold(CONFIG.crushed.freeze, unusedSteps);
          return true; // stop here for this frame
        }
      } else {
        audio.crack(event.hit.exitVelocityMph / CONFIG.contact.maxExitMph);
      }
    }
    if (event.type === 'homer') {
      // The homer already counts in session.round.
      const unlocked = locked().filter((park) => earns(park, session.round)).filter(unlock);
      stadium.celebrate();
      effects.celebrate(session.park, unlocked.length ? 2 : 1);
      audio.cheer();
      for (const park of unlocked) hud.showUnlockBanner(park);
    }
    if (event.type === 'result') {
      hud.update(session.round);
      showScore(session.round);
      if (event.result.kind !== 'homer') effects.fade();
      audio.react(crowdReaction(event.result));
      hud.showResult(event.result, session.swingInfo, session.round.practice, session.pitch);
    }
    if (event.type === 'roundOver') {
      const isBest = storage.saveRound(event.round);
      if (isBest && session.park.roof && !lessMotion.matches) {
        ceremony = { round: event.round, time: 0 };
        stadium.openRoof();
        stadium.celebrate();
        effects.celebrate(session.park);
        audio.cheer();
        hud.showNewBest();
      } else {
        if (isBest) stadium.openRoof(true);
        endRound(event.round, isBest);
      }
    }
  }

  let ballTime = 0; // in the round, when the ball was last drawn
  function spinBall(time) {
    const dt = Math.max(0, time - ballTime);
    ballTime = time;
    if (!session?.pitch) return;
    if (session.phase === 'windup') baseball.hold(session.pitch);
    else if (session.hitSpin) baseball.spin(session.hitSpin, dt);
    else if (session.phase === 'pitch') baseball.spin(seenSpin(session.pitch), dt);
  }

  function drawBall(alpha) {
    if (!session || session.phase === 'windup') {
      ball.position.copy(players.pitcherHand);
    } else {
      ball.position.lerpVectors(session.prevBallPos, session.ballPos, alpha);
    }
    // swingInfo.hit is known before the bat gets there, so check the phase too.
    const isHit = Boolean(session?.swingInfo?.hit) && session.phase !== 'pitch';
    ball.scale.setScalar(ballScale(camera.position.distanceTo(ball.position), isHit));
  }

  let tourTime = 0;
  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
    quality.frame((now - lastFrame) / 1000);
    lastFrame = now;
    if (playing()) {
      let steps = clock.advance(now);
      while (steps > 0) {
        steps--;
        for (const event of session.tick()) {
          if (handle(event, steps)) steps = 0;
        }
      }
    }
    if (ceremony) {
      ceremony.time += dt;
      if (ceremony.time > CONFIG.timing.roofOpening) endCeremony();
    }
    if (!clock.paused) {
      const { alpha } = clock;
      const bats = playing() ? session.bats : hud.chosenBats();
      const throws = playing() ? session.throws : hud.chosenThrows();
      const time = session ? session.time + (alpha - 1) * CONFIG.step : 0;
      players.update(session, time, bats, throws);
      spinBall(time);
      drawBall(alpha);
      if (hud.picking()) {
        if (!lessMotion.matches) tourTime += dt;
        rig.tour(hud.chosenPark().tour, tourTime);
      } else if (stadium.roofIsOpen() && !playing()) {
        rig.watchRoof(dt);
      } else {
        rig.update(session, ball.position, dt, bats);
      }
      stadium.update(dt);
      effects.update(dt, ball.position);
      if (session?.phase === 'flight') effects.trail(ball.position);
      const batting = playing() && ['windup', 'pitch'].includes(session.phase);
      const aiming = batting && session.round.mode === 'aim';
      const review = playing() ? session.pitchReview : null;
      // Once you swing, the bat stays where you swung it.
      const bat = review?.bat ?? (aiming ? session.swingInfo?.cursor ?? cursor() : null);
      aim.update({ showZone: batting || Boolean(review), bat, ball: review?.ball }, bats);
      document.body.classList.toggle('aiming', aiming);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  function startRound({ mode, difficulty, bats, throws, practice }) {
    dragBat.reset();
    newVisitors();
    stadium.closeRoof();
    input.cancelDrag();
    rig.snapHome(); // it may still be out where the last round's final hit landed
    clock = createClock();
    session = createDerby({ physics, park: hud.chosenPark(), mode, difficulty, bats, throws, practice, rng: Math.random });
    hud.startRound(session.round);
    showScore(session.round);
    effects.trail(null);
    audio.stopRocket();
    audio.unlock();
    audio.music(false);
    // Handy for poking at the game from the browser console.
    window.derby = { session, config: CONFIG };
  }

  hud.onStart(async (practice) => {
    if (!physics) {
      hud.showWaiting(true);
      try {
        await loadingPhysics;
      } catch {
        hud.showError(text.physicsFailed);
        return;
      }
      hud.showWaiting(false);
    }
    startRound({ ...hud.choices(), practice });
    if (document.hidden) setPaused(true); // they left while it was loading
  });
  // Same settings, fresh round. The unfinished one doesn't count toward best scores.
  hud.onRestart(() => {
    hud.showPause(false);
    const { round, bats, throws } = session;
    startRound({ mode: round.mode, difficulty: round.difficulty, bats, throws, practice: round.practice });
  });
  // Drops the round and goes back to the menu, where every setting can be changed.
  function dropRound() {
    session = null;
    stadium.closeRoof();
    clock = createClock(); // the old one is paused
    showScore();
    effects.trail(null);
    audio.stopRocket();
    audio.pause(false);
    audio.music(true);
    hud.showPause(false);
    hud.resetMenu();
  }
  hud.onStartOver(() => {
    dropRound();
    rig.snapHome();
    hud.showMenu();
    congratulate();
  });
  // Practice has no last out, so the player ends it. It never counts toward best scores.
  hud.onEndPractice(() => {
    const { round } = session;
    dropRound();
    rig.snapHome();
    showScore(round);
    hud.showPracticeSummary(round);
  });
  function pickPark() {
    dropRound();
    tourTime = 0;
    hud.showParks();
  }
  hud.onChangePark(pickPark);
  hud.onPark((park) => {
    tourTime = 0;
    newVisitors();
    players.dressFor(park);
  });
  hud.onResume(() => setPaused(false));
  hud.onPauseButton(() => setPaused(!clock.paused));
  const toggleSound = () => hud.showMuted(audio.toggleMute());
  hud.onSoundButton(toggleSound);
  function swingAt(simTime) {
    const swung = session.swing(simTime, cursor());
    if (swung) audio.whoosh();
    return swung;
  }
  const input = createInput(window, {
    onSwing: (eventMs) => {
      if (ceremony) {
        if (ceremony.time > 0.7) endCeremony(); // not a late swing at the last pitch
        return false;
      }
      return playing() && !clock.paused && swingAt(clock.simTimeAt(eventMs));
    },
    onHoldUp: (eventMs) => {
      if (playing() && !clock.paused) session.holdUp(clock.simTimeAt(eventMs));
    },
    onMove: (x, y) => {
      touching = false;
      Object.assign(mouse, { x, y });
    },
    aims: () => playing() && session.round.mode === 'aim',
    onDrag: (dx, dy) => {
      touching = true;
      if (!clock.paused) dragBat.move(dx, dy, metresPerPixel(window.innerWidth, window.innerHeight));
    },
    onRelease: (eventMs, tapped) => {
      touching = true;
      if (!playing() || clock.paused) return false;
      const simTime = clock.simTimeAt(eventMs);
      const released = session.phase === 'pitch' && simTime >= session.releaseTime;
      // Once the ball has arrived the swing couldn't connect, so holding on lets a pitch go.
      // Between pitches, lifting after a drag only leaves the bat there.
      return (released ? simTime < session.arrivalTime : tapped) && swingAt(simTime);
    },
    onPause: () => setPaused(!clock.paused),
    onMute: toggleSound,
  }, mouse);
  // Browsers keep the page silent until the first click or key press, so the
  // opening menu's music waits for one. A click on Play ball has already started
  // the round by the time it gets here. Enter and Space on a button arrive as clicks.
  const menuMusic = (event) => {
    if (playing() || ceremony || ['Enter', 'Space', 'Escape'].includes(event.code)) return;
    audio.unlock();
    audio.music(true);
  };
  window.addEventListener('click', menuMusic);
  window.addEventListener('keydown', menuMusic);
  // Leaving the page pauses the round and silences everything, even on the menus.
  const leave = () => {
    setPaused(true);
    audio.leave(true);
  };
  const comeBack = () => audio.leave(false);
  window.addEventListener('blur', leave);
  window.addEventListener('focus', comeBack);
  document.addEventListener('visibilitychange', () => (document.hidden ? leave() : comeBack()));
  window.addEventListener('resize', resize);
  // Holding a finger down is for aiming, not for the browser's menu.
  renderer.domElement.addEventListener('contextmenu', (event) => {
    if (event.pointerType !== 'mouse') event.preventDefault();
  });

  resize();
  hud.resetMenu();
  hud.showParks();
  // Best scores from before there was anything to unlock count too.
  for (const park of locked()) if (earnedByBests(park, PARKS, storage.getBest)) unlock(park);
  congratulate();
  requestAnimationFrame(frame);
}
