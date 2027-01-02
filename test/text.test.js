import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CONFIG } from '../src/config.js';
import { PARKS } from '../src/parks/parks.js';
import { languageFor } from '../src/ui/language.js';
import { TEXT } from '../src/ui/text.js';

test('Japanese for ja, Traditional Chinese for zh-TW and English for the rest', () => {
  for (const locale of ['ja', 'ja-JP']) assert.equal(languageFor(locale), 'ja', locale);
  for (const locale of ['zh-TW', 'zh-tw', 'zh-Hant-TW', 'zh-Hant']) assert.equal(languageFor(locale), 'zh-TW', locale);
  for (const locale of ['en-US', 'fr', 'zh-HK', 'zh-CN', 'zh', 'zh-Hans-TW', '', 'not a locale', undefined]) {
    assert.equal(languageFor(locale), 'en', String(locale));
  }
});

// 'results.homer: string', for every piece of text
const shape = (value, path = '') => (typeof value === 'object'
  ? Object.entries(value).flatMap(([key, inner]) => shape(inner, path ? `${path}.${key}` : key))
  : [`${path}: ${typeof value}${typeof value === 'function' ? value.length : ''}`]);
const strings = (value) => (typeof value === 'object' ? Object.values(value).flatMap(strings) : typeof value === 'string' ? [value] : []);

for (const [language, text] of Object.entries(TEXT)) {
  test(`${language} has all the text`, () => {
    assert.deepEqual(shape(text).sort(), shape(TEXT.en).sort());
    for (const string of strings(text)) assert.ok(string.trim());
  });

  test(`${language} has everything the page asks for`, () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const keys = [...html.matchAll(/data-(?:text|label)="([^"]*)"/g)].map((match) => match[1]);
    assert.ok(keys.length > 40);
    for (const key of keys) assert.equal(typeof text.page[key], 'string', key);
  });
}

test('the slider has a stop for every difficulty, starts at Normal, and each has a name', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const [slider] = html.match(/<input [^>]*id="difficulty"[^>]*>/) ?? [];
  assert.ok(slider);
  const levels = Object.keys(CONFIG.difficulty);
  const number = (name) => Number(slider.match(new RegExp(`${name}="(\\d+)"`))[1]);
  assert.deepEqual([number('min'), number('max')], [0, levels.length - 1]);
  assert.equal(levels[number('value')], 'normal');
  for (const level of levels) for (const text of Object.values(TEXT)) assert.ok(text.page[level], level);
});

test('every type of pitch has a name in every language', () => {
  for (const text of Object.values(TEXT)) assert.deepEqual(Object.keys(text.pitches), Object.keys(CONFIG.pitchSpin));
});

test('every stadium has a name in every language', () => {
  for (const park of PARKS) {
    for (const language of ['ja', 'zh-TW']) assert.ok(park.names[language], `${park.name} in ${language}`);
  }
});

test('English counts one homer and two homers', () => {
  assert.equal(TEXT.en.homers(1), '1 homer');
  assert.equal(TEXT.en.homers(2), '2 homers');
  assert.match(TEXT.en.practiceSummary({ swings: 1, contact: '100%', exit: null, longest: null }), /^1 swing, 100% contact\.$/);
});
