// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-30 MegaPlay served some titles as one playlist with several audio tracks (Japanese DEFAULT=YES) for
// both its sub and dub player IDs. AniPM's MegaPlay backup DUB route named no audio language. experimental.6 names
// English. Offline fixture only: ani.pm showed a bot challenge to the workstation that day and was not requested.
// Synthetic opaque values; the provider response shapes are the ones the existing Settlar fixture uses.
import assert from 'node:assert/strict';
import { createCipheriv, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const { createContentModuleApi, parseContentModuleDefinition } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/core/content-module.ts')).href);
const text = readFileSync(new URL('../modules-data/anipm-downloads.smod.json', import.meta.url), 'utf8');
const definition = parseContentModuleDefinition(text);
const raw = JSON.parse(text);
const catalogue = JSON.parse(readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8'));
const entry = catalogue.modules.find(m => m.file === 'modules-data/anipm-downloads.smod.json');
const href = 'https://ani.pm/anime/1610/episode/1?sourceEp=1';
const route = id => raw.capabilities.download.alternatives.find(a => a.id === id);

// Settlar is unavailable (no selection), the MegaPlay backup embed is offered.
function fixture() {
  const calls = [];
  const api = createContentModuleApi(async request => {
    const url = new URL(request.url); calls.push(url);
    const json = data => ({ ok: true, status: 200, headers: {}, body: JSON.stringify(data), finalUrl: request.url });
    if (url.pathname === '/api/anime/series/1610') return json({ id: 1610, source: 'settlar' });
    if (url.pathname === '/api/anime/playback-bootstrap/settlar/1610') {
      const lang = url.searchParams.get('lang');
      return json({ id: 1610, episode: 1, requestedLanguage: lang, effectiveLanguage: lang, availability: { sub: true, dub: true },
        backupEmbed: { available: true, episode: 1, language: lang, url: `https://megaplay.buzz/stream/s-2/${lang === 'dub' ? 742 : 741}/${lang}` } });
    }
    if (url.origin === 'https://megaplay.buzz' && url.pathname.startsWith('/stream/s-2/'))
      return { ok: true, status: 200, headers: {}, body: `<div class="fix-area" data-id="${url.pathname.endsWith('/dub') ? 742 : 741}"></div>`, finalUrl: request.url };
    if (url.origin === 'https://megaplay.buzz' && url.pathname === '/stream/getSourcesNew') {
      const spec = route('anipm-megaplay-dub').steps.at(-1).response;
      const cipher = createCipheriv('aes-256-cbc', Buffer.from(spec.keyHex, 'hex'), Buffer.from(spec.ivHex, 'hex'));
      const enc = Buffer.concat([cipher.update(JSON.stringify({ file: 'https://fetch.nexabloom.top/anime/one-file/master.m3u8' })), cipher.final()]).toString('base64url');
      return json({ enc, tracks: [], server: 1 });
    }
    return { ok: false, status: 404, headers: {}, body: '', finalUrl: request.url };
  });
  return { api, calls };
}

test('definition, version and catalogue hash agree; host and origins unchanged', () => {
  assert.equal(definition.version, '0.1.0-experimental.6');
  assert.equal(entry.version, definition.version);
  assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
  assert.equal(definition.minHostVersion, 17);
  assert.equal(entry.minHostVersion, 17);
});

test('every DUB route names English audio; the MegaPlay SUB route names none; Settlar is untouched', () => {
  assert.deepEqual(route('anipm-megaplay-dub').candidate.audioLanguage, { value: 'en' });
  assert.equal(route('anipm-megaplay-sub').candidate.audioLanguage, undefined);
  assert.deepEqual(route('anipm-settlar-dub').candidateSources[0].candidate.audioLanguage, { value: 'en' });
  assert.deepEqual(route('anipm-settlar-sub').candidateSources[0].candidate.audioLanguage, { value: 'jpn' });
  const { candidate, ...dubRest } = route('anipm-megaplay-dub');
  const { audioLanguage, ...candidateRest } = candidate;
  const sub = route('anipm-megaplay-sub');
  // Apart from the id, label, variant, the availability flag it checks and the audio requirement, DUB is the SUB route.
  const normal = value => JSON.stringify(value).replaceAll('availability.dub', 'availability.sub');
  assert.equal(normal(candidateRest), normal(sub.candidate));
  assert.equal(normal(dubRest.steps), normal(sub.steps));
});

test('the MegaPlay backup DUB candidate carries the English audio requirement to the host', async () => {
  const f = fixture();
  const result = await f.api.download(definition, href, 'dub');
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].audioLanguage, 'en');
  assert.equal(new URL(result.candidates[0].url).origin, 'https://fetch.nexabloom.top');
  assert.equal(f.calls.find(url => url.pathname === '/stream/getSourcesNew').searchParams.get('id'), '742');
  assert.equal(f.calls.find(url => url.pathname === '/stream/getSourcesNew').searchParams.get('type'), 'dub');
});

test('the MegaPlay backup SUB candidate carries no audio requirement', async () => {
  const f = fixture();
  const result = await f.api.download(definition, href, 'sub');
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].audioLanguage, undefined);
  assert.equal(f.calls.find(url => url.pathname === '/stream/getSourcesNew').searchParams.get('id'), '741');
});
