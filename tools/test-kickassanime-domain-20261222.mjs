// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-22 kaa.lt answered every request (including POST /api/fsearch) with HTTP 301 to the same path on
// kaa.al, which serves the same API and slugs. The definition now addresses kaa.al directly.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const { parseContentModuleDefinition } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/core/content-module.ts')).href);
const file = new URL('../modules-data/kickassanime-downloads.smod.json', import.meta.url);
const text = readFileSync(file, 'utf8');
const definition = parseContentModuleDefinition(text);
const catalogue = JSON.parse(readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8'));
const entry = catalogue.modules.find(m => m.file === 'modules-data/kickassanime-downloads.smod.json');

test('definition, version and catalogue hash agree; identity and host unchanged', () => {
  assert.equal(definition.version, '0.1.0-experimental.6');
  assert.equal(entry.version, definition.version);
  assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
  assert.equal(definition.minHostVersion, 16);
  assert.equal(definition.id, 'kickassanime-v1');
  assert.equal(definition.moduleFamilyId, 'kickassanime_v1');
});

test('the old kaa.lt domain is gone and kaa.al is the only provider origin', () => {
  assert.ok(!text.includes('kaa.lt'));
  assert.deepEqual(definition.origins, [
    'https://kaa.al',
    'https://krussdomi.com',
    'https://bl.krussdomi.com',
    'https://hls.krussdomi.com',
    'https://subst.krussdomi.com',
    'https://subbl.krussdomi.com',
  ]);
});

test('every provider request and Referer points at kaa.al', () => {
  const origins = [...text.matchAll(/"origin": "([^"]+)"/g)].map(m => m[1]);
  assert.ok(origins.length > 0);
  for (const origin of origins) assert.equal(origin, 'https://kaa.al');
  const referers = [...text.matchAll(/"Referer": "([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual([...new Set(referers)].sort(), ['https://kaa.al/', 'https://krussdomi.com/']);
});
