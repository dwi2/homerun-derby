# Scene

Draws everything that isn't the stadium: the players, the ball, the aiming marks, the effects and the camera.

`swing.js`, `batting.js`, `delivery.js` and `seams.js` are here because they only affect how things look. What a swing or a pitch really does is in `../rules/`.

| File | Job |
|---|---|
| `players.js` | The pitcher and the batter |
| `joints.js` | The build of a player: arm and leg lengths, shoulders and hips |
| `delivery.js` | How the pitcher moves through a pitch |
| `batting.js` | How the batter stands, loads and swings |
| `keyframes.js` | Smooth movement through a list of poses |
| `swing.js` | How far through a swing the batter is drawn |
| `ball.js` | The baseball |
| `seams.js` | The shape of its seams, and how each pitch is seen to spin |
| `aim.js` | The strike zone and the bat-shaped cursor |
| `camera.js` | Where the camera is, and fitting the view to phones |
| `effects.js` | Fireworks, the comet and other effects |
| `textures.js` | Pictures painted in code, which `../stadium/` uses too |
| `quality.js` | Lighter graphics on slow devices |
