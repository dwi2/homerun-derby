# Home Run Derby Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser home run derby with a 3D stadium, believable ball flight, and Timing and Aim batting modes.

**Architecture:** Pure rule modules (flight, field, contact, pitching, round) feed a headless `session` that runs one whole pitch cycle on Rapier at a fixed step. `main.js` connects that session to Three.js, input, HUD and sound, so all game rules can be tested in Node without a browser.

**Tech Stack:** HTML, CSS, ES modules, Three.js 0.188.0, @dimforge/rapier3d-compat 0.21.0, Node's built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-29-homerun-derby-design.md`

## Global Constraints

- No front-end framework, build step or runtime npm dependencies. `http-server` is the only dev dependency; Python is not used. Libraries live in `vendor/`; nothing loads from a CDN at runtime.
- Metres, seconds, radians internally, except names ending in `Mph`, `Deg`, `Rpm`, `Ft`. Home plate is the origin; `-z` centre field, `+x` right field, `+y` up. Vectors are plain `{x, y, z}`.
- Physics step is 1/240 s. Tunable numbers live only in `src/config.js`.
- `config, aero, field, contact, pitching, game, clock, session` import neither three nor DOM APIs. Randomness comes in as `rng: () => number` in [0, 1).
- `three` resolves through the import map; Rapier is imported by relative path (`../vendor/rapier/rapier.mjs`).
- Timing is the default mode. A round is 10 outs; every swing that isn't a homer is an out; taking a pitch is free.
- Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

Two files are added to the spec's list: `src/clock.js` (fixed step, click timing) and `src/session.js` (pitch cycle).

## Review Focus

1. **Clicks land between frames:** judge a swing by the event's timestamp, not the next frame, or timing is off by up to 16 ms (Task 5).
2. **Extra clicks:** clicks during windup or flight, double clicks, and clicks on menu buttons never swing or cost an out (Tasks 5, 6).
3. **Frame hitch or hidden tab:** the game pauses or slows; the ball never jumps past the batter (Task 5).
4. **Ball that never settles:** every hit resolves within 12 s, so a round can't get stuck (Task 5).
5. **Blocked or corrupt `localStorage`:** the game still plays, with bests treated as zero (Task 7).

---

### Task 1: Project setup and flight model

**Files:** Create `package.json`, `.gitignore`, `vendor/three/{three.module.js,three.core.js,LICENSE}`, `vendor/rapier/{rapier.mjs,LICENSE}`, `src/config.js`, `src/aero.js`. Test: `test/aero.test.js`.

**Interfaces, produces:**
- `CONFIG` with groups `ball {mass: 0.145, radius: 0.0366}`, `air {density: 1.2, cd: 0.39}`, `gravity: 9.81`, `step: 1/240`, plus the groups later tasks add.
- `MPH = 0.44704`, `FT = 0.3048`, `DEG = Math.PI / 180`, `RPM = 2 * Math.PI / 60` from `config.js`.
- `aeroAccel(vel, spin) -> vec`: drag plus lift, without gravity. `spin` is an angular velocity vector; lift points along `spin x vel`, so `+x` spin lifts a ball travelling `-z`. Zero speed or spin must not give NaN.
- `stepFlight({pos, vel, spin}, dt) -> {pos, vel, spin}`: velocity first, then position.
- `simulateFlight(state) -> {pos, time, distanceFt}`: runs to field level, 15 s at most.

- [ ] **Step 1: Vendor the libraries.** `npm pack` both pinned versions in the scratchpad, extract, and copy the files listed. Take Rapier's licence from its GitHub repo if the package has none. `package.json`: `"type": "module"`, `"private": true`, scripts `start` = `http-server . -a 127.0.0.1 -p 8000 -c-1` and `test` = `node --test`.
- [ ] **Step 2: Write failing tests**

