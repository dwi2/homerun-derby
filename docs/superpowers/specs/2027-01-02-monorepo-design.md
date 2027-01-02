# Turn homerun-derby into a monorepo of baseball games

## Context

The repo is one game today. More are coming: a pitching or fielding game, a full baseball game, maybe others. They should all use the same physics, parks, stadiums, uniforms, players and sound. This change moves the shared code into a package, makes the derby the first game on top of it, and builds each game into its own subfolder of `_site/`.

The derby must play exactly as it does now. No second game is built here.

**Decided**
- npm workspaces: each game in `games/<name>/`, plus one shared package.
- The repo keeps its name. The site's root becomes a small page listing the games.
- Next games: pitching/fielding, a full game and more. So the pitch → swing → flight loop is shared, with no derby scoring in it.

**Approaches considered**: workspaces with one shared package (picked: clear boundary, one install); plain folders (less setup, long relative paths, weak boundary); several shared packages (strictest, but these folders import each other too much to be worth it).

**Calls made along the way**
- The build command is `build:site:homerun-derby`.
- The game's address becomes `https://dwi2.github.io/homerun-derby/homerun-derby/`. Old links open the games list. Best scores and unlocks survive: same domain, same storage keys.
- `npm start` with no name, or a wrong one, prints the available games and exits with an error.

## Layout

```
package.json         workspaces: packages/*, games/*; all commands
vite.config.js       shared by every game
scripts/game.js      start or build one game
scripts/build-site.js  build every game + the games list
site/                the games list: index.html, main.js, public/ (icons)
test/                checks on the repo itself: folders, packages, site
packages/shared/     @baseball/shared
  src/{config.js, rules, parks, stadium, scene, sound, ui}
  test/
games/homerun-derby/
  index.html  style.css  public/  README.md
  src/{main.js, app.js, config.js, rules, ui}
  test/
docs/                stays where it is
```

Games import by name: `import { PARKS } from '@baseball/shared/parks/parks.js'`. Imports inside the shared package stay relative, so most moved files don't change.

## What goes where

| Shared | homerun-derby |
|---|---|
| `rules/`: session, physics, aero, bat, clock, contact, pitching, visitors | `rules/`: game, unlock, new `derby.js` |
| `parks/`, `stadium/`, `scene/`, `sound/`: everything | `app.js`, `main.js`, `index.html`, `style.css`, `public/` |
| `ui/`: input, dragbat, units, new `language.js` | `ui/`: hud, text, storage, new `board.js` |
| `config.js`, without `outsPerRound` | `config.js`: `outsPerRound` |

The HUD, menus and storage stay in the derby. They are full of derby concepts, and the second game will show which parts are worth sharing.

## Untangling derby rules from shared code

1. **`rules/session.js`**: replace `practice`, `createRound` and `applyResult` with two options: `round` (starting score, default `{ over: false }`) and `applyResult(round, result)` (default: returns the round unchanged, so play never ends by itself). Keep the last result in the session and expose it as `session.result`, instead of reading `round.last`. Events and timing don't change.
2. **`games/homerun-derby/src/rules/derby.js`**: `createDerby(options)` calls `createSession` with the derby's `createRound` and `applyResult` from `game.js`. `app.js` uses it.
3. **`scene/camera.js`**: use `session.result?.kind`, not `session.round.last.kind`.
4. **`stadium/stadium.js`**: the big screen only draws what it is given: `showScore({ title, cells: [[name, value], …] })`. `createStadium(scene, units, font)` takes the font. The derby's `ui/board.js` turns a round into that, using `battingStats` and `percent`; `app.js` shows it once at the start, where `createScore` does today.
5. **`unlock`**: move the homer targets from `ES_CON` in `parks.js` to the derby's `rules/unlock.js`, keyed by park id, with an `isLocked`-style helper replacing the `park.unlock` checks in `app.js` and `main.js`. Other games then decide for themselves what is hidden.
6. **`ui/language.js`**: `languageFor`, and `translatePage(root, language, page)` taking the text as an argument. The derby's `text.js` keeps the words.

## Packages and commands

- `packages/shared/package.json`: name `@baseball/shared`; `exports` `"./*": "./src/*"` and `"./test/*": "./test/*"` (for the seeded random helper); the `#rapier` entry in `imports` moves here, because Node and Vite look it up in the nearest `package.json`. Dependencies: three, rapier3d; dev: rapier3d-compat.
- `games/homerun-derby/package.json`: depends on `@baseball/shared` and three, at the same pinned version so only one copy is installed.
- Root `package.json`: renamed `baseball-games`, keeps vite and vite-plugin-wasm, and has:

| Command | Does |
|---|---|
| `npm start homerun-derby` | `node scripts/game.js start` + name: dev server on port 8000 |
| `npm run build:site:homerun-derby` | builds into `_site/homerun-derby/` and touches nothing else |
| `npm run build:site` | empties `_site/`, then builds every game and the games list |
| `npm run preview` | serves `_site/` |
| `npm test` | all tests, as now |

- `scripts/game.js` calls Vite's `createServer` / `build` with `root: games/<name>` and the root config. It checks the name against the folders in `games/`. After a build it copies the licences into that game's folder (replacing `scripts/copy-licences.js`), so each subfolder is complete by itself.
- `.github/workflows/pages.yml` needs no change: it already runs `npm test` and `npm run build:site`.

## Games list and addresses

- `site/index.html`: a light page, no Three.js, with a card per game (picture, name, one line, link to `./homerun-derby/`). English in the markup; `main.js` translates it to Japanese or Traditional Chinese with the shared `language.js`. It has its own social tags, because links already shared now open this page.
- Derby `index.html`: change canonical, `og:url` and `og:image` to the new address, and `SITE` in `social.test.js`.

## Tests

- Move each test next to its code. `session`, `game`, `unlock`, `storage`, `text` and `social` go to the derby, the rest to shared. `session.test.js` switches to `createDerby`, and its assertions stay as they are.
- New shared session test: without scoring, play goes on and on; with it, `applyResult` gets every result and play stops when `round.over`.
- New test for `board.js`: derby and practice cells.
- Root `folders.test.js`: keep today's checks (rules and parks know nothing of drawing; every README lists its files) for both packages, and add: shared code never imports from a game.
- Root `site.test.js`: every folder in `games/` has a `build:site:<name>` command and a link on the games list.
- `packages.test.js` stays at the root.

## Steps

Work on a branch, `refactor/monorepo`, with the tests green at every commit.

1. Commit the design as `docs/superpowers/specs/2027-01-02-monorepo-design.md`.
2. Untangle items 1–6 in the current layout, so those diffs are readable.
3. Move files with `git mv`, add the package files, fix imports, run `npm install` to update the lockfile.
4. Add the scripts, the games list and the new addresses.
5. Split the README: the root one covers the repo, commands and how to add a game; the derby's has how to play and tinker (fix its screenshot paths); update the folder READMEs.


## Verification

- `npm test`: all 315 existing tests pass, plus the new ones.
- `npm ls three @dimforge/rapier3d`: one copy of each.
- `npm start homerun-derby`: in the browser, play a round in both modes, a practice round, pause and restart. Check the big screen, ES CON Field hidden until earned, and no console errors. `npm start` and `npm start nope` list the games.
- `npm run build:site:homerun-derby`: only `_site/homerun-derby/` changes, and it has the licences and `social.jpg`.
- `npm run build:site && npm run preview`: the root lists the games, the link opens the derby, physics loads from the subfolder, and best scores saved before the change still show. Compare bundle sizes with the current `_site/`.
