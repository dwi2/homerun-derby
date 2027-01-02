import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DERBY, ES_CON, PARKS, PAYPAY_DOME, TAICHUNG, TAINAN, XINZHUANG } from '../src/parks/parks.js';
import { pickVisitors } from '../src/rules/visitors.js';

// Everyone who can turn up, trying the whole range of the random number.
const possible = (park, parks) => new Set(Array.from({ length: 100 }, (_, i) => pickVisitors(park, parks, () => i / 100)));

test('any club but the home one can visit', () => {
  for (const park of PARKS) {
    const others = PARKS.filter((other) => other.away && other !== park).map((other) => other.away);
    assert.deepEqual(possible(park, PARKS), new Set(others), park.name);
  }
  assert.equal(possible(DERBY, PARKS).size, 5);
  assert.equal(possible(TAICHUNG, PARKS).size, 4);
});

test('each club is as likely as the others', () => {
  const visits = Array.from({ length: 400 }, (_, i) => pickVisitors(XINZHUANG, PARKS, () => i / 400));
  for (const { away } of [TAICHUNG, TAINAN, PAYPAY_DOME, ES_CON]) assert.equal(visits.filter((v) => v === away).length, 100);
});

test("a hidden stadium's club stays away until it is unlocked", () => {
  const open = PARKS.filter((park) => park !== ES_CON);
  for (const park of open) assert.ok(!possible(park, open).has(ES_CON.away));
});

test('every road uniform has all its colours, and nobody is in red', () => {
  for (const { away, name } of PARKS.filter((park) => park.away)) {
    for (const part of ['jersey', 'trousers', 'cap', 'shoes', 'trim']) assert.match(away[part], /^#[0-9a-f]{6}$/, `${name} ${part}`);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(away.jersey.slice(i, i + 2), 16));
    assert.ok(r <= b || g >= 0.4 * r, name); // orange is fine
  }
});

test('no stadium describes the same thing twice', () => {
  // A repeated key would silently replace the first one.
  const source = readFileSync(new URL('../src/parks/parks.js', import.meta.url), 'utf8');
  for (const [, name, body] of source.matchAll(/^export const (\w+) = \{\n([\s\S]*?)^\};/gm)) {
    const keys = [...body.matchAll(/^  (\w+):/gm)].map((match) => match[1]);
    assert.ok(keys.length > 10, name);
    assert.equal(new Set(keys).size, keys.length, name);
  }
});

test('the same club never visits twice in a row', () => {
  for (const park of PARKS) {
    for (const { away: last } of PARKS.filter((other) => other.away)) {
      const next = new Set(Array.from({ length: 100 }, (_, i) => pickVisitors(park, PARKS, () => i / 100, last)));
      assert.ok(!next.has(last), park.name);
      assert.ok(next.size >= 2, park.name);
    }
  }
});

test('if the last visitors are the only ones left, they stay', () => {
  assert.equal(pickVisitors(DERBY, [DERBY, TAICHUNG], () => 0.5, TAICHUNG.away), TAICHUNG.away);
});