```js
// hit(ev, la, rpm): from {0,1,0} toward -z with +x spin
test('100 mph at 28 deg carries 385-405 ft', () => {
  const { distanceFt } = simulateFlight(hit(100, 28, 2000));
  assert.ok(distanceFt > 385 && distanceFt < 405, `${distanceFt}`);
});
test('backspin adds carry', () =>
  assert.ok(simulateFlight(hit(100, 28, 2000)).distanceFt > simulateFlight(hit(100, 28, 0)).distanceFt + 15));
test('a ball at rest has no aero force', () =>
  assert.deepEqual(aeroAccel({x:0,y:0,z:0}, {x:200,y:0,z:0}), {x:0,y:0,z:0}));
```

- [ ] **Step 3:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 4:** Implement `config.js` and `aero.js` with the spec's `Cd` and `Cl`.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit `feat: add vendored libraries and ball flight model`.

### Task 2: Field, contact and pitching rules

**Files:** Create `src/field.js`, `src/contact.js`, `src/pitching.js`; extend `src/config.js`. Test: `test/field.test.js`, `test/contact.test.js`, `test/pitching.test.js`.

**Interfaces**
- Consumes: Task 1 exports.
- Produces, `field.js`:
  - `sprayDeg(pos) -> number` (0 centre, negative left); `isFair(pos) -> boolean` (`abs <= 45`)
  - `fenceDistance(deg) -> metres` = `(400 - 70 * (deg/45)^2) * FT`
  - `fenceEvent(prev, cur) -> 'homer' | 'wall' | 'pole' | null` for one airborne step. The crossing point is interpolated. Wall top is 3 m; poles are 12 m high at ±45 degrees with a 0.3 m hit radius.
- Produces, `contact.js`:
  - `resolveContact({dt, dy, dx}) -> null | {exitVelocityMph, launchAngleDeg, sprayDeg, spinRpm}`; null is a miss
  - `launchState(hit, pos) -> {pos, vel, spin}`
  - `timingOffsets(dt, rng) -> {dy, dx}`: normal noise, `dy` = 0.03 + sd `0.006 + 0.25*abs(dt)`, `dx` sd 0.04
  - `aimOffsets(cursor, ballPos) -> {dy, dx}`: `dy = (ball.y - cursor.y) * 0.5`, `dx = (ball.x - cursor.x) * 0.5`
- Produces, `pitching.js`:
  - `choosePitch(mode, rng) -> {type, speedMph, spin, target: {x, y, z: 0}}`; `mode` is `'timing' | 'aim'`
  - `solveRelease(pitch) -> {pos, vel, spin, time}`; `time` is seconds until `z = 0`

Pitch values: release `{x: -0.5, y: 1.8, z: -16.8}`. Zone: `x` ±0.216, `y` 0.5 to 1.05. Timing targets stay inside the zone, 60-70 mph, light backspin fastballs. Aim targets may miss the zone by up to 0.1 m, 68-82 mph, choosing evenly among fastball (backspin), curve (topspin) and slider (sidespin).

- [ ] **Step 1: Write failing tests**

