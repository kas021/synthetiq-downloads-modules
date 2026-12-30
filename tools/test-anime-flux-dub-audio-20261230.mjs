// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-30 MegaPlay served Death Note E1 as one master playlist with seven audio renditions (Japanese
// DEFAULT=YES, English, Italian, ...) for both SUB and DUB, through AniKage's Koto proxy and from
// fetch1.nexabloom.top. The DUB routes saved the default (Japanese) rendition. Synthetic IDs and hosts only.
import assert from 'node:assert/strict';
import { createCipheriv, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const { createContentModuleApi, parseContentModuleDefinition } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/core/content-module.ts')).href);
const { resolveDataModuleStream } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/modules/contentResolution.ts')).href);
const read = stem => readFileSync(new URL(`../modules-data/${stem}.smod.json`, import.meta.url), 'utf8');
const catalogue = JSON.parse(readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8'));
const modules = [
  ['Anime', 'synthetiq-anime', 'anicrowd:101:2', 'anikage'],
  ['Flux', 'synthetiq-flux', 'flux:101:2', 'anikage-koto-dub'],
].map(([name, stem, href, dubRoute]) => ({ name, stem, href, dubRoute, text: read(stem), definition: parseContentModuleDefinition(read(stem)) }));

const media = '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:6\n' +
  Array.from({ length: 240 }, (_, i) => `#EXTINF:6.0,\nseg${i}.ts\n`).join('') + '#EXT-X-ENDLIST\n';
const rendition = (name, language, isDefault) =>
  `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aac",NAME="${name}",DEFAULT=${isDefault ? 'YES' : 'NO'},AUTOSELECT=${isDefault ? 'YES' : 'NO'},LANGUAGE="${language}",CHANNELS="2",URI="audio/${language}/index.m3u8"\n`;
// mode.audio: 'multi' (it, ja default, en), 'no-english' (it, ja default), 'muxed' (no audio group)
const master = mode => '#EXTM3U\n' + (mode.audio === 'muxed' ? '' :
  rendition('Italian', 'it', false) + rendition('Japanese', 'ja', true) + (mode.audio === 'no-english' ? '' : rendition('English', 'en', false))) +
  `#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2"${mode.audio === 'muxed' ? '' : ',AUDIO="aac"'}\nindex-f1.m3u8\n`;

function fixture(definition, mode = {}) {
  const calls = [];
  const json = (url, data) => ({ ok: true, status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), finalUrl: url });
  const playlist = (url, body) => ({ ok: true, status: 200, headers: { 'content-type': 'application/vnd.apple.mpegurl' }, body, finalUrl: url });
  const http = async request => {
    const url = new URL(request.url); calls.push(url);
    if (url.origin === 'https://graphql.anilist.co')
      return json(request.url, { data: { Media: { id: 101, idMal: 1001, title: { romaji: 'Exact fixture', native: 'Exact fixture' } } } });
    if (url.pathname === '/api/media/anime/browse')
      return json(request.url, { data: [{ anilistId: 101, slug: 'exact-fixture', duration: 24, format: 'TV' }] });
    if (url.pathname === '/api/media/anime/exact-fixture/episodes')
      return json(request.url, [{ number: 1, runtime: 24 }, { number: 2, runtime: 24 }]);
    if (url.pathname === '/api/media/anime/exact-fixture/episodes/2/sources') {
      const lang = url.searchParams.get('lang');
      return json(request.url, {
        sources: mode.kotoSources === false ? [] : [{ url: `TOKEN-${lang}/master.m3u8`, quality: 'Vidstream-2', isM3U8: true }],
        subtitles: [{ file: `CAP-${lang}`, label: 'English', kind: 'captions', default: true }],
        embedOptions: [{ key: 'koto', url: `https://megaplay.buzz/videojs/stream/s-2/77/${lang}` }],
      });
    }
    if (url.origin === 'https://megaplay.buzz' && url.pathname.startsWith('/videojs/stream/s-2/77/'))
      return { ok: true, status: 200, headers: {}, body: `<div class="fix-area" data-id="${url.pathname.endsWith('/dub') ? 5552 : 5551}"></div>`, finalUrl: request.url };
    if (url.origin === 'https://megaplay.buzz' && url.pathname === '/stream/getSourcesNew') {
      const spec = definition.capabilities.download.alternatives.find(route => route.id === 'anikage-megaplay-2').steps.at(-1).response;
      const cipher = createCipheriv('aes-256-cbc', Buffer.from(spec.keyHex, 'hex'), Buffer.from(spec.ivHex, 'hex'));
      // One file for both audio variants, as observed: the audio is chosen inside the playlist.
      const file = `https://${mode.fallbackHost ?? 'fetch1.nexabloom.top'}/anime/one-file/master.m3u8`;
      return json(request.url, { tracks: [{ file: 'https://megaplay.buzz/en.vtt', label: 'English', kind: 'captions' }],
        enc: Buffer.concat([cipher.update(JSON.stringify({ file })), cipher.final()]).toString('base64url') });
    }
    if (url.pathname.endsWith('/master.m3u8')) return playlist(request.url, master(mode));
    if (url.pathname.endsWith('.m3u8')) return playlist(request.url, media);
    if (/\/seg\d+\.ts$/.test(url.pathname)) return { ok: true, status: 200, headers: { 'content-type': 'video/mp2t' }, body: '', finalUrl: request.url };
    if (url.pathname.includes('CAP-') || url.pathname.endsWith('.vtt')) return { ok: true, status: 200, headers: { 'content-type': 'text/vtt' }, body: 'WEBVTT\n\n00:00.000 --> 00:01.000\nx\n', finalUrl: request.url };
    return json(request.url, {});
  };
  return { api: createContentModuleApi(http), http, calls };
}
const mapSubtitles = tracks => tracks.map(track => ({ id: track.id, label: track.label ?? '', url: track.url ?? '', languageTag: track.language ?? 'en', format: 'auto', forced: false, sdh: false }));
async function resolve(definition, href, language, mode, selectedServerId) {
  const f = fixture(definition, mode);
  const failures = [];
  const result = await resolveDataModuleStream({ api: f.api, definition, href, language, http: f.http, mapSubtitles,
    ...(selectedServerId ? { selectedServerId } : {}),
    onTrace: event => { if (event.outcome === 'failed' && event.alternativeId) failures.push(event); } })
    .then(resolved => resolved, error => error);
  return { result, failures, calls: f.calls };
}
const audioRequests = calls => calls.filter(url => url.pathname.includes('/audio/')).map(url => url.pathname.split('/audio/')[1].split('/')[0]);

for (const { name, stem, href, dubRoute, text, definition } of modules) {
  test(`${name}: version and catalogue hash agree; identity and host unchanged`, () => {
    const entry = catalogue.modules.find(m => m.file === `modules-data/${stem}.smod.json`);
    assert.equal(entry.version, definition.version);
    assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
    assert.equal(entry.minHostVersion, 16);
    assert.equal(definition.minHostVersion, 16);
  });

  test(`${name}: only the exact MegaPlay host fetch1.nexabloom.top is added (no new wildcard)`, () => {
    assert.ok(definition.origins.includes('https://fetch1.nexabloom.top'));
    assert.equal(definition.origins.filter(origin => origin.includes('nexabloom')).every(origin => !origin.includes('*')), true);
    assert.equal(definition.origins.length, 23);
  });

  test(`${name}: every DUB candidate names English audio; no SUB candidate names a language`, () => {
    for (const route of definition.capabilities.download.alternatives)
      for (const source of route.candidateSources ?? []) {
        if (source.variant === 'dub') assert.deepEqual(source.candidate.audioLanguage, { value: 'en' }, route.id);
        else assert.equal(source.candidate.audioLanguage, undefined, route.id);
      }
    for (const route of definition.capabilities.download.alternatives) {
      assert.equal(route.candidate, undefined, `${route.id} has no audio-blind legacy candidate`);
      assert.ok((route.candidateSources ?? []).every(source => source.variant === 'sub' || source.variant === 'dub'), route.id);
    }
  });

  test(`${name} DUB on a several-audio playlist saves the English rendition, never the Japanese default`, async () => {
    const { result, calls } = await resolve(definition, href, 'dub', { audio: 'multi' });
    assert.ok(!(result instanceof Error), String(result?.message));
    assert.equal(result.serverId, `${dubRoute}:direct`);
    assert.equal(result.info.audio.language, 'en');
    assert.match(result.info.audio.url, /\/audio\/en\/index\.m3u8$/);
    assert.deepEqual(audioRequests(calls), ['en']);
    assert.equal(calls.some(url => url.searchParams.get('lang') === 'sub'), false, 'a DUB request never asks for SUB');
  });

  test(`${name} DUB is refused when the playlist has no English rendition (Japanese is never saved as DUB)`, async () => {
    const { result, calls } = await resolve(definition, href, 'dub', { audio: 'no-english' });
    assert.ok(result instanceof Error);
    assert.deepEqual(audioRequests(calls), []);
  });

  test(`${name} SUB on a several-audio playlist keeps the playlist default (Japanese)`, async () => {
    const { result, calls } = await resolve(definition, href, 'sub', { audio: 'multi' });
    assert.ok(!(result instanceof Error), String(result?.message));
    assert.equal(result.info.audio.language, 'ja');
    assert.deepEqual(audioRequests(calls), ['ja']);
  });

  for (const language of ['sub', 'dub'])
    test(`${name} ${language.toUpperCase()} single-audio (muxed) playlist still resolves`, async () => {
      const { result, failures } = await resolve(definition, href, language, { audio: 'muxed' });
      assert.ok(!(result instanceof Error), String(result?.message));
      assert.equal(result.info.audio, undefined);
      assert.deepEqual(failures, []);
    });

  test(`${name} MegaPlay fallback: one file for both audios; DUB takes English, SUB the default, from fetch1.nexabloom.top`, async () => {
    for (const [language, expected] of [['dub', 'en'], ['sub', 'ja']]) {
      const { result, calls } = await resolve(definition, href, language, { audio: 'multi', kotoSources: false });
      assert.ok(!(result instanceof Error), `${language}: ${String(result?.message)}`);
      assert.equal(result.serverId, 'anikage-megaplay-2:primary');
      assert.equal(new URL(result.stream.url).origin, 'https://fetch1.nexabloom.top');
      assert.equal(result.info.audio.language, expected);
      assert.equal(calls.find(url => url.pathname === '/stream/getSourcesNew').searchParams.get('type'), language);
    }
  });

  test(`${name} MegaPlay fallback DUB without an English rendition is refused`, async () => {
    const { result } = await resolve(definition, href, 'dub', { audio: 'no-english', kotoSources: false });
    assert.ok(result instanceof Error);
  });

  test(`${name} MegaPlay fallback still refuses an undeclared media host`, async () => {
    const { result, calls } = await resolve(definition, href, 'dub', { audio: 'multi', kotoSources: false, fallbackHost: 'fetch2.nexabloom.top' });
    assert.ok(result instanceof Error);
    assert.equal(calls.some(url => url.hostname === 'fetch2.nexabloom.top'), false, 'no request to the undeclared host');
  });
}
