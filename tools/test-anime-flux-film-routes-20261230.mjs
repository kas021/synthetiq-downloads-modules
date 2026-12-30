// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-30 AniKage listed the film "Your Name." as format MOVIE, duration 107 (minutes), with one episode
// row whose runtime is null. The ordinary routes read the episode runtime and refuse a row without one (14 November
// rule), so every film failed. Film routes serve MOVIE titles only and compare the media length with the title's
// stated duration (same host tolerance, max(90 s, 10%)). Synthetic IDs and hosts only.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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
  ['Anime', 'synthetiq-anime', 'anicrowd:101:1', 'anikage'],
  ['Flux', 'synthetiq-flux', 'flux:101:1', 'anikage-koto-dub'],
].map(([name, stem, href, dubRoute]) => ({ name, stem, href, dubRoute, text: read(stem), definition: parseContentModuleDefinition(read(stem)) }));

// mode.format: browse row format ('MOVIE' default); mode.duration: title duration in minutes (107 default, null = absent)
// mode.runtime: episode row runtime in minutes (null default = film row); mode.mediaMinutes: playlist length (107 default)
// mode.embedAudio: audio named by the embed path (default: the requested audio)
function fixture(mode = {}) {
  const calls = [];
  const minutes = mode.mediaMinutes ?? 107;
  const media = '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:60\n' +
    Array.from({ length: minutes }, (_, i) => `#EXTINF:60.0,\nseg${i}.ts\n`).join('') + '#EXT-X-ENDLIST\n';
  const json = (url, data) => ({ ok: true, status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), finalUrl: url });
  const http = async request => {
    const url = new URL(request.url); calls.push(url);
    if (url.origin === 'https://graphql.anilist.co')
      return json(request.url, { data: { Media: { id: 101, idMal: 1001, title: { romaji: 'Exact film', native: 'Exact film' } } } });
    if (url.pathname === '/api/media/anime/browse')
      return json(request.url, { data: [
        { anilistId: 999, slug: 'other', format: 'MOVIE', duration: 24 },
        { anilistId: 101, slug: 'exact-film', ...(mode.format === null ? {} : { format: mode.format ?? 'MOVIE' }), ...(mode.duration === null ? {} : { duration: mode.duration ?? 107 }) }] });
    if (url.pathname === '/api/media/anime/exact-film/episodes')
      return json(request.url, [{ number: 1, runtime: mode.runtime ?? null }]);
    if (url.pathname === '/api/media/anime/exact-film/episodes/1/sources') {
      const lang = url.searchParams.get('lang');
      return json(request.url, {
        sources: [{ url: `TOKEN-${lang}`, quality: 'Vidstream-2', isM3U8: true }],
        subtitles: mode.captions === false ? [{ file: 'THUMBS', kind: 'thumbnails' }] : [{ file: `CAP-${lang}`, label: 'English', kind: 'captions', default: true }],
        embedOptions: [{ key: 'koto', url: `https://megaplay.buzz/videojs/stream/s-2/77/${mode.embedAudio ?? lang}` }],
      });
    }
    if (url.origin === 'https://og.bakayaro.live' && url.pathname.startsWith('/TOKEN-'))
      return { ok: true, status: 200, headers: { 'content-type': 'application/vnd.apple.mpegurl' }, body: media, finalUrl: request.url };
    if (url.origin === 'https://og.bakayaro.live' && url.pathname.startsWith('/CAP-'))
      return { ok: true, status: 200, headers: { 'content-type': 'text/vtt' }, body: 'WEBVTT\n\n00:00.000 --> 00:01.000\nx\n', finalUrl: request.url };
    if (url.origin === 'https://og.bakayaro.live')
      return { ok: true, status: 200, headers: { 'content-type': 'video/mp2t' }, body: '', finalUrl: request.url };
    return json(request.url, {});
  };
  return { api: createContentModuleApi(http), http, calls };
}
const mapSubtitles = tracks => tracks.map(track => ({ id: track.id, label: track.label ?? '', url: track.url ?? '', languageTag: track.language ?? 'en', format: 'auto', forced: false, sdh: false }));
async function resolve(definition, href, language, mode) {
  const f = fixture(mode);
  const failures = [];
  const result = await resolveDataModuleStream({ api: f.api, definition, href, language, http: f.http, mapSubtitles,
    onTrace: event => { if (event.outcome === 'failed' && event.alternativeId) failures.push(event); } })
    .then(resolved => resolved, error => error);
  return { result, failures, calls: f.calls, mediaRequested: f.calls.some(url => url.pathname.startsWith('/TOKEN-')) };
}

