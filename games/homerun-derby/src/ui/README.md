# UI

What the player reads: the menus, the text and the saved best scores. The controls, units and choice of language are in `packages/shared/src/ui/`.

| File | Job |
|---|---|
| `hud.js` | The menus, the score and the messages |
| `text.js` | All the text in English, Japanese and Traditional Chinese. The names of the stadiums are in `packages/shared/src/parks/parks.js`. |
| `board.js` | What the stadium's big screen shows |
| `storage.js` | Best scores and unlocked stadiums, saved in the browser |

The page itself is `index.html`, and the styles are in `style.css`, both in the game's folder. To add text, add the same key to every language in `text.js`. A test checks that none is missing.
