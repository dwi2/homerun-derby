import { test } from 'node:test';
import assert from 'node:assert/strict';
import { languageFor } from '../src/ui/language.js';

test('Japanese for ja, Traditional Chinese for zh-TW and English for the rest', () => {
  for (const locale of ['ja', 'ja-JP']) assert.equal(languageFor(locale), 'ja', locale);
  for (const locale of ['zh-TW', 'zh-tw', 'zh-Hant-TW', 'zh-Hant']) assert.equal(languageFor(locale), 'zh-TW', locale);
  for (const locale of ['en-US', 'fr', 'zh-HK', 'zh-CN', 'zh', 'zh-Hans-TW', '', 'not a locale', undefined]) {
    assert.equal(languageFor(locale), 'en', String(locale));
  }
});
