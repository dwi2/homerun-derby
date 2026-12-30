# Phone support

**Why:** let people play on iPhones and Android phones, from the same web page.

**Goals:** both batting modes are fully playable by touch, in portrait and landscape, with nothing important hidden or cut off.

**Not included:** an app or home-screen install, offline play, vibration, tilt controls, separate phone difficulty or best scores.

**Must not happen:** desktop play changes; a finger lift the player didn't mean as a swing costs an out.

## Approaches: Aim + timing by touch

| | Trade-off |
|---|---|
| Two thumbs: drag, plus a Swing button | Most precise timing, but needs two hands |
| **Drag and release (chosen by the user)** | One-handed; lifting the finger during a pitch swings |
| Tap the spot | Simplest, but the finger hides the ball and one tap has to aim and time |

## Controls

**Timing:** touch anywhere to swing. The swing counts from when the finger lands.

**Aim + timing:**
- Drag anywhere. The bat moves by as much as the finger moves, not to the finger, so the thumb can stay below the strike zone. The bat stays where it was left between drags and pitches, and can't be dragged off the area around the zone.
- Lifting the finger while a pitch is on its way swings, timed from the lift. A quick tap swings with the bat where it is.
- Lifting at any other time does nothing, so the bat can be placed in several drags during the windup.
- To let a pitch go, don't touch, or keep holding. A lift after the ball has reached the plate doesn't count: that swing could never connect, so it shouldn't cost an out.
- Only the first finger counts. A drag the phone interrupts (a call, a system gesture, the pause menu) never swings.

A mouse and keyboard work exactly as now, including on devices that also have a touchscreen. A stylus works like a finger.

**Buttons:** on touch devices, Pause and Sound buttons sit in the top corner, at least 44 px across. Touching them never swings. The menu says "tap" and "drag" instead of "click" and "mouse", and drops the keyboard hints.

## Screen

- **Camera:** in portrait, the view widens until the batter, zone and pitcher all fit. In short landscape windows it zooms in a little so the pitcher and zone are larger. The camera's position doesn't change, so pitches look the same and stay in front of the batter's eye. Normal desktop window shapes are untouched.
- **Score:** smaller on phones. The mode label moves so it never covers the score.
- **Menu:** compact spacing, and two columns in landscape. Play ball is always visible, even if the settings above it scroll.
- **Notch and browser bars:** everything stays inside the safe area, and heights follow the visible part of the page.
- **Gestures:** no page scrolling, pull-to-refresh, double-tap zoom or text selection during play. The menu still scrolls.
- **Rotating** mid-round just re-fits the view.

## Speed

If frames stay slow for a couple of seconds, lower the drawing resolution in steps, then turn off shadows. This can happen on any device, never changes the game's timing, and isn't undone until the page reloads.

## Where it goes

- `input.js`: finger handling, with tests. `session.js` stays unaware of touch.
- `camera.js`: a pure function from window shape to field of view, with tests.
- `aim.js`, `main.js`, `hud.js`, `index.html`, `style.css`: dragging, buttons, wording and layout.
- `config.js`: drag sensitivity and the camera fitting numbers.
- `README.md`: touch controls; remove "needs a mouse or keyboard".

## Checking it

- Tests: a tap in Timing; drag, lift, early lift, late lift, second finger and interrupted drag in Aim; mouse input unchanged; the batter and zone fit at common phone shapes.
- Simulated phones: small and large iPhone and Android sizes, both orientations, every screen, and a round in each mode by touch.
- By the user, on a real iPhone and Android phone: speed, sound, and how the drag feels. On iPhones the silent switch may also mute the game.
