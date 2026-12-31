# Throwing the ball back

**Why:** a pitch that wasn't hit flew past the camera, and then the ball reappeared in the pitcher's hand.

## What it does

- After a pitch let go or a swing and a miss, the ball is thrown back from below the screen to the pitcher's glove. It gets there as the next windup starts.
- The throw fits in the pause that was already there, so the pace is the same.
- There is no throw after a hit, or after the miss that ends a round.

## Approaches

- **Picked:** an unseen catcher, and a simple arc worked out in `session.js`, which already owns the ball's position and the timing.
- **Rejected:** a catcher you can see. The batting camera is right behind the plate, so one could hide low pitches.
- **Rejected:** launching the throw in the physics engine. Drag and collisions make it harder to hit the glove.
