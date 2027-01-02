# Shared

What every baseball game here is made of. A game imports it by name:

```js
import { PARKS } from '@baseball/shared/parks/parks.js'; // src/parks/parks.js
```

| In `src/` | Job |
|---|---|
| `config.js` | The numbers to tinker with |
| [`rules/`](src/rules/README.md) | How each pitch plays out: pitches, swings, hits and physics |
| [`parks/`](src/parks/README.md) | What each stadium is: distances, walls, shape and uniforms |
| [`stadium/`](src/stadium/README.md) | Drawing the stadium |
| [`scene/`](src/scene/README.md) | Drawing everything else: players, ball, camera and effects |
| [`ui/`](src/ui/README.md) | Controls, units and languages |
| [`sound/`](src/sound/README.md) | Sound and music |

Nothing here may import from a game. `rules/` and `parks/` also know nothing about drawing or the page, so they run in Node, where the tests use them.

`src/rules/session.js` runs the play (windup, pitch, flight, result) in fixed steps of 1/240 s. It doesn't keep score: a game passes in its starting `round` and an `applyResult` that returns the next one. See `games/homerun-derby/src/rules/derby.js`.

## Stadiums

The stadiums are described in `src/parks/parks.js`: distances, wall heights, seats, colours and the dark section behind the pitch. The ball bounces off whatever is described there. To add one, write another description and add it to `PARKS`. A stadium with a `canopy` gets the two-deck grandstand in `src/stadium/grandstand.js`. Its `names` are for the other languages. Parts that only one stadium has are drawn in their own file, as in `src/stadium/taichung.js`, `src/stadium/tainan.js` and `src/stadium/paypaydome.js`. A stadium with a `roof` is closed in, and `gaps` in its `fence` bring the wall nearer between centre and the lines.

## Physics engine

The browser uses `@dimforge/rapier3d`. The tests run in Node, which needs the `-compat` package of the same engine, so keep both at the same version (see `imports` in `package.json`).