```js
// field: airborne steps straddling the fence
assert.equal(fenceEvent({x:0,y:3.5,z:-121.8}, {x:0,y:3.5,z:-122.1}), 'homer');
assert.equal(fenceEvent({x:0,y:2.5,z:-121.8}, {x:0,y:2.5,z:-122.1}), 'wall');
assert.equal(fenceEvent({x:0,y:9,z:-50}, {x:0,y:9,z:-50.2}), null);
// also: beyond 45 deg -> null; within 0.3 m of a pole below 12 m -> 'pole'

// contact
assert.equal(resolveContact({dt:0.091, dy:0.03, dx:0}), null);
assert.equal(resolveContact({dt:0, dy:0.07, dx:0}), null);
assert.equal(resolveContact({dt:0, dy:0.03, dx:0.26}), null);
assert.ok(resolveContact({dt:-0.03, dy:0.03, dx:0}).sprayDeg < 0);   // early pulls left
assert.ok(resolveContact({dt:0.03, dy:0.03, dx:0}).sprayDeg > 0);
const best = resolveContact({dt:0, dy:0.03, dx:0});
assert.ok(best.exitVelocityMph > resolveContact({dt:0.04, dy:0.03, dx:0}).exitVelocityMph);
assert.ok(best.launchAngleDeg > 25 && best.launchAngleDeg < 30);
assert.ok(launchState(best, {x:0,y:1,z:0}).vel.z < 0);

// calibration: 4000 seeded swings with normal timing error, flown with stepFlight + fenceEvent
assert.ok(homerRate(0.010) >= 0.40 && homerRate(0.010) <= 0.60);
assert.ok(homerRate(0.050) < 0.25);

// pitching: 200 seeded pitches per mode
// stepping solveRelease(p) to z = 0 lands within 0.02 m of p.target in x and y,
// arrival matches .time within one step, and speeds stay in each mode's range
```

- [ ] **Step 2:** Run `npm test`. Expected: the new files FAIL, module not found.
- [ ] **Step 3:** Implement the three modules using the spec's contact table. For `solveRelease`, aim straight at the target, fly it with `stepFlight`, move the aim point by the miss, and repeat (8 passes at most), keeping speed fixed.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. If calibration misses its range, change `config.js` constants, not the tests.
- [ ] **Step 5:** Commit `feat: add field, contact and pitching rules`.

### Task 3: Round scoring

**Files:** Create `src/game.js`. Test: `test/game.test.js`.

**Interfaces, produces:** `createRound(mode) -> round`, a plain object `{mode, outs: 0, homers: 0, longestFt: 0, totalFt: 0, over: false, last: null}`; `applyResult(round, result) -> round` (new object). `result` is `{kind: 'homer' | 'inPlay' | 'foul' | 'miss' | 'take', distanceFt?, hit?}`. `totalFt` sums homers only.

- [ ] **Step 1: Write failing tests:** ten misses give `outs === 10` and `over === true`; nine do not; `take` changes only `last`; `foul` and `inPlay` each add one out; homers of 400 and 430 ft give `homers 2, longestFt 430, totalFt 830, outs 0`; results after `over` are ignored.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `game.js`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add round scoring`.

### Task 4: Rapier ball and ballpark

**Files:** Create `src/physics.js`. Test: `test/physics.test.js`.

**Interfaces**
- Consumes: `aeroAccel`, `fenceDistance`, `CONFIG`.
- Produces: `async createPhysics() -> {launch(state), step(), hold(pos), ball() -> {pos, vel}, touched() -> boolean}`. `touched()` is true once the ball has hit any collider since `launch`. `hold` parks the ball with no motion.

- [ ] **Step 1: Write failing tests**
  - A 100 mph / 28 degree hit stepped in Rapier reaches field level within 1% of `simulateFlight`'s distance.
  - A 120 mph, 1 degree liner hit from 1.5 m at spray 0, 20 and -44 degrees never gets more than 0.5 m past `fenceDistance`. Launch it 10 m short of the wall so it arrives in the air.
  - A dropped ball bounces, ends above `y = 0`, and sets `touched()`.
  - A second `launch` resets `touched()` and position.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. Ball: dynamic sphere, CCD on, no damping in flight. Apply `aeroAccel * mass` as a force each step until `touched()`, then switch to rolling damping. Colliders: ground slab, wall as short cuboid segments following `fenceDistance` over ±45 degrees, two poles, and sloped stands behind the wall.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add Rapier ball and ballpark colliders`.

### Task 5: Clock and pitch cycle

**Files:** Create `src/clock.js`, `src/session.js`. Test: `test/clock.test.js`, `test/session.test.js`.

