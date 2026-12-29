# Crushed-hit feedback: design

## Why

When a player hits the sweet spot and the ball will very likely go out, they should feel rewarded straight away. Today contact has no visual effect, and the celebration starts about 5 seconds later, when the ball clears the fence.

**Decided by the user:** the player should *hope* until the ball clears the wall, and gets both a burst at the bat and a comet ball.

## Goals

- A great swing feels great at the moment of contact.
- The flight is exciting to watch, and the ball might always go out.

**Must not happen:** any effect between contact and the wall that differs between a homer and a near miss.

**Not included:** changes to hit physics, scoring, sound, fireworks or the readout; new settings or menus.

## Approaches

| | Trade-off |
|---|---|
| Burst at the bat | Physical, but leaves about 4.5 s of ordinary flight |
| Comet ball | Fills the wait, but contact feels no different |
| **Both (chosen by the user)** | Most to build and tune; rewards the swing and carries the hope |

## When it fires

A hit is "crushed" when all three are true. The numbers live in `config.js`.

- exit velocity is at least 98 mph
- launch angle is 20 to 42 degrees
- it is heading fair (spray within 45 degrees)

In simulated swings on Normal, about 2 in 3 crushed hits went out, about 99% of homers were crushed, and every crushed hit that stayed in came down within 30 ft of the wall. The rule uses only the hit itself. It never looks up whether the ball will go out.

## What the player sees

1. **Contact.** The game freezes for 0.08 s with the bat on the ball. A white-gold flash and a spray of sparks come off the barrel, and the camera kicks slightly. All of it is over within 0.5 s. The crack sound plays at once, not after the freeze.
2. **Flight.** The ball glows gold and drags a thick golden trail in place of the thin white one. The glow stays visible at any distance.
3. **Ending.**
   - Homer: the ball keeps burning into the stands under the usual fireworks.
   - Stays in: the glow fades over 0.5 s as the result appears.

Every other hit looks as it does today.

**Reduced motion:** if the player's system asks for less motion, skip the freeze, flash and camera kick, and keep the sparks and comet.

## Where it goes

- `src/config.js`: the thresholds and effect timings
- `src/contact.js`: `isCrushed(hit)`, a pure function
- `src/clock.js`: a short hold that stops game steps while drawing continues; pausing during a hold still works
- `src/effects.js`: the burst and comet, reusing `glowTexture()`
- `src/camera.js`: the kick, which must fade fully and never shift the camera's resting position
- `src/main.js`: starts them on `contact`, fades the comet on `result`, clears everything on `windup` and on a restarted round

## Left to the builder

Spark count, sizes, exact colours, trail length and kick strength, tuned by looking at it in the game.

## Checking it

- Tests: `isCrushed` at each threshold; seeded swings in both modes keep the share that goes out between 55% and 75%, with near misses within 30 ft of the wall; the clock hold stops steps for the right time and survives a pause.
- In the browser: a crushed homer, a crushed near miss, an ordinary hit, a restart mid-flight, a pause mid-freeze, and reduced motion.
- The user judges the feel.
