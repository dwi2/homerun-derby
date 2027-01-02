# Rules

How a round plays out: the pitch, the swing, the hit, where the ball goes and what it counts for.

Nothing here knows about drawing, sound or the page, so it all runs in Node, where the tests use it. It may import only `../config.js` and `../parks/`, and `test/folders.test.js` checks that.

| File | Job |
|---|---|
| `session.js` | Runs a round in fixed steps: windup, pitch, flight, result. Start here. |
| `derby.js` | A session that keeps the derby's score |
| `game.js` | The score: homers, outs and practice stats |
| `unlock.js` | Which rounds earn a hidden stadium |
| `visitors.js` | Picks the visiting club |
| `clock.js` | Turns browser timestamps into fixed game steps |
| `pitching.js` | Picks each pitch and finds the throw that puts it on target |
| `bat.js` | The shape of the bat, how it leans and how far it can reach |
| `contact.js` | What a swing does to the ball |
| `aero.js` | Drag and spin in the air |
| `physics.js` | Rapier: the ball, ground, wall and stands. The biggest download, so `app.js` loads it late. |
