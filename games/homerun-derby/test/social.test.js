import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const meta = Object.fromEntries([...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)">/g)].map(([, key, value]) => [key, value]));
const SITE = 'https://dwi2.github.io/homerun-derby/homerun-derby/';

test('a shared link has a title, a description and a large picture', () => {
  for (const key of ['description', 'og:title', 'og:description', 'og:image:alt', 'og:site_name']) assert.ok(meta[key], key);
  assert.equal(meta['og:type'], 'website');
  assert.equal(meta['og:url'], SITE);
  assert.equal(meta['twitter:card'], 'summary_large_image');
  assert.ok(html.includes(`<link rel="canonical" href="${SITE}">`));
});

test('the picture is published, at the size the page says', () => {
  // Social sites need the full address. Vite publishes what's in public/ as it is.
  assert.ok(meta['og:image'].startsWith(SITE));
  const jpeg = readFileSync(new URL(`../public/${meta['og:image'].slice(SITE.length)}`, import.meta.url));
  assert.ok(jpeg.length < 300_000, 'some apps skip big pictures');
  let at = 2;
  while (![0xc0, 0xc1, 0xc2].includes(jpeg[at + 1])) at += 2 + jpeg.readUInt16BE(at + 2);
  const size = [jpeg.readUInt16BE(at + 7), jpeg.readUInt16BE(at + 5)];
  assert.deepEqual(size, [1200, 630]);
  assert.deepEqual([meta['og:image:width'], meta['og:image:height']].map(Number), size);
});

test('the page has an icon for browser tabs and for home screens', () => {
  const icons = [...html.matchAll(/<link rel="(icon|apple-touch-icon)"[^>]* href="\/([^"]+)"/g)].map(([, rel, file]) => [rel, file]);
  assert.deepEqual(icons.map(([rel]) => rel), ['icon', 'icon', 'apple-touch-icon']);
  for (const [, file] of icons) assert.ok(readFileSync(new URL(`../public/${file}`, import.meta.url)).length > 0, file);
});
