# Home Run Derby: design and build plan

## Context

A personal, just-for-fun/learning project: a home run derby that runs entirely in the browser with plain HTML, CSS and JS (no front-end framework; game libraries allowed). The appeal is **realistic spectacle**: a 3D stadium seen from behind the plate, believable ball flight, and exit velocity / launch angle / distance readouts. The folder is currently empty and not a git repo.

**Success:** a perfect swing feels great, every result has a visible cause, and the code is easy to read and tinker with.
**Failure even if it works:** scripted-feeling outcomes, homers that ignore timing, or code buried under tooling.

## Decisions

**Chosen by you**
- Three.js for rendering + Rapier for physics.
- Two switchable modes: **Timing** (default) and **Aim + timing** (harder).
- Stylized, jointed players built and animated in code; no downloaded models.
- For your own computer: mouse and keyboard.

**Proposed by me (correct any of these)**
- Round: 10 outs. Any swing that isn't a homer is an out, including fouls and misses. Taking a pitch is free.
- Track homers, longest and total distance. Best score per mode in `localStorage`. Mode can change only between rounds.
- Night game under lights; fence 330 ft at the lines, 400 ft at centre, 3 m high.
- Sounds (bat crack, crowd) synthesized with Web Audio; `M` mutes.
- Libraries come from npm at pinned versions (they were first copied into `vendor/`) and load straight from `node_modules/`, so there was no compile step. Since 2026-12-30, Vite bundles them so that the game loads faster on phones. A GitHub Actions workflow tests and publishes the site.
- `git init` the folder, with commits per milestone.

**Not included:** multiplayer, online leaderboards, real teams/players, fielders, wind UI.

**Added after the first playtest (you)**
- Three difficulty levels in both batting modes: Easy, Normal (default) and Hard. Hard is the original tuning; the contact table below uses its 90 ms window. Levels change the timing window, pitch speed and Timing-mode luck. Best scores are kept per mode and level.
- The batter can hit left- or right-handed (default right). A left-hander is mirrored: early swings pull to right field. Best scores don't depend on the side.
- The pitcher can be left- or right-handed (default right). A left-hander is mirrored: the release point and slider break switch sides. Best scores don't depend on this either.
- The pause menu can also drop the round and go back to the main menu, to change the mode, difficulty, batter or pitcher. A dropped round doesn't count toward best scores.
- Phones: touch controls and layouts for both orientations. See `2026-12-30-phone-support-design.md`.
- A choice of stadiums. See `2026-12-30-stadium-carousel-design.md`.
- Foul territory has seats close to the lines and behind home plate, plus a dugout with players on each side.

## Approaches considered

| | Trade-off |
|---|---|
| **Three.js + Rapier (chosen)** | Bounces and collisions built in; we add drag, lift and bat contact |
| Three.js + own physics (my recommendation) | Most tunable, but we'd write all collision checks |
| Babylon.js | All-in-one, but a larger engine to learn |

## How it works

**Units and axes:** metres, seconds. Home plate is the origin, `-z` is centre field, `+x` is right field, `+y` is up. The UI shows mph and feet for US locales, and km/h and metres everywhere else.

**Physics:** fixed 1/240 s step with an accumulator; rendering interpolates between steps. Rapier owns the ball (continuous collision detection on) and fixed colliders for ground, wall, foul poles and stands. Each step we apply drag and spin lift: `Cd = 0.39`, `Cl = 1 / (2.32 + 0.4 / S)`, where `S = spin * radius / speed`.

**Shared flight function:** `aero.js` also has a pure stepper with the same integration. It finds the pitch's release velocity for a chosen target and projects a homer's distance to field level, even if the ball lands in the stands.

**Pitches:** a target in or near the strike zone plus type, speed and spin. Timing mode: 60-70 mph, mostly straight. Aim mode: 68-82 mph with breaking balls.

**Swing:** a click has a nominal 150 ms to contact. Timing error `dt = (click + 150 ms) - plate arrival`. The swing animation is stretched or squeezed so the bat visibly meets the ball on arrival. Contact is our own calculation, not a Rapier bat collision.

Contact rules, with `dy` = how far the bat is below the ball's centre and `dx` = distance from the sweet spot:

