import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const src = new URL('../src/', import.meta.url);
const folders = readdirSync(src, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name);
const code = (folder) => readdirSync(new URL(`${folder}/`, src)).filter((file) => file.endsWith('.js'))
  .map((file) => [`${folder}/${file}`, readFileSync(new URL(`${folder}/${file}`, src), 'utf8')]);

// What each may import: its own files, config.js and these.
for (const [folder, allowed] of [['rules', ['../parks/', '#rapier']], ['parks', []]]) {
  test(`${folder} knows nothing about drawing, sound or the page`, () => {
    const files = code(folder);
    assert.ok(files.length > 0);
    for (const [file, text] of files) {
      for (const [, path] of text.matchAll(/(?:from |import |import\()'([^']+)'/g)) {
        assert.ok(['./', '../config.js', ...allowed].some((start) => path.startsWith(start)), `${file} imports ${path}`);
      }
      assert.doesNotMatch(text, /(?<![.\w])(document|window|navigator|localStorage)\./, file);
    }
  });
}

test('every folder has a README that mentions each of its files', () => {
  assert.ok(folders.length > 0);
  for (const folder of folders) {
    const readme = new URL(`${folder}/README.md`, src);
    assert.ok(existsSync(readme), folder);
    const text = readFileSync(readme, 'utf8');
    for (const [file] of code(folder)) assert.ok(text.includes(`\`${file.split('/')[1]}\``), file);
  }
});
