// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-30 MegaPlay answered Death Note E1 (/stream/mal/<id>/1/sub and /dub, different player IDs) with the
// same master playlist: seven audio renditions, Japanese DEFAULT=YES. The DUB routes named no audio language, so
// the Japanese rendition was saved as DUB. Synthetic IDs and hosts only.
import assert from 'node:assert/strict';
import { createCipheriv, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const { createContentModuleApi, parseContentModuleDefinition } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/core/content-module.ts')).href);
const { resolveDataModuleStream } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/modules/contentResolution.ts')).href);
const text = readFileSync(new URL('../modules-data/animekai-downloads.smod.json', import.meta.url), 'utf8');
const definition = parseContentModuleDefinition(text);
const catalogue = JSON.parse(readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8'));
const entry = catalogue.modules.find(m => m.file === 'modules-data/animekai-downloads.smod.json');
const href = 'https://animekai.be/watch/exact-title/ep-1?ep=1';

const media = '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:6\n' +
  Array.from({ length: 240 }, (_, i) => `#EXTINF:6.0,\nseg${i}.ts\n`).join('') + '#EXT-X-ENDLIST\n';
const rendition = (name, language, isDefault) =>
  `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aac",NAME="${name}",DEFAULT=${isDefault ? 'YES' : 'NO'},AUTOSELECT=${isDefault ? 'YES' : 'NO'},LANGUAGE="${language}",URI="audio/${language}/index.m3u8"\n`;
// audio: 'multi' (it, ja default, en), 'no-english' (it, ja default), 'muxed' (no audio group)
const master = audio => '#EXTM3U\n' + (audio === 'muxed' ? '' :
  rendition('Italian', 'it', false) + rendition('Japanese', 'ja', true) + (audio === 'no-english' ? '' : rendition('English', 'en', false))) +
  `#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720${audio === 'muxed' ? '' : ',AUDIO="aac"'}\nindex-f1.m3u8\n`;

function fixture(audio) {
  const calls = [];
  const http = async request => {
    const url = new URL(request.url); calls.push(url);
    const json = data => ({ ok: true, status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), finalUrl: request.url });
    const playlist = body => ({ ok: true, status: 200, headers: { 'content-type': 'application/vnd.apple.mpegurl' }, body, finalUrl: request.url });
    if (url.hostname === 'animekai.be') return json({ sources: {
      sub: [{ source_url: 'https://megaplay.buzz/stream/mal/1/1/sub' }], dub: [{ source_url: 'https://megaplay.buzz/stream/mal/1/1/dub' }] } });
    if (url.pathname.startsWith('/stream/mal/'))
      return { ok: true, status: 200, headers: {}, body: `<div class="fix-area" data-id="${url.pathname.endsWith('/dub') ? 742 : 741}"></div>`, finalUrl: request.url };
    if (url.pathname === '/stream/getSourcesNew' || url.pathname === '/stream/getSources') {
      const spec = definition.capabilities.download.alternatives[0].steps.at(-1).response;
      const cipher = createCipheriv('aes-256-cbc', Buffer.from(spec.keyHex, 'hex'), Buffer.from(spec.ivHex, 'hex'));
      // One file for both player IDs, as observed.
      const enc = Buffer.concat([cipher.update(JSON.stringify({ file: 'https://fetch1.nexabloom.top/anime/one-file/master.m3u8' })), cipher.final()]).toString('base64url');
      return json({ enc, tracks: [{ file: 'https://ow13u.mysubsplay.com/fixture/eng.vtt', label: 'English', kind: 'captions', default: true }], server: 1 });
    }
    if (url.pathname.endsWith('/master.m3u8')) return playlist(master(audio));
    if (url.pathname.endsWith('.m3u8')) return playlist(media);
    if (url.pathname.endsWith('.vtt')) return { ok: true, status: 200, headers: { 'content-type': 'text/vtt' }, body: 'WEBVTT\n\n00:00.000 --> 00:01.000\nx\n', finalUrl: request.url };
    return { ok: true, status: 200, headers: { 'content-type': 'video/mp2t' }, body: '', finalUrl: request.url };
  };
  return { api: createContentModuleApi(http, { timeoutMs: 5000 }), http, calls };
}
const mapSubtitles = tracks => tracks.map(track => ({ id: track.id, label: track.label ?? '', url: track.url ?? '', languageTag: track.language ?? 'en', format: 'auto', forced: false, sdh: false }));
async function resolve(language, audio) {
  const f = fixture(audio);
  const result = await resolveDataModuleStream({ api: f.api, definition, href, language, http: f.http, mapSubtitles }).then(resolved => resolved, error => error);
  return { result, audioRequests: f.calls.filter(url => url.pathname.includes('/audio/')).map(url => url.pathname.split('/audio/')[1].split('/')[0]), calls: f.calls };
}

test('definition, version and catalogue hash agree; host and origins unchanged', () => {
  assert.equal(definition.version, '0.1.0-experimental.5');
  assert.equal(entry.version, definition.version);
  assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
  assert.equal(definition.minHostVersion, 16);
  assert.equal(entry.minHostVersion, 16);
  assert.equal(definition.origins.length, 14);
});

test('both DUB routes name English audio; no SUB route names a language', () => {
  for (const route of definition.capabilities.download.alternatives)
    for (const source of route.candidateSources) {
      assert.equal(source.variant, route.variants[0], route.id);
      if (source.variant === 'dub') assert.deepEqual(source.candidate.audioLanguage, { value: 'en' }, route.id);
      else assert.equal(source.candidate.audioLanguage, undefined, route.id);
    }
});

test('DUB on a several-audio playlist saves the English rendition, never the Japanese default', async () => {
  const { result, audioRequests, calls } = await resolve('dub', 'multi');
  assert.ok(!(result instanceof Error), String(result?.message));
  assert.equal(result.serverId, 'megaplay-dub:primary');
  assert.equal(result.info.audio.language, 'en');
  assert.deepEqual(audioRequests, ['en']);
  assert.equal(calls.find(url => url.pathname === '/stream/getSourcesNew').searchParams.get('id'), '742');
});

test('DUB is refused when the playlist has no English rendition', async () => {
  const { result, audioRequests } = await resolve('dub', 'no-english');
  assert.ok(result instanceof Error);
  assert.deepEqual(audioRequests, []);
});

test('SUB on a several-audio playlist keeps the playlist default (Japanese)', async () => {
  const { result, audioRequests } = await resolve('sub', 'multi');
  assert.ok(!(result instanceof Error), String(result?.message));
  assert.equal(result.info.audio.language, 'ja');
  assert.deepEqual(audioRequests, ['ja']);
});

for (const language of ['sub', 'dub'])
  test(`${language.toUpperCase()} single-audio (muxed) playlist still resolves`, async () => {
    const { result } = await resolve(language, 'muxed');
    assert.ok(!(result instanceof Error), String(result?.message));
    assert.equal(result.info.audio, undefined);
  });
