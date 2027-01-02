import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { TEXT } from '../site/text.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('site/index.html');
const games = readdirSync(new URL('../games/', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory()).map(({ name }) => name);

test('every game is on the games list and has a command to build it', () => {
  const { scripts } = JSON.parse(read('package.json'));
  assert.ok(games.length > 0);
  for (const game of games) {
    assert.ok(html.includes(`<a href="./${game}/">`), game);
    assert.equal(scripts[`build:site:${game}`], `node scripts/game.js build ${game}`);
  }
});

test('the games list has all its text in every language', () => {
  const asked = [...html.matchAll(/data-text="([^"]*)"/g)].map((match) => match[1]).sort();
  for (const [language, text] of Object.entries(TEXT)) assert.deepEqual(Object.keys(text).sort(), asked, language);
});

test('the English in the page is the same as in text.js', () => {
  for (const [, key, words] of html.matchAll(/data-text="([^"]*)">([^<]*)</g)) assert.equal(words, TEXT.en[key]);
});
