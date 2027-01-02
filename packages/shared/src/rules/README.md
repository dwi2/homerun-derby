# Rules

How each pitch plays out: the throw, the swing, the hit and where the ball goes. What it counts for is up to each game, which gives `session.js` its own score to keep.

Nothing here knows about drawing, sound or the page, so it all runs in Node, where the tests use it. It may import only `../config.js` and `../parks/`, and `test/folders.test.js`, in the top folder, checks that.

| File | Job |
|---|---|
| `session.js` | Runs a round in fixed steps: windup, pitch, flight, result. Start here. |
| `visitors.js` | Picks the visiting club |
| `clock.js` | Turns browser timestamps into fixed game steps |
| `pitching.js` | Picks each pitch and finds the throw that puts it on target |
| `bat.js` | The shape of the bat, how it leans and how far it can reach |
| `contact.js` | What a swing does to the ball |
| `aero.js` | Drag and spin in the air |
| `physics.js` | Rapier: the ball, ground, wall and stands. The biggest download, so a game should load it late. |
