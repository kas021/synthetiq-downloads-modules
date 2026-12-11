// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-08 the provider's MegaPlay stream rows moved to https://fetch1.nexabloom.top. The host was
// not declared, so every candidate row was refused. Fixture shapes mirror the observed response (synthetic IDs/paths).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const { createContentModuleApi, parseContentModuleDefinition } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/core/content-module.ts')).href);
const file = new URL('../modules-data/justanime-downloads.smod.json', import.meta.url);
const text = readFileSync(file, 'utf8');
const definition = parseContentModuleDefinition(text);
const catalogue = JSON.parse(readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8'));
const entry = catalogue.modules.find(m => m.file === 'modules-data/justanime-downloads.smod.json');

test('definition, version and catalogue hash agree', () => {
  assert.equal(definition.version, '0.1.0-experimental.5');
  assert.equal(entry.version, definition.version);
  assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
  assert.equal(definition.minHostVersion, 16);
});

test('the new stream host is declared exactly, without a wildcard', () => {
  assert(definition.origins.includes('https://fetch1.nexabloom.top'));
  assert(!definition.origins.some(o => o.includes('*') && o.includes('nexabloom')));
});

test('a MegaPlay row on fetch1.nexabloom.top is accepted; an undeclared host is not', async () => {
  const run = async host => {
    const seen = [];
    const api = createContentModuleApi(async request => {
      const url = new URL(request.url);
      assert.equal(url.hostname, 'core.justanime.to');
      assert.equal(url.pathname, '/api/watch/21507/episode/1/megaplay');
      const body = { sub: { sources: [{ url: `https://${host}/fixture/index.m3u8`, quality: 'auto', isM3U8: true }], subtitles: [] },
        dub: { sources: [], subtitles: [] }, exp: '1797901200' };
      return { ok: true, status: 200, headers: {}, body: JSON.stringify(body), finalUrl: request.url };
    }, { timeoutMs: 5000 });
    await api.download(definition, 'https://justanime.to/watch/21507/episode/1?sourceEp=1', 'sub', {
      includeFallbacks: true, acceptCandidate: candidate => { seen.push(candidate.id); return false; } }).catch(() => {});
    return seen;
  };
  assert.deepEqual(await run('fetch1.nexabloom.top'), ['justanime-megaplay:justanime-hls-sub']);
  assert.deepEqual(await run('undeclared.example.net'), []);
});
