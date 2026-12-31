import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unitsFor } from '../src/ui/units.js';

test('US locales use mph and feet', () => {
  for (const locale of ['en-US', 'es-US', 'en-Latn-US']) {
    const units = unitsFor(locale);
    assert.equal(units.speed(105), '105 mph', locale);
    assert.equal(units.distance(428.4), '428 ft', locale);
    assert.equal(units.length(400), 400, locale);
    assert.equal(units.lengthName, 'ft', locale);
  }
});

test('everywhere else uses km/h and metres', () => {
  for (const locale of ['zh-TW', 'ja-JP', 'en-GB', 'fr', 'en']) {
    const units = unitsFor(locale);
    assert.equal(units.speed(105), '169 km/h', locale);
    assert.equal(units.distance(428.4), '131 m', locale);
    assert.equal(units.length(400), 122, locale);
    assert.equal(units.lengthName, 'm', locale);
  }
});

test('a missing or malformed locale falls back to metric', () => {
  for (const locale of [undefined, '', 'not_a_locale!']) {
    assert.equal(unitsFor(locale).distance(400), '122 m');
  }
});
