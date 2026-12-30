import { createHud } from './hud.js';
import { createStorage } from './storage.js';
import { unitsFor } from './units.js';

const storage = createStorage(() => window.localStorage);
const units = unitsFor(navigator.language);
const hud = createHud(document, storage.getBest, units);

try {
  await start();
} catch (error) {
  console.error(error);
  hud.showError('3D graphics or physics failed to load. Check that WebGL is turned on in your browser, then reload.');
}

async function start() {
  // Loaded here so that a failure reaches the message above.
  const [THREE, { CONFIG }, { isCrushed }, { createPhysics }, { createSession }, { createClock }, { createInput }, { createStadium }, { createPlayers }, { createCameraRig }, { createAim }, { createEffects }, { createAudio }, { crowdReaction }] =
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
      import('./effects.js'),
      import('./audio.js'),
      import('./crowdvoice.js'),
    ]);

  const physics = await createPhysics();
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600);
  const rig = createCameraRig(camera);
  const stadium = createStadium(scene, units);
  const players = createPlayers(scene);
  const effects = createEffects(scene);
  const audio = createAudio();
  const aim = createAim(scene, camera);
  const mouse = { x: window.innerWidth / 2, y: window.innerHeight * 0.6 }; // mid-zone
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(CONFIG.ball.radius, 24, 16),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35 }),
  );
  ball.castShadow = true;
  scene.add(ball);

  let clock = createClock();
  let session = null;
  let lastFrame = performance.now();
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const playing = () => session !== null && session.phase !== 'over';

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  function setPaused(on) {
    if (!playing() || on === clock.paused) return;
    if (on) {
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
      effects.celebrate();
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

  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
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
      players.update(session, session ? session.time + (alpha - 1) * CONFIG.step : 0, bats, throws);
      drawBall(alpha);
      rig.update(session, ball.position, dt, bats);
      stadium.update(dt);
      effects.update(dt, ball.position);
      if (session?.phase === 'flight') effects.trail(ball.position);
      const batting = playing() && ['windup', 'pitch'].includes(session.phase);
      const aiming = batting && session.round.mode === 'aim';
      const review = playing() ? session.pitchReview : null;
      // Once you swing, the bat stays where you swung it.
      const bat = review?.bat ?? (aiming ? session.swingInfo?.cursor ?? aim.cursorAt(mouse.x, mouse.y) : null);
      aim.update({ showZone: batting || Boolean(review), bat, ball: review?.ball }, bats);
      document.body.classList.toggle('aiming', aiming);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  function startRound({ mode, difficulty, bats, throws }) {
    rig.snapHome(); // it may still be out where the last round's final hit landed
    clock = createClock();
    session = createSession({ physics, mode, difficulty, bats, throws, rng: Math.random });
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
  hud.onStartOver(() => {
    session = null;
    clock = createClock(); // the old one is paused
    rig.snapHome();
    stadium.showScore();
    effects.trail(null);
    audio.stopRocket();
    audio.pause(false);
    audio.music(true);
    hud.showPause(false);
    hud.showTitle();
  });
  hud.onResume(() => setPaused(false));
  createInput(window, {
    onSwing: (eventMs, x, y) => {
      if (playing() && !clock.paused) {
        const swung = session.swing(clock.simTimeAt(eventMs), aim.cursorAt(x, y));
        if (swung) audio.whoosh();
      }
    },
    onMove: (x, y) => Object.assign(mouse, { x, y }),
    onPause: () => setPaused(!clock.paused),
    onMute: () => hud.showMuted(audio.toggleMute()),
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

  resize();
  hud.showTitle();
  requestAnimationFrame(frame);
}
