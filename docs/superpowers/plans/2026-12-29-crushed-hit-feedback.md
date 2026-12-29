# Crushed-hit feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Reward a crushed hit with a burst at the bat and a comet ball, without revealing whether it will go out.

**Architecture:** A pure rule (`isCrushed`) decides from the hit alone. `main.js` reacts to the existing `contact`, `result` and `windup` events; the session doesn't change. The freeze is a hold in the clock, so drawing continues while game steps stop.

**Tech Stack:** Three.js, Node's test runner. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-29-crushed-hit-feedback-design.md`

## Global Constraints

- Crushed: at least 98 mph, launch 20 to 42 degrees, spray within 45 degrees.
- Freeze 0.08 s; burst over within 0.5 s; comet fade 0.5 s.
- Nothing between contact and the wall may depend on the outcome.
- Reduced motion: no freeze, flash or kick; keep sparks and comet.
- Ordinary hits look as they do today.
- Leave changes uncommitted; the user hasn't asked for commits.

## Review Focus

- Contact lands mid-frame: the ball must freeze on the bat, not a few steps past it (Task 1 test).
- Pausing during the freeze: the rest of the freeze resumes afterwards (Task 1 test).
- Restarting mid-flight: no comet, sparks or kick left over (Task 2 browser check).
- Slow or fast displays: the comet is the same length in seconds (Task 2, sampled by time).
- Repeated kicks: the camera returns exactly to its resting place (Task 2 browser check).

### Task 1: Rule and freeze

**Files:** `src/config.js`, `src/contact.js`, `src/clock.js`; tests in `test/contact.test.js`, `test/clock.test.js`

**Produces:** `CONFIG.crushed`, `isCrushed(hit) -> boolean`, `clock.hold(seconds, unusedSteps = 0)`; time rewinds past the unused steps.

- [ ] Write failing tests: each threshold on both sides; 55-75% of crushed hits go out in both modes, others within 30 ft of the wall; hold stops steps for its length, rewinds unused steps, and survives a pause.
- [ ] Implement, then run `npm test`: all pass.

### Task 2: Burst, comet and kick

**Files:** `src/effects.js`, `src/camera.js`, `src/main.js`

**Produces:** `effects.crush(pos, { flash })`, `effects.fade()`, `effects.update(dt, ballPos)`, `rig.kick()`. `effects.trail(null)` clears the burst and comet too.

- [ ] Implement. The kick is an offset added after the camera's own easing, so it never shifts the resting position.
- [ ] Check in headless Chrome with screenshots: crushed homer, crushed near miss, ordinary hit, restart mid-flight, pause mid-freeze, reduced motion, no console errors.
- [ ] Run `npm test` again.
