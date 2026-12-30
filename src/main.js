import { createHud } from './hud.js';
import { PARKS } from './parks.js';
import { createStorage } from './storage.js';
import { unitsFor } from './units.js';

const storage = createStorage(() => window.localStorage);
const units = unitsFor(navigator.language);
const hud = createHud(document, storage.getBest, units, PARKS);

try {
  await start();
} catch (error) {
  console.error(error);
  hud.showError('3D graphics or physics failed to load. Check that WebGL is turned on in your browser, then reload.');
}

async function start() {
  // Loaded here so that a failure reaches the message above.
  const [THREE, { CONFIG }, { isCrushed }, { createPhysics }, { createSession }, { createClock }, { createInput }, { createStadium }, { createPlayers }, { createCameraRig, metresPerPixel }, { createAim }, { createBall }, { createEffects }, { createAudio }, { crowdReaction }, { createDragBat }, { createQuality }, { seenSpin }] =
    await Promise.all([
      import('three'),
      import('./config.js'),
      import('./contact.js'),
      import('./physics.js'),
      import('./session.js'),
      import('./clock.js'),
      import('./input.js'),
      import('./stadium.js'),
      import('./players.js'),
      import('./camera.js'),
      import('./aim.js'),
      import('./ball.js'),
      import('./effects.js'),
      import('./audio.js'),
      import('./crowdvoice.js'),
      import('./dragbat.js'),
      import('./quality.js'),
      import('./seams.js'),
    ]);

  const physics = await createPhysics();
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600);
  const rig = createCameraRig(camera);
  const stadium = createStadium(scene, units);
  stadium.show(hud.chosenPark());
  const players = createPlayers(scene, hud.chosenPark());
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

  // unusedSteps: how many of this frame's steps come after this one.
  function handle(event, unusedSteps) {
    if (event.type === 'windup') {
      hud.clearPitch();
      effects.trail(null);
    }
    if (event.type === 'contact') {
      hud.showHit(event.hit);
      audio.crack(event.hit.exitVelocityMph / CONFIG.contact.maxExitMph);
      if (isCrushed(event.hit)) {
        audio.rocket();
        effects.crush(session.ballPos, { flash: !lessMotion.matches });
        if (!lessMotion.matches) {
          rig.kick();
          clock.hold(CONFIG.crushed.freeze, unusedSteps);
          return true; // stop here for this frame
        }
      }
    }
    if (event.type === 'homer') {
      stadium.celebrate();
      effects.celebrate(session.park);
      audio.cheer();
    }
    if (event.type === 'result') {
      hud.update(session.round);
      stadium.showScore(session.round);
      if (event.result.kind !== 'homer') effects.fade();
      audio.react(crowdReaction(event.result));
      hud.showResult(event.result, session.swingInfo);
    }
    if (event.type === 'roundOver') {
      hud.showSummary(event.round, storage.saveRound(event.round));
      audio.music(true);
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
    // A real ball vanishes at 100 m, so grow it with distance.
    const distance = camera.position.distanceTo(ball.position);
    ball.scale.setScalar(Math.max(1, distance / 8));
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

  function startRound({ mode, difficulty, bats, throws }) {
    dragBat.reset();
    input.cancelDrag();
    rig.snapHome(); // it may still be out where the last round's final hit landed
    clock = createClock();
    session = createSession({ physics, park: hud.chosenPark(), mode, difficulty, bats, throws, rng: Math.random });
    hud.startRound(session.round);
    stadium.showScore(session.round);
    effects.trail(null);
    audio.stopRocket();
    audio.unlock();
    audio.music(false);
    // Handy for poking at the game from the browser console.
    window.derby = { session, config: CONFIG };
  }

  hud.onStart(startRound);
  // Same settings, fresh round. The unfinished one doesn't count toward best scores.
  hud.onRestart(() => {
    hud.showPause(false);
    const { round, bats, throws } = session;
    startRound({ mode: round.mode, difficulty: round.difficulty, bats, throws });
  });
  // Drops the round and goes back to the menu, where every setting can be changed.
  function dropRound() {
    session = null;
    clock = createClock(); // the old one is paused
    stadium.showScore();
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
  });
  hud.onChangePark(() => {
    dropRound();
    tourTime = 0;
    hud.showParks();
  });
  hud.onPark((park) => {
    tourTime = 0;
    stadium.show(park);
    players.dressFor(park);
  });
  hud.onResume(() => setPaused(false));
  hud.onPauseButton(() => setPaused(!clock.paused));
  const toggleSound = () => hud.showMuted(audio.toggleMute());
  hud.onSoundButton(toggleSound);
  function swingAt(simTime) {
    if (session.swing(simTime, cursor())) audio.whoosh();
  }
  const input = createInput(window, {
    onSwing: (eventMs) => {
      if (playing() && !clock.paused) swingAt(clock.simTimeAt(eventMs));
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
    onRelease: (eventMs) => {
      touching = true;
      if (!playing() || clock.paused) return;
      // Once the ball has arrived the swing couldn't connect, so holding on lets a pitch go.
      const simTime = clock.simTimeAt(eventMs);
      if (simTime < session.arrivalTime) swingAt(simTime);
    },
    onPause: () => setPaused(!clock.paused),
    onMute: toggleSound,
  }, mouse);
  // Browsers keep the page silent until the first click or key press, so the
  // opening menu's music waits for one. A click on Play ball has already started
  // the round by the time it gets here. Enter and Space on a button arrive as clicks.
  const menuMusic = (event) => {
    if (playing() || ['Enter', 'Space', 'Escape'].includes(event.code)) return;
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
  requestAnimationFrame(frame);
}
