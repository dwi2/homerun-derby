# The sound of a catch

**Why:** a pitch that wasn't hit went by in silence, though the unseen catcher catches it and throws it back.

## What it does

- A leather pop as the ball reaches the catcher's glove, just behind the plate. It comes after any pitch that isn't hit: no swing, a check swing, or a swing and a miss. Faster pitches pop louder.
- A much quieter, duller pop when the throw back reaches the pitcher, who is far away. There is none after a hit or the last out, as there is no throw.

## Approaches

- **Picked:** the session says when each catch happens, and the sound is made in code like the others.
- **Rejected:** timing the sounds in `app.js`. It would have to work out again where the ball is.
- **Rejected:** a recording. The game has no audio files.