**Interfaces**
- Consumes: everything above.
- Produces, `clock.js`: `createClock() -> {advance(nowMs) -> steps, simTimeAt(eventMs) -> seconds, alpha, pause(), resume(nowMs), paused}`. One frame adds at most 0.1 s of game time.
- Produces, `session.js`: `createSession({physics, mode, rng}) -> session`:
  - `tick() -> event[]`: advances one step. Events: `{type: 'windup' | 'release' | 'swing' | 'contact' | 'homer' | 'result' | 'roundOver', ...}`; `contact` carries `hit`; `result` carries the Task 3 result.
  - `swing(simTime, cursor) -> boolean`: true only if accepted. `cursor` is `{x, y}` on the `z = 0` plane; Timing mode ignores it.
  - Readable: `phase` (`'windup' | 'pitch' | 'flight' | 'result' | 'over'`), `phaseTime`, `time`, `round`, `pitch`, `arrivalTime`, `swingInfo` (`null | {start, contactAt, hit}`), `ballPos`, `prevBallPos`.

Rules: windup lasts 1.6 s. `dt = simTime + 0.150 - arrivalTime`. On a hit, `contactAt = arrivalTime` and the ball launches from where it is then; on a miss, `contactAt = start + 0.150`. Without a hit, the pitch resolves 0.4 s after arrival as `miss` or `take`. A hit resolves at the first of: `fenceEvent` homer or pole (homer), wall or any touch (`inPlay` if fair there, else `foul`), or 12 s. Homer distance is `simulateFlight` from the launch state; other hits use the distance where they resolved. The ball keeps moving during `result`, which lasts 2.5 s, or 4 s for a homer.

