# Choosing a stadium

**Why:** let players choose where they hit, starting with a real ballpark: Xinzhuang Baseball Stadium (新莊棒球場) in New Taipei, home of the Fubon Guardians.

**Goals:** a carousel that shows each park for real; Xinzhuang recognisable from the batter's box to someone who has been there; a third park can be added without touching the rules or the menus.

**Not included:** a survey-accurate model, team or sponsor logos, day games, weather, per-park crowds or music, downloaded 3D models or photos.

**Must not happen:** the current park changes in look or play; the ball bounces off something that isn't where it's drawn; existing best scores are lost.

## Approaches

| Where the carousel goes | Trade-off |
|---|---|
| **Its own first screen (chosen by the user)** | Shows the real park; one extra tap |
| A row in the settings menu | No extra step, but the menu hides the park and phones scroll more |

| How parks are built | Trade-off |
|---|---|
| **Shared code, one description per park (chosen)** | Small, and the drawing and physics can't disagree |
| A 3D model per park | More detail, but a big download, and walls matched to the physics by hand |

## Choosing

```
        [ live view of the park ]
   ‹       Xinzhuang Stadium       ›
       325 · 400 · 325 ft    ○ ●
            [ Choose ]
```

- The game opens here, on the current park, now called **Derby Park** (it had no name). The other is **Xinzhuang Stadium**, with 新莊棒球場 beneath.
- Swipe, click the arrows or press the left and right arrow keys. It wraps round. Enter or Choose goes on to the settings menu. Distances use the player's units.
- The camera drifts slowly over the park. With reduced motion it stays still.
- The settings menu names the park and has a **Change stadium** button. So does the menu after a round. Start over from the menu goes to the settings menu, and Restart round keeps the park.
- A reload goes back to Derby Park, as the other settings do.

**Best scores** are per park, mode and difficulty. Existing scores belong to Derby Park.

## Xinzhuang

From published figures: 325 ft down the lines, 380 to the gaps, 400 to centre. The rest is judged from photos taken between about 2008 and 2020, so later renovations may be missing.

- **Outfield:** navy wall, about 2.4 m (an estimate), with a yellow top and yellow distances. One low bank of green seats with orange rows, open sky behind.
- **Centre:** a plain dark backdrop on a green base, wide enough that every pitch is seen against it from both sides of the plate. The big screen stands just to its right and shows the score.
- **Infield:** two decks of mostly blue seats, a lit ribbon between them, and a white scalloped canopy on white columns.
- **Beyond:** a row of flagpoles with plain blue flags, trees, single-mast floodlights, and a skyline of apartment blocks with lit windows.
- **Batter:** (added later, at the user's request) dressed after the Guardians' home uniform: white with blue pinstripes, blue cuffs and cap, navy number. No logos or wordmarks. The right-field dugout matches.
- Night, with the same light on the field as Derby Park, so the ball is as easy to see.

## Building it

- `parks.js`: the park descriptions: fence, foul ground, stands, dugouts, colours and which extra parts to draw. Shared settings stay in `config.js`.
- `field.js`, `ballpark.js`, `physics.js`, `session.js`, `camera.js` and `effects.js` are given the park instead of reading `CONFIG`. No global "current park".
- `stadium.js` draws from the description. Xinzhuang's own parts (canopy, screen, skyline) go in a new file. A park is built when first shown, then kept. The painted ground is shared and repainted on each switch, because it is too big for a phone to hold two.
- The physics gets the same walls, both decks and the canopy, and swaps them only between rounds.
- `hud.js`, `index.html`, `style.css`: the new screen, on desktop and phones. `storage.js`: scores per park.
- `README.md`: the stadiums, and how to add one.

## Checking it

- Tests: the existing wall, stands and batter's eye tests run for every park; Xinzhuang's distances; a ball that is a homer in one park and not the other; old scores still load for Derby Park; swapping parks leaves no old walls behind.
- In a simulated browser: the carousel by mouse, keys and swipe; both parks from the batter's box and following a homer and a foul; phone sizes both ways up; Derby Park compared with before.
- By the user: whether it feels like Xinzhuang, and whether it runs smoothly on a phone.
