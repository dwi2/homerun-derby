import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const top = new URL('../', import.meta.url);
const inside = (folder) => readdirSync(new URL(folder, top), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => `${folder}${name}/`);
const code = (folder) => readdirSync(new URL(folder, top)).filter((file) => file.endsWith('.js'))
  .map((file) => [`${folder}${file}`, readFileSync(new URL(`${folder}${file}`, top), 'utf8')]);
const importsOf = (text) => [...text.matchAll(/(?:from |import |import\()'([^']+)'/g)].map((match) => match[1]);

const SHARED = 'packages/shared/src/';
const games = inside('games/');
const sources = [SHARED, ...games.map((game) => `${game}src/`)];

// What each may import: its own files, config.js and these.
const pure = [
  [`${SHARED}rules/`, ['../parks/', '#rapier']],
  [`${SHARED}parks/`, []],
  ...games.map((game) => [`${game}src/rules/`, ['rules/', 'parks/', 'config.js'].map((path) => `@baseball/shared/${path}`)]),
];
for (const [folder, allowed] of pure.filter(([name]) => existsSync(new URL(name, top)))) {
  test(`${folder} knows nothing about drawing, sound or the page`, () => {
    const files = code(folder);
    assert.ok(files.length > 0);
    for (const [file, text] of files) {
      for (const path of importsOf(text)) {
        assert.ok(['./', '../config.js', ...allowed].some((start) => path.startsWith(start)), `${file} imports ${path}`);
      }
      assert.doesNotMatch(text, /(?<![.\w])(document|window|navigator|localStorage)\./, file);
    }
  });
}

test('shared code never imports from a game, and games only import shared code by name', () => {
  for (const source of sources) {
    for (const folder of [source, ...inside(source)]) {
      for (const [file, text] of code(folder)) {
        for (const path of importsOf(text)) {
          if (path.startsWith('.')) assert.ok(new URL(path, new URL(file, top)).href.startsWith(new URL(source, top).href), `${file} imports ${path}`);
          else if (source === SHARED) assert.ok(['three', '#rapier'].includes(path), `${file} imports ${path}`);
        }
      }
    }
  }
});

test('every folder has a README that mentions each of its files', () => {
  const folders = sources.flatMap(inside);
  assert.ok(folders.length > 0);
  for (const folder of folders) {
    const readme = new URL(`${folder}README.md`, top);
    assert.ok(existsSync(readme), folder);
    const text = readFileSync(readme, 'utf8');
    for (const [file] of code(folder)) assert.ok(text.includes(`\`${file.split('/').at(-1)}\``), file);
  }
});