for (const { name, stem, href, dubRoute, text, definition } of modules) {
  const routes = definition.capabilities.download.alternatives;
  const route = id => routes.find(r => r.id === id);

  test(`${name}: version and catalogue hash agree; host unchanged`, () => {
    const entry = catalogue.modules.find(m => m.file === `modules-data/${stem}.smod.json`);
    assert.equal(entry.version, definition.version);
    assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
    assert.equal(definition.minHostVersion, 16);
    assert.equal(entry.minHostVersion, 16);
  });

  test(`${name}: film routes are the ordinary routes plus a MOVIE identity rule and the title's stated duration`, () => {
    for (const [filmId, baseId, variant] of [['anikage-film', 'anikage-megaplay', 'sub'], ['anikage-film-dub', dubRoute, 'dub']]) {
      const film = structuredClone(route(filmId)), base = structuredClone(route(baseId));
      assert.deepEqual(film.variants, [variant]);
      assert.equal(film.runWhenNoCandidates, true, 'runs only when the ordinary routes returned nothing');
      assert.deepEqual(film.expectedDuration, { step: 1, path: 'selectedAnikage.duration', unit: 'minutes' });
      assert.deepEqual(film.steps[1].responseMatches, [
        { path: 'selectedAnikage.anilistId', parameter: 'contentId' },
        { path: 'selectedAnikage.format', value: 'MOVIE' }]);
      // Everything else (requests, exact episode row, DUB embed proof, candidates, audio, captions, headers) is identical.
      film.steps[1].responseMatches.pop();
      for (const r of [film, base]) { delete r.id; delete r.label; delete r.expectedDuration; delete r.runWhenNoCandidates; }
      assert.deepEqual(film, base);
    }
    assert.deepEqual(route('anikage-film-dub').candidateSources[0].candidate.audioLanguage, { value: 'en' });
  });

  for (const [language, filmId] of [['sub', 'anikage-film'], ['dub', 'anikage-film-dub']]) {
    const label = `${name} ${language.toUpperCase()}`;
    test(`${label} film (MOVIE, no episode runtime, title 107 min, media 107 min) resolves through the film route`, async () => {
      const { result } = await resolve(definition, href, language, {});
      assert.ok(!(result instanceof Error), String(result?.message));
      assert.ok(result.serverId.startsWith(`${filmId}:`), result.serverId);
      assert.equal(result.stream.url, `https://og.bakayaro.live/TOKEN-${language}`);
      assert.equal(result.info.expectedDurationSec, 107 * 60);
    });

    test(`${label} film serving 24-minute media is rejected for its length`, async () => {
      const { result, failures } = await resolve(definition, href, language, { mediaMinutes: 24 });
      assert.ok(result instanceof Error);
      assert.ok(failures.some(failure => failure.alternativeId === filmId && failure.reason === 'duration'), JSON.stringify(failures));
    });

    test(`${label} MOVIE title without a stated duration is refused before any media request`, async () => {
      const { result, failures, mediaRequested } = await resolve(definition, href, language, { duration: null });
      assert.ok(result instanceof Error);
      assert.equal(failures.find(failure => failure.alternativeId === filmId)?.reason, 'invalid', JSON.stringify(failures));
      assert.equal(mediaRequested, false);
    });

    for (const format of ['TV', 'OVA', 'SPECIAL', null])
      test(`${label} ${format ?? 'unlabelled'} title without an episode runtime is still refused (no media request)`, async () => {
        const { result, mediaRequested } = await resolve(definition, href, language, { format });
        assert.ok(result instanceof Error);
        assert.equal(mediaRequested, false);
      });

    test(`${label} MOVIE whose episode row states a runtime uses the ordinary route and its runtime`, async () => {
      const { result, failures } = await resolve(definition, href, language, { runtime: 107 });
      assert.ok(!(result instanceof Error), String(result?.message));
      assert.ok(!result.serverId.startsWith('anikage-film'), result.serverId);
      assert.deepEqual(failures, []);
    });
  }

  test(`${name} film DUB is never served from a SUB-labelled embed`, async () => {
    const { result, mediaRequested, calls } = await resolve(definition, href, 'dub', { embedAudio: 'sub' });
    assert.ok(result instanceof Error);
    assert.equal(mediaRequested, false);
    assert.equal(calls.some(url => url.searchParams.get('lang') === 'sub'), false);
  });

  test(`${name} film routes add no provider request (cached steps are reused)`, async () => {
    const { calls } = await resolve(definition, href, 'sub', {});
    for (const pathname of ['/api/media/anime/browse', '/api/media/anime/exact-film/episodes', '/api/media/anime/exact-film/episodes/1/sources'])
      assert.equal(calls.filter(url => url.pathname === pathname).length, 1, pathname);
  });
}
