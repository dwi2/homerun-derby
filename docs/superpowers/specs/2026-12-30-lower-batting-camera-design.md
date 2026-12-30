# Lower batting camera and batter's eye

## Context

From today's batting camera (1.95 m high, tilted down), every pitch mostly falls down the screen, so a curve and a fastball look nearly the same. **You said break and drop are the hardest things to see.** Success: you can tell a curve or slider from a fastball in flight and judge where it will cross.

**Not included:** changes to pitches, physics, timing, difficulty, the follow shot after contact, or any pitch trail or marker.
**It has failed if** the ball gets lost in the background, the batter blocks it, or Aim mode gets harder to control.

## Approaches

Simulated 69 mph curve, 900 px tall screen:

| | Curve on screen | Trade-off |
|---|---|---|
| **A. 1.15 m + batter's eye (you picked this)** | rises 29 px, then drops 170 | Clear break and contrast; loses some centre-field fans |
| B. 1.5 m, camera only | rises 19, then drops 231 | Smallest change; subtler break, ball starts against the crowd |
| C. 0.8 m + batter's eye | rises 44, then drops 110 | Most dramatic; height and timing harder to judge |

Now: rises 10, then drops 316.

## Design

**Camera**
- Position `(0.25, 1.15, 4.5)`, looking at `(0, 0.95, -12)`, 42° field of view. Only the two heights change.
- Both batting modes and both batting sides use it (left-handers still get the mirrored view).
- My call: the title screen and the time between pitches use it too, as they share today's view. That avoids a camera move just before each pitch.
- After a hit, the camera follows as now, then eases back to the new position.

**Batter's eye**
- A plain dark green surface over the centre-field seats, with no fans in it. It also covers the bright blue ribbon there.
- My call: it spans the four centre wall panels, about 33 m at the front. That is **wider than the 24 m I first mentioned**, to leave room for sliders and outside pitches from both batting sides.
- Only the look changes. The stands' physics stay the same, so homers to centre still land and count as before. The surface sits close to the seats so balls don't sink far into it.
- The wall, its yellow cap, the distance sign and the scoreboard stay.

