# Home Run Derby

A 3D home run derby that runs in the browser: plain HTML, CSS and JavaScript, with Three.js for graphics and Rapier for physics.

**Play it: https://dwi2.github.io/homerun-derby/** (on a computer, iPhone or Android phone)

![Waiting for a pitch at Taichung Stadium](docs/screenshots/batting.jpg)

<p>
  <img src="docs/screenshots/stadiums.jpg" width="42%" alt="Choosing a stadium">
  <img src="docs/screenshots/homer.jpg" width="42%" alt="A ball leaving the bat with a trail of fire at Xinzhuang Stadium">
  <img src="docs/screenshots/phone.jpg" width="13.5%" alt="Practising in Aim + timing mode on a phone at Derby Park">
</p>
<p>
  <img src="docs/screenshots/dome.jpg" width="32%" alt="The roof of Mizuho PayPay Dome opening for a new best score">
  <img src="docs/screenshots/menu.jpg" width="32%" alt="The settings menu, with Play ball and Practice buttons">
  <img src="docs/screenshots/practice.jpg" width="32%" alt="Practice at Xinzhuang Stadium, showing swings, contact rate, average exit velocity and longest hit">
</p>

## Run it

```
npm install   # first time only
npm start
```

Open http://localhost:8000. Run the tests with `npm test`.

## Play

You get 10 outs. Any swing that isn't a homer is an out. Letting a pitch go is free, and so is a check swing. Whenever you don't hit the ball, swing or no swing, you see how fast the pitch was and what type.

**Practice** has unlimited outs and doesn't count homers or touch your best scores. It shows your swings, contact rate (fouls included), average exit velocity and longest fair hit instead, homer or not. To finish, pause and choose End practice.

| Input | Action |
|---|---|
| Click or Space | Swing. Hold it for a full swing, or let go at once for a check swing |
| Mouse | Place the bat (Aim + timing) |
| Esc | Pause or resume. While paused, you can also restart the round, or start over from the menu with different settings |
| M | Sound and music on or off |

On a touchscreen, use the Pause and Sound buttons, and:

- **Timing:** touch anywhere and hold to swing. Lift at once for a check swing.
- **Aim + timing:** drag anywhere to move the bat, and lift your finger to swing. Touch again at once for a check swing. Between pitches, lifting after a drag only leaves the bat there, and a quick tap takes a practice swing. To let a pitch go, don't touch, or keep holding until it has passed.

How it plays:

- **Timing:** click just before the ball reaches the plate. The game picks the bat height.
- **Aim + timing:** also place the bat with the mouse, as far as the batter can reach. Aim just under the ball to lift it. The dot is the sweet spot, near the end of the bat, and the barrel drops as you reach for lower pitches. After a miss, the bat stays where you swung and a red-ringed ball shows where the pitch crossed. You see the ball marker after letting a pitch go, too.
- **Read the seams:** the ball's red seams spin as they would on a real pitch, slowed down so that you can follow them. A fastball's climb, a curveball's tumble downward, a slider's whirl like a propeller facing you, and a changeup's climb like a fastball's, but slower and at a slant. All four come up in Aim mode, and in Timing mode on Hard and Professional.
- **Check swing:** hold up within 0.1 seconds and the swing doesn't count. A moment later and the bat has gone too far, which is an out. After 0.125 seconds, or once the bat has hit the ball, it's a full swing.
- **Practice swings:** swing whenever you like before the pitcher lets go. It's free and isn't counted, but the bat has to get back to the shoulder before the next swing, so don't leave it too late.
- **Early or late:** early swings pull the ball, late swings go the other way.
- **Stadiums:** pick one on the first screen by swiping, with the arrows or with the arrow keys. **Derby Park** is the default. **Xinzhuang Stadium** (新莊棒球場) is modelled on the ballpark in New Taipei: its outfield distances are the published ones, and the rest is judged from photos. Walls, seats and distances differ, so best scores are kept for each stadium. There the batter wears a uniform based on the Fubon Guardians' home one: white with blue pinstripes and a blue cap. **Taichung Stadium** (臺中洲際棒球場) is made the same way, with its red arches, the hall shaped like a baseball and the shopping plaza behind right field. The batter there wears all yellow with navy trim, after the CTBC Brothers' home uniform. **Asia-Pacific Stadium** (亞太棒球場) in Tainan is made the same way too, with its steel roof frame, green seats and white outer wall. The batter there wears white with black and orange, after the Uni-Lions' home uniform. **Mizuho PayPay Dome** (みずほPayPayドーム福岡) is the first with a roof: its published distances, the net-topped fence and Home Run Terrace, which bring the gaps in to 110 m, one long curved screen, and a batter in white, black and yellow after the SoftBank Hawks' home uniform. A very high pop-up can hit the roof and stays in play. Set a new best there and the roof opens; click, tap or press Space to skip that.
- **Visiting team:** the pitcher and the left-field dugout wear the road uniform of a club from one of the other stadiums, picked at random for each round and never the same twice running: the Guardians' blue, the Brothers' navy, the Lions' orange or the Hawks' black. There are no logos or wordmarks.
- **Difficulty:** Easy, Normal, Hard and Professional change the timing window, the pitch speed and how much luck is involved. Harder levels also throw more curves, sliders and changeups, up to two thirds of the pitches in Timing mode and just under half in Aim mode. On Easy and Normal, Timing mode has only fastballs. Fastballs are around 85 mph (137 km/h) on Hard, and on Professional a big-league 95 mph (153 km/h). Best scores are kept for each stadium, mode and difficulty.
- **Pitcher:** choose a left- or right-hander (right by default). A left-hander releases the ball from the other side, and sliders and changeups break the other way. Best scores don't depend on it.
- **Language:** Japanese if your browser is set to Japanese, Traditional Chinese if it's set to Chinese (Taiwan), otherwise English.
- **Units:** mph and feet if your browser's language is set to a US one (such as `en-US`), otherwise km/h and metres.

