# ES CON Field, a hidden stadium

**Why:** a fifth stadium, as a reward for trying harder levels and Aim mode. It is ES CON Field Hokkaido, home of the Hokkaido Nippon-Ham Fighters.

**Not included:** a hint that it exists (the public README doesn't mention it either), team or sponsor logos, a survey-accurate model.

## Unlocking

Homers needed in one round, at any stadium. Easy and practice never count.

| | Normal | Hard | Professional |
|---|---|---|---|
| Timing | 6 | 4 | 2 |
| Aim + timing | 3 | 2 | 1 |

- The homer that earns it saves the unlock at once and shows a banner with a second wave of fireworks.
- A congratulations card follows the round, after any roof opening. If the player leaves for the menu it shows then; if they restart, after the next round.
- A saved best that already qualifies unlocks it when the game opens.

## What it's based on

- Published: 97 m left, 121 m centre (one source says 122), 99 m right; a straight-sided fence, mostly 2.8 m high; 15 m to the backstop; a gabled roof about 70 m high, sloping 20° on the left and 17° on the right, fixed over the infield and sliding over the outfield; a glass outfield wall; two 86 × 16 m screens; TOWER 11 near the left pole; bullpens at both poles.
- Judged from photos on Wikimedia Commons (2023 to 2024): the three decks, colours, trusses, floodlights and side walls. Estimated: the gaps (115 m), the seat slopes, where the roof splits, the tower's size and place, and the uniform.

## How it plays

- The roof is closed during a round and opens on a new best, as at PayPay Dome.
- The sloping roof is lower at the sides than PayPay Dome's. A test sweeps swings and checks that it never takes away a homer.

## Approaches

- **Picked:** another description in `parks.js`, drawn in `escon.js`. The shared code learns straight fences with different sides, gables and upright buildings. Physics and graphics use the same shapes.
- **Rejected:** a ready-made 3D model, for the same reasons as PayPay Dome.
- **Counting:** homers in one round (picked by the user), or added up across rounds.
