# A batter who swings hard

**Why:** the swing looked weak. The batter stood still until the click, then hips, shoulders, hands and bat all turned together at one rate.

## What it does

- As the pitcher lets go, the batter coils, lifts the front foot and strides. If there is no swing, they settle back into the stance.
- In a swing the hips fire first, then the shoulders, and the bat comes last. It trails flat behind the hands, then whips through.
- After contact the arms extend toward the pitcher, and the bat wraps round behind the back. The back foot turns up onto its toe.
- Only the drawing changes. The bat still moves at once and meets the ball 0.15 s after the click, in the same place. Check swings stop short of the plate, as before.

## Approaches

- **Picked:** keyframes for the swing in seconds (`batting.js`), blended the way the pitcher's are. That blend moves to `keyframes.js` for both to use.
- **Rejected:** a faster blend between the three old poses. Everything would still turn together.
- **Rejected:** a longer swing with a bigger windup after the click. It would change when the bat meets the ball.