## Tinker

Nearly every number is in `src/config.js`. Change one and reload.

| Setting | Effect |
|---|---|
| `difficulty` | Timing window, pitch speed and luck for each level |
| `contact.maxExitMph` | How hard a perfect swing hits |
| `checkSwing` | How soon you have to hold up for a check swing |
| `air.cd` | Air drag. Lower means longer homers |
| `gravity` | 1.62 is the Moon |
| `battingView` | Camera position while batting. Lower shows more break but flattens the pitch |
| `phoneView`, `touch` | How the view fits phones, and how far a finger moves the bat |
| `pitches`, `pitchSpin` | Pitch speeds, types and break |
| `seams` | How bold the ball's seams are and how fast they seem to spin |
| `aimForgiveness` | Lower is easier in Aim mode |
| `aimMargin` | How far outside the strike zone the bat can reach in Aim mode |

The stadiums are described in `src/parks/parks.js`: distances, wall heights, seats, colours and the dark section behind the pitch. The ball bounces off whatever is described there. To add one, write another description and add it to `PARKS`. A stadium with a `canopy` gets the two-deck grandstand in `src/stadium/grandstand.js`. Its `names` are for the other languages. Parts that only one stadium has are drawn in their own file, as in `src/stadium/taichung.js`, `src/stadium/tainan.js` and `src/stadium/paypaydome.js`. A stadium with a `roof` is closed in, and `gaps` in its `fence` bring the wall nearer between centre and the lines.

Some tests check that the default settings feel right, so they may fail while you experiment. In the browser console, `derby.session` and `derby.config` show the current round.

## How it fits together

`src/rules/session.js` runs a round (windup, pitch, flight, result) in fixed steps of 1/240 s and knows nothing about drawing. `src/app.js` connects it to the graphics, input and sound, and `src/main.js` is the small file that loads it all.

| In `src/` | Job |
|---|---|
| `main.js`, `app.js`, `config.js` | Loading the page, connecting everything, and the numbers to tinker with |
| [`rules/`](src/rules/README.md) | How a round plays out: pitches, swings, hits, physics and score |
| [`parks/`](src/parks/README.md) | What each stadium is: distances, walls and shape |
| [`stadium/`](src/stadium/README.md) | Drawing the stadium |
| [`scene/`](src/scene/README.md) | Drawing everything else: players, ball, camera and effects |
| [`ui/`](src/ui/README.md) | Menus, text in each language, controls and best scores |
| [`sound/`](src/sound/README.md) | Sound and music |

Each folder has a README that explains its files. `rules/` and `parks/` know nothing about drawing or the page, so they also run in Node, where the tests use them.

## Publishing

Every push to `main` runs the tests and, if they pass, publishes the game to GitHub Pages (`.github/workflows/pages.yml`).

`npm run build:site` bundles the game into `_site/` with Vite, which leaves out the parts of Three.js that aren't used. `npm run preview` serves that build at http://localhost:8000.

When someone shares the link, social networks show the title, description and picture from the tags at the top of `index.html`. The picture is `public/social.jpg`, a 1200 × 630 crop of `docs/screenshots/batting.jpg`. If the site moves, change the full addresses in those tags. The icon is `public/icon.svg`, and the two PNG files beside it are the same picture for browsers and phones that need one.

To start quickly on a phone, the game loads in three steps: the page and `src/main.js`, then everything on screen (`src/app.js`), then the physics (`src/rules/physics.js`), which is the biggest download and arrives while you pick a stadium. The browser uses `@dimforge/rapier3d`. The tests run in Node, which needs the `-compat` package of the same engine, so keep both at the same version (see `imports` in `package.json`).

## Licence

MIT, see `LICENSE`. The libraries it uses keep their own licences: Three.js is MIT and Rapier is Apache 2.0.
