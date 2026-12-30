# Menu music

**Why:** make the menus feel like a ballpark. "Take Me Out to the Ball Game" plays on the opening menu, on the pause screen, and on the score screen after a round.

**Not included:** music during play, other songs, lyrics, a separate music volume.

## Approaches

| | Trade-off |
|---|---|
| **A. An organ built in code (chosen)** | Fits the game, which has no audio files. Nothing to license. A simple, slightly retro sound. |
| B. A recording | Can sound richer, but needs one that is free to use, and would be the first audio file. |

## Design

- **Tune:** the chorus of the 1908 song, 32 bars in waltz time: melody over a soft bass and chords. About 30 seconds, then a short pause, then it repeats.
- **Opening menu:** browsers block sound until the player clicks or presses a key, so the music starts then. If that first click is "Play ball", it stays silent until the round ends.
- **Score screen:** it starts as the screen appears, a couple of seconds after the last result, so the crowd's reaction is heard first.
- **Pause screen:** the music plays while the round's own sounds stay frozen, so it has its own audio context.
- **Stopping:** fades out in about half a second when a round starts or resumes.
- **Volume:** quieter than the bat and the cheers. `M` mutes it, and the "Sound off" label shows on the menus too. Leaving the tab silences it.
- **Code:** `src/music.js` holds the notes and the organ. `audio.js` plays it, and `main.js` says when.
