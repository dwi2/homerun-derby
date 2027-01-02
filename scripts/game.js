// node scripts/game.js start|build <game>
import { GAMES, buildGame, startGame } from './vite.js';

const [command, name] = process.argv.slice(2);
const run = { start: startGame, build: buildGame }[command];

if (run && GAMES.includes(name)) {
  await run(name);
} else {
  const how = command === 'build' ? 'npm run build:site:' : 'npm start ';
  console.error(name ? `There is no game called ${name}. Try:` : 'Which game? Try:');
  for (const game of GAMES) console.error(`  ${how}${game}`);
  process.exitCode = 1;
}
