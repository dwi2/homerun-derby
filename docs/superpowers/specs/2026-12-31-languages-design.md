# Languages

**Why:** all the text was in English, but two of the stadiums are in Taiwan and one is in Japan.

## What it does

- The browser's language decides: `ja` gives Japanese, `zh-TW` gives Traditional Chinese, and everything else gives English, including `zh-HK` and `zh-CN`. There is no switch in the game.
- It covers the menus, HUD, messages, screen-reader labels, page title, stadium names and the big screen.
- The stadiums' own signs stay as they are. Units still depend on the region, not the language.

## Details

- `src/text.js` has all the text, with the same keys in every language. `index.html` only names keys, in `data-text` and `data-label`.
- Text with numbers in it is a function, so each language has its own word order and plurals.
- `zh-Hant` with no region counts as `zh-TW`.
- The loading screen is in English until the script arrives, so it fades in a little late.

## Approaches

- **Picked:** one plain file.
- **Rejected:** an i18n library. It would add to the small first download, for a few plurals.
- **Rejected:** a page for each language. That is three copies of the markup, and the HUD and big screen would still need the text.
