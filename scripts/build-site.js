// The whole site: the games list, and every game in a folder of its own.
import { GAMES, buildGame, buildList } from './vite.js';

await buildList();
for (const game of GAMES) await buildGame(game);