| Output | Rule |
|---|---|
| Miss | `abs(dt) > 90 ms`, `abs(dy) >= 0.0696 m`, or `abs(dx) > 0.25 m` |
| Normal angle `n` | `asin(dy / 0.0696)` |
| Exit velocity | `112 mph * sqrt(cos n) * (1 - 0.5*(dt/90ms)^2) * (1 - 0.5*(dx/0.25)^2)` |
| Launch angle | `8 + 0.75 * n` degrees |
| Spray | `dt/90ms * 60` degrees; early pulls left, late goes right; foul beyond 45 |
| Spin | `600 + 55000*dy` rpm, clamped to -2000..3200 |

- **Timing mode:** `dy` = 0.03 m plus random error that grows with `abs(dt)`; `dx` is small random error.
- **Aim mode:** `dy` and `dx` come from the mouse cursor on the strike-zone plane, scaled by a forgiveness constant.

A quick numeric simulation of these rules (before Rapier) gave about 390 ft at 100 mph / 28 degrees and 415-425 ft at 105 mph / 28 degrees. In Timing mode, homer rates were about 50% with 10 ms typical timing error, 22% at 35 ms and 11% at 70 ms.

**Homer:** the ball crosses the fence line fair and above the wall before touching the ground, or hits a foul pole on the fly.

**Round flow:** `title -> windup -> pitch -> (take | swing) -> flight -> result -> windup ... -> summary`. Camera sits behind the plate, follows the ball on contact, then returns.

**Controls:** click or Space swings, mouse aims (Aim mode), `M` mutes, `Esc` pauses. Losing tab focus also pauses.

**Startup problems:** if WebGL or Rapier fails to load, show a readable message instead of a blank page.

## Files

```
index.html            page, HUD markup, import map for three
style.css             HUD, title and summary screens
package.json          "type": "module"; scripts: start, test; http-server for development
README.md             how to run, controls, where to tinker
scripts/build-site.js copies the game and library files into _site/ for publishing
src/config.js         every tunable number in one place
src/aero.js           drag/lift and pure flight stepper       (no three, no DOM)
src/contact.js        timing + bat offset -> launch           (no three, no DOM)
src/pitching.js       pitch choice and release velocity       (no three, no DOM)
src/game.js           round state machine and scoring         (no three, no DOM)
src/field.js          fence shape, fair/foul, homer checks    (no three, no DOM)
src/physics.js        Rapier world, ball, colliders
src/stadium.js        field, wall, stands, crowd, lights
src/players.js        batter and pitcher figures + animation
src/camera.js         batting, follow and return shots
src/hud.js  src/input.js  src/audio.js  src/storage.js
src/main.js           wiring and frame loop
test/*.test.js        Node's built-in test runner
```

`src/physics.js` imports Rapier by relative path so the same file runs in the browser and in Node tests. The crowd uses instanced meshes to keep frame rate high.

## Build order

1. **Record the design:** `git init`, save this design as `docs/superpowers/specs/2026-12-29-homerun-derby-design.md`, then use the `writing-plans` skill for the step-by-step plan.
2. **Setup:** page, vendored libraries, import map, empty scene, test script.
3. **Core rules, test first:** `config`, `aero`, `field`, `contact`, `pitching`, `game`.
4. **Rapier:** ball, forces and colliders, tested headless against the pure stepper.
5. **Playable grey-box:** pitch, Timing swing, flight, camera, HUD, full 10-out round. *You try it here, before any polish.*
6. **Aim mode:** cursor, contact input, mode switch, saved bests.
7. **Spectacle:** stadium, lights, crowd, jointed players, homer celebration, sound.
8. **Tuning and README.**

## Verification

**Automated (`npm test`)**
- Flight: 100 mph / 28 degrees / 2000 rpm carries 385-405 ft; Rapier and the pure stepper agree within 1%.
- Pitches cross the plate within 2 cm of their target.
- Contact: early pulls, late goes opposite, large errors miss, perfect timing gives the highest exit velocity.
- A 120 mph ball never passes through the wall.
- Homer checks: fair, foul, wall-scraper, bounce over the fence (not a homer), foul pole.
- Rounds end at exactly 10 outs; taken pitches cost nothing.
- Simulated Timing-mode homer rate: 40-60% at 10 ms error, under 25% at 50 ms.

**In the browser:** run `npm install` once, then `npm start` (runs the `http-server` package on 127.0.0.1:8000 with caching off), open `http://localhost:8000`, then:
- play a full round in each mode, checking that the bat visibly meets the ball and the camera keeps it in frame;
- reload to confirm best scores persist; check pause, mute and window resize;
- confirm no console errors and a steady 60 fps on this machine.
