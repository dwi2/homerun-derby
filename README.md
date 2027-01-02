# Baseball Games

3D baseball games that run in the browser: plain HTML, CSS and JavaScript, with Three.js for graphics and Rapier for physics. They share the same physics, stadiums, uniforms, players and sound.

**Play them: https://dwi2.github.io/homerun-derby/** (on a computer, iPhone or Android phone)

| Game | |
|---|---|
| [Home Run Derby](games/homerun-derby/README.md) | Hit as many out as you can. [Play](https://dwi2.github.io/homerun-derby/homerun-derby/) |

![Waiting for a pitch at Taichung Stadium](docs/screenshots/batting.jpg)

## Commands

| Command | Does |
|---|---|
| `npm install` | Gets everything ready, the first time |
| `npm start homerun-derby` | Runs one game at http://localhost:8000 |
| `npm test` | Runs all the tests |
| `npm run build:site:homerun-derby` | Builds one game into its folder in `_site/` |
| `npm run build:site` | Builds the whole site into `_site/`: the games list and every game |
| `npm run preview` | Serves `_site/` at http://localhost:8000 |

## What is where

| Folder | Job |
|---|---|
| [`packages/shared/`](packages/shared/README.md) | What the games have in common |
| `games/` | The games, one folder each |
| `site/` | The games list, at the top of the site |
| `scripts/` | Starting and building |
| `test/` | Checks on the repo itself. Other tests are next to what they test. |
| `docs/` | Designs, plans and screenshots |

## Add a game

1. Make `games/<name>/` with an `index.html`, a `src/` and a `package.json` like the derby's, then run `npm install`.
2. Import what you need from `@baseball/shared/`. Give saved data in the browser its own key, because all the games share one address.
3. Add `build:site:<name>` to the top `package.json`.
4. Add a card to `site/index.html`, with its text in `site/text.js` and its picture at `games/<name>/public/social.jpg`.

`npm start <name>` works as soon as the folder exists. Tests check steps 3 and 4.

## Publishing

Every push to `main` runs the tests and, if they pass, publishes the site to GitHub Pages (`.github/workflows/pages.yml`). Vite bundles each game and leaves out the parts of Three.js that it doesn't use.

## Licence

MIT, see `LICENSE`. The libraries the games use keep their own licences: Three.js is MIT and Rapier is Apache 2.0.
