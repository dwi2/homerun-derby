# Rules

What makes it a home run derby: the outs, the homers and the stadium to earn. How a pitch, a swing and a hit work is in `packages/shared/src/rules/`.

Nothing here knows about drawing, sound or the page, so it all runs in Node, where the tests use it. `test/folders.test.js`, in the top folder of the repo, checks that.

| File | Job |
|---|---|
| `derby.js` | A shared session that keeps the derby's score. Start here. |
| `game.js` | The score: homers, outs and practice stats |
| `unlock.js` | Which stadiums are hidden, and which rounds earn them |