- [ ] **Step 1: Write failing tests**
  - Clock: 1000 ms in 60 Hz frames gives 240 ±1 steps; a 5 s gap gives at most 24; no steps while paused, and no catch-up after `resume`; `simTimeAt` for an event 8 ms after the last frame is 0.008 s later than for that frame.
  - Session, run with real physics and a seeded `rng`: a swing at `arrivalTime - 0.150` gives a `contact` event with `abs(sprayDeg) < 1`; swinging 0.04 s earlier sprays left; no swing gives `take` and 0 outs; swings during windup and flight return false; a second swing on one pitch returns false and costs one out in total.
  - Every hit resolves within 12 s across 50 seeded swings with timing error up to ±0.09 s.
  - A full round of late swings (`dt = 0.12`) ends with `roundOver` at exactly 10 outs, and `tick()` does nothing more.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement both modules.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add game clock and pitch cycle`.

### Task 6: Playable grey-box

**Files:** Create `index.html`, `style.css`, `src/main.js`, `src/camera.js`, `src/hud.js`, `src/input.js`, and first versions of `src/stadium.js` and `src/players.js`. Test: `test/input.test.js`.

**Interfaces**
- Consumes: `createClock`, `createSession`, `createPhysics`.
- Produces:
  - `createStadium(scene) -> {update(dt), celebrate()}`
  - `createPlayers(scene) -> {update(session, renderTime)}`
  - `createCameraRig(camera) -> {update(session, ballPos, dt)}`
  - `createHud(root) -> {showTitle(bests), update(round), showHit(hit), showResult(result), showSummary(round, isBest), showPause(on), showError(message), onStart(fn(mode)), onResume(fn)}`
  - `createInput(target, {onSwing(eventMs, clientX, clientY), onPause, onMute, onMove})`
  - `isSwingEvent(event) -> boolean`: true for primary `pointerdown` or non-repeating `Space`, false if `event.target.closest('button, .panel')` matches

- [ ] **Step 1: Write a failing test** for `isSwingEvent` with stub events: left press true; right press false; `Space` true; repeated `Space` false; either event from inside a button false.
- [ ] **Step 2:** Run `npm test` (FAIL), implement `isSwingEvent`, run again (PASS).
- [ ] **Step 3: Page and HUD.** Import map: `three` to `./vendor/three/three.module.js`. HUD per the spec's readouts: homers, outs `n/10`, best, mode, then exit velocity, angle and distance after contact. The title screen offers Timing (selected) and Aim, with Aim disabled until Task 7. `main.js` loads modules with dynamic `import()` inside try/catch, so a WebGL or Rapier failure calls `showError`.
- [ ] **Step 4: Scene.** Flat field, wall, foul lines, poles, plate, mound, visible ball with shadow, and block figures. The pitcher's arm reaches the release point on `release`; the bat's sweet spot reaches the ball at `swingInfo.contactAt`. Camera: behind the plate near `{0, 1.7, 3.4}`, follows the ball in `flight`, returns on `windup`.
- [ ] **Step 5: Loop.** Render the ball between `prevBallPos` and `ballPos` using `alpha`. Pause on `Esc`, window blur and hidden tab.
- [ ] **Step 6: Check in the browser.** With `npm start`, play a full Timing round. Expected: no console errors, bat meets ball, the ball stays in frame, clicking Start doesn't swing, pause and resize work.
- [ ] **Step 7:** Commit `feat: playable Timing mode`. **Stop and ask the user to play it before continuing.**

### Task 7: Aim mode and saved bests

**Files:** Create `src/storage.js`; modify `src/main.js`, `src/hud.js`, `src/input.js`, `index.html`, `style.css`. Test: `test/storage.test.js`.

**Interfaces, produces:** `createStorage(backend) -> {getBest(mode) -> {homers, longestFt}, saveRound(round) -> boolean}`; true means a new best (more homers, or equal homers with a longer longest). A 0-homer round is never a best. `backend` is a function returning `localStorage`, because reading that property can itself throw.

- [ ] **Step 1: Write failing tests:** a new best saves and reads back; modes stay separate; a tie on homers compares `longestFt`; corrupt JSON gives zeros; a backend that throws on access, read or write gives zeros and never throws.
- [ ] **Step 2:** Run `npm test` (FAIL), implement, run again (PASS).
- [ ] **Step 3: Aim mode.** Project the mouse onto the `z = 0` plane with a raycast and pass it to `session.swing`. Show the strike zone and a bat-shaped cursor. Add a title hint: "Aim just under the ball for lift". Enable the mode choice on the title and summary screens only.
- [ ] **Step 4: Check in the browser.** Aiming below the ball lifts it, aiming above drives it down, far off misses; bests survive a reload.
- [ ] **Step 5:** Commit `feat: add Aim mode and saved bests`.

### Task 8: Spectacle, tuning and README

**Files:** Modify `src/stadium.js`, `src/players.js`, `src/camera.js`, `src/main.js`, `src/config.js`; create `src/audio.js`, `README.md`.

**Interfaces, produces:** `createAudio() -> {unlock(), crack(strength 0..1), cheer(), groan(), toggleMute() -> boolean}`. `unlock` runs on the Start click, as browsers require; if Web Audio is missing, every method does nothing.

- [ ] **Step 1: Stadium.** Night sky, light towers with bloom-free glow sprites, mown-grass and dirt canvas textures, tiered stands, scoreboard, instanced crowd that jumps on `celebrate()`, and one shadow-casting light focused on the infield.
- [ ] **Step 2: Players.** Jointed mannequins: pitcher windup, stride, throw and follow-through; right-handed batter stance, load, swing and follow-through. Bat still meets ball at `contactAt`.
- [ ] **Step 3: Sound and celebration.** Crack scaled by exit velocity, crowd murmur, cheer and fireworks on homers.
- [ ] **Step 4: README.** How to run, controls, both modes, and a "where to tinker" table for `config.js`.
- [ ] **Step 5: Full check.** `npm test` passes. Play a round in each mode and go through the spec's browser checklist, measuring frame rate during a homer (target 60 fps). Report anything that can't be measured.
- [ ] **Step 6:** Commit `feat: add stadium, animated players and sound`.
