# Practice mode

**Why:** a round ends at 10 outs, so there was no way to just keep batting.

## What it does

- A **Practice** button beside **Play ball** starts it, with the same settings.
- Outs are unlimited and homers aren't counted. Best scores are never touched.
- It shows swings, contact rate, average exit velocity and the longest hit, on the HUD and (without exit velocity) on the stadium's big screen. The readout after each hit is unchanged.
- **End practice** in the pause menu shows a summary on the settings menu. It replaces "Start over from the menu", which would lead to the same place.

## Details

- Contact means the bat touched the ball, fouls included. Pitches let go aren't swings.
- The longest hit is any fair ball, homer or not. Normal rounds still count only homers, because the longest one breaks ties for best scores.
- Homers still get the fireworks. "In play" and "Foul" no longer say "Out".
- A pitch still in progress when practice ends isn't counted. Nothing is saved between visits.

## Approaches

- **Picked:** a `practice` flag on the round. Everything that shows a score already gets the round, so the rules stay in `game.js`.
- **Rejected:** a third `mode`. `mode` means Timing or Aim, and practice works with both.
