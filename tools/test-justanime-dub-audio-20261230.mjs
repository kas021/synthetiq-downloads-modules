// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-30 MegaPlay served some titles as one playlist with several audio tracks (Japanese DEFAULT=YES) for
// both sub and dub. JustAnime's own DUB answer that day listed only the English track, so its DUB was correct;
// the DUB route named no audio language, so it would save Japanese if the several-audio playlist ever came
// through unchanged. experimental.6 names English. Synthetic IDs and paths only.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const { createContentModuleApi, parseContentModuleDefinition } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/core/content-module.ts')).href);
const { resolveDataModuleStream } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/modules/contentResolution.ts')).href);
const text = readFileSync(new URL('../modules-data/justanime-downloads.smod.json', import.meta.url), 'utf8');
const definition = parseContentModuleDefinition(text);
const catalogue = JSON.parse(readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8'));
const entry = catalogue.modules.find(m => m.file === 'modules-data/justanime-downloads.smod.json');
const href = 'https://justanime.to/watch/21507/episode/1?sourceEp=1';

const media = '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:6\n' +
  Array.from({ length: 240 }, (_, i) => `#EXTINF:6.0,\nseg${i}.ts\n`).join('') + '#EXT-X-ENDLIST\n';
const rendition = (name, language, isDefault) =>
  `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aac",NAME="${name}",DEFAULT=${isDefault ? 'YES' : 'NO'},AUTOSELECT=${isDefault ? 'YES' : 'NO'},LANGUAGE="${language}",URI="audio/${language}/index.m3u8"\n`;
// 'english-only' (as the provider answered), 'multi' (it, ja default, en), 'no-english' (it, ja default), 'muxed'
const master = audio => '#EXTM3U\n' + ({
  'english-only': rendition('English', 'en', true),
  multi: rendition('Italian', 'it', false) + rendition('Japanese', 'ja', true) + rendition('English', 'en', false),
  'no-english': rendition('Italian', 'it', false) + rendition('Japanese', 'ja', true), muxed: '' })[audio] +
  `#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720${audio === 'muxed' ? '' : ',AUDIO="aac"'}\nindex-f1.m3u8\n`;

function fixture(audio) {
  const calls = [];
  const http = async request => {
    const url = new URL(request.url); calls.push(url);
    const playlist = body => ({ ok: true, status: 200, headers: { 'content-type': 'application/vnd.apple.mpegurl' }, body, finalUrl: request.url });
    if (url.hostname === 'core.justanime.to') {
      if (!url.pathname.endsWith('/megaplay')) return { ok: false, status: 502, headers: {}, body: 'error code: 502', finalUrl: request.url };
      const row = variant => ({ sources: [{ url: `https://fetch1.nexabloom.top/fixture/${variant}/master.m3u8`, quality: 'auto', isM3U8: true }],
        subtitles: [{ url: 'https://ow13u.mysubsplay.com/fixture/eng.vtt', lang: 'English', label: 'English', language: 'en', kind: 'captions', default: true }], headers: {} });
      return { ok: true, status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sub: row('sub'), dub: row('dub'), exp: '1798124400' }), finalUrl: request.url };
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
  return { result, audioRequests: f.calls.filter(url => url.pathname.includes('/audio/')).map(url => url.pathname.split('/audio/')[1].split('/')[0]) };
}

test('definition, version and catalogue hash agree; host and origins unchanged', () => {
  assert.equal(definition.version, '0.1.0-experimental.6');
  assert.equal(entry.version, definition.version);
  assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
  assert.equal(definition.minHostVersion, 16);
  assert.equal(entry.minHostVersion, 16);
});

test('only the MegaPlay DUB row names an audio language', () => {
  const named = [];
  for (const route of definition.capabilities.download.alternatives)
    for (const source of route.candidateSources)
      if (source.candidate.audioLanguage) named.push([route.id, source.variant, source.candidate.audioLanguage]);
  assert.deepEqual(named, [['justanime-megaplay', 'dub', { value: 'en' }]]);
});

test('DUB with only an English track (as the provider answers today) still resolves', async () => {
  const { result, audioRequests } = await resolve('dub', 'english-only');
  assert.ok(!(result instanceof Error), String(result?.message));
  assert.equal(result.serverId, 'justanime-megaplay:justanime-hls-dub');
  assert.equal(result.info.audio.language, 'en');
  assert.deepEqual(audioRequests, ['en']);
});

test('DUB on a several-audio playlist saves the English track, never the Japanese default', async () => {
  const { result, audioRequests } = await resolve('dub', 'multi');
  assert.ok(!(result instanceof Error), String(result?.message));
  assert.equal(result.info.audio.language, 'en');
  assert.deepEqual(audioRequests, ['en']);
});

test('the MegaPlay DUB row is refused when the playlist has no English track', async () => {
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
