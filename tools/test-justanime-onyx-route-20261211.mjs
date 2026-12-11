// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-11 JustAnime's own server list (/api/watch/<id>/episode/<n>/servers) offered "onyx" besides MegaPlay.
// Onyx answers with a playlist on core.justanime.to (the provider's proxy) whose segments are on s-<n>.megavid.se
// and need the provider-stated Referer https://animex.one/. Its SUB has burned-in English subtitles and no
// caption file. Fixture shapes mirror the observed response (synthetic IDs/paths).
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

test('definition, version and catalogue hash agree; host unchanged', () => {
  assert.equal(definition.version, '0.1.0-experimental.5');
  assert.equal(entry.version, definition.version);
  assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
  assert.equal(definition.minHostVersion, 16);
});

test('MegaPlay stays first; Onyx is the second route for SUB and DUB', () => {
  const ids = definition.capabilities.download.alternatives.map(a => a.id);
  assert.deepEqual(ids, ['justanime-megaplay', 'justanime-onyx']);
  const onyx = definition.capabilities.download.alternatives[1];
  assert.deepEqual(onyx.variants, ['sub', 'dub']);
  assert.equal(onyx.headers.Referer, 'https://animex.one/');
  assert.equal(onyx.subtitlesByLanguage, undefined);
  assert(definition.origins.includes('https://animex.one'));
  assert(definition.origins.includes('https://*.megavid.se'));
});

const body = (subUrl, dubUrl) => JSON.stringify({
  sub: { sources: subUrl ? [{ url: subUrl, quality: 'auto', isM3U8: true }] : [], subtitles: [], headers: { Referer: 'https://animex.one/' } },
  dub: { sources: dubUrl ? [{ url: dubUrl, quality: 'auto', isM3U8: true }] : [], subtitles: [], headers: { Referer: 'https://animex.one/' } },
  exp: '1798124400' });

async function offered(variant, { megaplay, onyx }) {
  const seen = [];
  const api = createContentModuleApi(async request => {
    const url = new URL(request.url);
    assert.equal(url.hostname, 'core.justanime.to');
    const server = url.pathname.match(/^\/api\/watch\/21507\/episode\/1\/(megaplay|onyx)$/)?.[1];
    assert(server, `unexpected path ${url.pathname}`);
    const answer = server === 'megaplay' ? megaplay : onyx;
    if (!answer) return { ok: false, status: 502, headers: {}, body: 'error code: 502', finalUrl: request.url };
    return { ok: true, status: 200, headers: {}, body: answer, finalUrl: request.url };
  }, { timeoutMs: 5000 });
  await api.download(definition, 'https://justanime.to/watch/21507/episode/1?sourceEp=1', variant, {
    includeFallbacks: true, acceptCandidate: candidate => { seen.push(candidate.id); return false; } }).catch(() => {});
  return seen;
}

test('Onyx rows on the provider playlist proxy are offered after MegaPlay, per audio variant', async () => {
  const onyx = body('https://core.justanime.to/api/hls/fixtureSub.m3u8', 'https://core.justanime.to/api/hls/fixtureDub.m3u8');
  const megaplay = body('https://fetch1.nexabloom.top/fixture/index.m3u8', 'https://fetch1.nexabloom.top/fixture/dub.m3u8');
  assert.deepEqual(await offered('sub', { megaplay, onyx }), ['justanime-megaplay:justanime-hls-sub', 'justanime-onyx:justanime-onyx-sub']);
  assert.deepEqual(await offered('dub', { megaplay, onyx }), ['justanime-megaplay:justanime-hls-dub', 'justanime-onyx:justanime-onyx-dub']);
});

test('when MegaPlay fails, Onyx still answers; a DUB request never takes the Onyx SUB row', async () => {
  const onyxSubOnly = body('https://core.justanime.to/api/hls/fixtureSub.m3u8', undefined);
  assert.deepEqual(await offered('sub', { onyx: onyxSubOnly }), ['justanime-onyx:justanime-onyx-sub']);
  assert.deepEqual(await offered('dub', { onyx: onyxSubOnly }), []);
});

test('an Onyx row on an undeclared host is refused', async () => {
  const onyx = body('https://undeclared.example.net/api/hls/fixtureSub.m3u8', undefined);
  assert.deepEqual(await offered('sub', { onyx }), []);
});
