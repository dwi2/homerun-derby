# Check swing

**Why:** once you started a swing there was no way out of it. Real batters can hold up on a bad pitch.

## What it does

The swing still starts at once, and the bat still reaches the ball 0.15 s later. How soon you hold up decides what happens. The times are the same in every mode and on every device:

| Held up after | Result | Message |
|---|---|---|
| under 0.1 s | Check swing, no out | Check swing |
| 0.1 to 0.125 s | Went past halfway, so it's a swing and a miss: an out | Went too far |
| 0.125 s or more, or never | Full swing | as now |

How you hold up:

| | Starts the swing | Holds it up |
|---|---|---|
| Mouse, Space | press | let go |
| Phone, Timing | touch | lift |
| Phone, Aim + timing | lift | touch again, with any finger |

## Details

- Once the bat has hit the ball, holding up does nothing. A late swing can meet the ball less than 0.1 s after it starts.
- One swing at each pitch. After a check swing you can't try again at the same pitch.
- A check swing counts like a pitch let go: no out, not a swing in the practice stats, no crowd reaction, and the ball is thrown back. In Aim mode it shows where the pitch crossed.
- Going too far counts like any other miss, including in the practice stats.
- The bat follows the press: the longer it lasts, the further the bat gets. A check swing always stops short of the plate. Going too far takes the bat through the hitting zone, but well short of a full swing. Then the batter returns to the stance.
- On phones in Aim + timing, the touch that holds up also starts the next drag, so the bat can be placed for the next pitch.
- If the phone or browser interrupts a press, or the game is paused during one, the swing is a full one.
- Quick clicks that used to hit the ball are now check swings. The menu and README tell players to hold for a full swing.

## Practice swings

- The batter can also swing, or check one, during the windup and between pitches, but not while a hit is in play or after the last out.
- A swing that starts before the ball leaves the pitcher's hand is free, and isn't in the stats. The pitch can still be swung at.
- The next swing waits until the bat is back: 0.6 s after holding up, or 0.8 s after a full swing passes the plate. So a practice swing too close to the release can cost the pitch, though never an out.
- On phones in Aim + timing, lifting after a drag between pitches still does nothing. A quick tap without dragging takes the practice swing.
- **Rejected:** swinging again at once, from wherever the bat is. Clicking over and over would become a way to play.

## Approaches

- **Picked:** a point of no return. The bat moves at once, and holding up only works before 0.125 s. Halfway is set at 0.1 s, because 0.075 s was too hard to do.
- **Rejected:** letting go always stops the bat before contact. More ordinary clicks would cost outs.
- **Rejected:** waiting for the release before swinging. Every swing would start late.

## Where it goes

- `config.js`: both cutoffs, to tune by feel.
- `input.js`: reports letting go, or touching again. It doesn't know the cutoffs.
- `session.js`: decides between a check swing, going too far and a full swing. `game.js` scores it.
- `swing.js`: how far round the bat is at any moment, with tests. `players.js` poses the batter from it. `hud.js`, `index.html`, `README.md`: wording.

## Checking it

- Tests: each side of both cutoffs, holding up after contact, no second swing, scoring and practice stats, and every way of holding up in the table above.
- In a browser: how the stopped bat looks, for both batting sides.
- By the user: how the cutoffs feel with a mouse, with Space and on a real phone.
