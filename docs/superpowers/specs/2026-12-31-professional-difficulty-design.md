# Professional difficulty

**Why:** a level above Hard, with fastballs at real big-league speed.

## What it does

- Fastballs are 93 to 97 mph, in both Timing and Aim + timing. Hard's were 60 to 70 and 68 to 82.
- Curves are 78 to 82 mph and sliders 85 to 88.
- Timing mode now has breaking balls too: 45% of pitches on Hard and two thirds on Professional. Easy and Normal keep only fastballs there.
- Aim mode is hard enough already, so it has fewer: 10% on Easy, 20% on Normal (was 30%), 30% on Hard (was two thirds) and 45% on Professional.
- The timing window is 0.08 s, a little tighter than Hard's 0.09. Luck is the same as on Hard.
- Hard moves up to sit between Normal and Professional: fastballs at 83 to 87 mph, curves at 70 to 74 and sliders at 76 to 80.
- After a pitch let go, or a check swing, the screen shows the pitch's speed and type.
- Best scores are kept separately, as for every level.

## Approaches

- **Picked:** a level can give its own speed for each type of pitch.
- **Rejected:** a bigger `pitchSpeed`. It multiplies a different range in each mode, so no one number gives 95 in both, and it would make curves as fast as fastballs.
