# UI

What the player reads and touches: the menus, the text, the controls and the saved best scores.

| File | Job |
|---|---|
| `hud.js` | The menus, the score and the messages |
| `text.js` | All the text in English, Japanese and Traditional Chinese. The names of the stadiums are in `../parks/parks.js`. |
| `language.js` | Picks the language and fills in the page |
| `board.js` | What the stadium's big screen shows |
| `units.js` | Speeds and distances, in mph and feet or km/h and metres |
| `input.js` | Mouse, touch and keyboard |
| `dragbat.js` | Moving the bat with a finger |
| `storage.js` | Best scores and unlocked stadiums, saved in the browser |

The page itself is `index.html`, and the styles are in `style.css`, both in the top folder. To add text, add the same key to every language in `text.js`. A test checks that none is missing.
