// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// Fixture shapes mirror responses observed on 2026-11-30 (synthetic IDs and media paths only):
// www.moviedb.wiki answers every path with a bot challenge, so metadata comes from a public TMDB-keyed
// Stremio addon; Vidrock returns 15 named server rows, several empty, labelled by audio language.
// Replaces test-movie-paging.mjs and test-moviedb-route-order.mjs (both exercised moviedb.wiki behaviour).
import assert from 'node:assert/strict';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const { CONTENT_HOST_VERSION, createContentModuleApi, parseContentModuleDefinition, contentMetadataTitleHref } =
  await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/core/content-module.ts')).href);
const text = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const META = 'https://tmdb.elfhosted.com';
const MODULES = {
  'moviedb-downloads': { version: '0.1.0-experimental.9', identity: ['moviedb-wiki-v1', 'moviedb_wiki_v1', 'SP-VID-083-MOVIEDB'], movie: 'fallback-vidrock-movie', episode: 'fallback-vidrock-episode' },
  'alpha-movies-downloads': { version: '0.1.0-experimental.8', identity: ['alpha-movies', 'alpha_movies_v1', 'SP-VID-079-ALPHA-MOVIES'], movie: 'vidrock-movie', episode: 'vidrock-episode' },
};
const MEDIA = ['https://img1.hscow.com', 'https://img.hscow.com', 'https://img1.fcxmb.com', 'https://img.fcxmb.com'];

function provider(stem, overrides = {}) {
  const raw = JSON.parse(text(`modules-data/${stem}.smod.json`));
  const keyHex = raw.capabilities.download.alternatives[0].steps[1].response.keyHex;
  const seal = url => {
    const nonce = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), nonce);
    return Buffer.concat([nonce, cipher.update(url, 'utf8'), cipher.final(), cipher.getAuthTag()]).toString('base64url');
  };
  const rows = list => {
    const value = {};
    for (const [name, language, url] of list) value[name] = { url: seal(url), language, flag: language === 'English' ? 'us' : 'ind', type: 'hls' };
    for (const name of ['Astra', 'Orion', 'Luna', 'Cyra', 'Seren', 'Aeris', 'Vela']) value[name] ??= { url: '', language: '', flag: '', type: '' };
    return value;
  };
  const calls = [];
  const http = async request => {
    const url = new URL(request.url); calls.push(url.origin + decodeURIComponent(url.pathname));
    let value;
    if (url.origin === 'https://www.moviedb.wiki') return { ok: false, status: 403, headers: { 'cf-mitigated': 'challenge' }, body: '' };
    if (url.origin === META) {
      const p = decodeURIComponent(url.pathname);
      if (p.startsWith('/catalog/movie/tmdb.search/search=')) value = { metas: [{ id: 'tmdb:4242', tmdb_id: 4242, type: 'movie', name: 'Fixture film', releaseInfo: '2010', poster: 'https://image.tmdb.org/t/p/w500/a.jpg' }] };
      else if (p.startsWith('/catalog/series/tmdb.search/search=')) value = { metas: [{ id: 'tmdb:77', tmdb_id: 77, type: 'series', name: 'Fixture series', releaseInfo: '2008-2013' }] };
      else if (p === '/meta/movie/tmdb:4242.json') value = overrides.movie ?? { meta: { id: 'tmdb:4242', type: 'movie', name: 'Fixture film', year: '2010', runtime: '2h28min' } };
      else if (p === '/meta/tv/tmdb:77.json') value = { meta: { id: 'tmdb:77', type: 'tv', name: 'Fixture series', runtime: '56min', videos: [
        { id: 'tt0000077:0:1', season: 0, number: 1, episode: 1, name: 'Special', runtime: '3min' },
        { id: 'tt0000077:1:1', season: 1, number: 1, episode: 1, name: 'Pilot', runtime: '58min' },
        { id: 'tt0000077:1:2', season: 1, number: 2, episode: 2, name: 'Second', runtime: '48min' },
      ] } };
      else return { ok: false, status: 404, headers: {}, body: '' };
    } else if (url.origin === 'https://vidrock.net') {
      value = url.pathname.startsWith('/api/movie/')
        ? rows(overrides.movieRows ?? [['Nova', 'English', 'https://png-wrapped.fixture.net/a.m3u8'], ['Lyra', 'Hindi', 'https://img1.fcxmb.com/myhls/x/index.m3u8'],
          ['Elara', 'English', 'https://img1.hscow.com/hls_mps/1/720/index.m3u8'], ['Vega', 'Tamil', 'https://img1.hscow.com/hls/2/720/index.m3u8'],
          ['Aether', 'English', 'https://img1.fcxmb.com/hls_mps/3/480/index.m3u8'], ['Solara', 'Telugu', 'https://img1.hscow.com/hls/4/480/index.m3u8'],
          ['Altair', 'Kannada', 'https://img1.fcxmb.com/hls/5/480/index.m3u8'], ['Atlas', 'English', 'https://cdn2.ngcloud.app/movie/x/index.m3u8']])
        : rows([['Lyra', 'English', 'https://img1.hscow.com/hls_mps/9/720/index.m3u8'], ['Elara', 'Hindi', 'https://img1.hscow.com/hls_mps/8/720/index.m3u8']]);
    } else throw Error(`unexpected request ${request.url}`);
    const body = JSON.stringify(value);
    return { ok: true, status: 200, headers: { 'content-type': 'application/json' }, body, bodyBytes: body.length, finalUrl: request.url };
  };
  return { calls, api: createContentModuleApi(http) };
}

async function accepted(api, definition, href) {
  const list = [];
  try {
    await api.download(definition, href, 'original', { includeFallbacks: true,
      acceptCandidate: candidate => { list.push([candidate.id, candidate.audioLanguage, candidate.expectedDurationSec, new URL(candidate.url).host,
        candidate.requiredAudioLanguages]); return false; } });
  } catch { /* exhausting the candidates ends the attempt */ }
  return list;
}

for (const [stem, expected] of Object.entries(MODULES)) {
  const definition = parseContentModuleDefinition(text(`modules-data/${stem}.smod.json`));

  test(`${stem}: identity, host 19 floor, origins and exact catalogue entry`, () => {
    assert.ok(CONTENT_HOST_VERSION >= 19, 'run against an app checkout with content host 19 or later');
    assert.deepEqual([definition.id, definition.moduleFamilyId, definition.moduleIdentity], expected.identity, 'saved references depend on these');
    assert.equal(definition.version, expected.version);
    assert.equal(definition.minHostVersion, 19);
    assert.equal(definition.metadataProvider, 'tmdb');
    assert.deepEqual(definition.languages, [{ id: 'original', label: 'Original audio' }]);
    for (const origin of [META, ...MEDIA]) assert.ok(definition.origins.includes(origin), origin);
    assert.ok(!definition.origins.some(origin => /vidlove|sublime|vdrk|ravenflix|\*/.test(origin)), 'dead VidLove hosts removed; exact hosts only');
    assert.deepEqual(definition.capabilities.download.alternatives.map(route => route.id), [expected.movie, expected.episode]);
    // No request goes to the challenged site; it remains only as the stable reference identifier.
    assert.ok(!JSON.stringify(definition.capabilities).includes('"origin":"https://www.moviedb.wiki","pathTemplate"'));
    assert.ok(!/"path":"\/home|\/home\/season/.test(JSON.stringify(definition.capabilities)));
    const entry = JSON.parse(text('catalogue.json')).modules.find(module => module.file === `modules-data/${stem}.smod.json`);
    assert.equal(entry.sha256, createHash('sha256').update(readFileSync(new URL(`../modules-data/${stem}.smod.json`, import.meta.url))).digest('hex'));
    assert.deepEqual([entry.version, entry.minHostVersion, entry.minAppVersion], [expected.version, 19, '1.0.170']);
    const lowered = JSON.parse(text(`modules-data/${stem}.smod.json`)); lowered.minHostVersion = 18;
    assert.throws(() => parseContentModuleDefinition(JSON.stringify(lowered)), /requires minHostVersion 19 or later/);
    // Rows labelled English can mux several dubs (Hindi first); the saved audio track itself must be English.
    for (const route of definition.capabilities.download.alternatives) {
      assert.deepEqual(route.candidate.filterLanguageValues, { original: ['english'] });
      assert.deepEqual(route.candidate.requiredAudioLanguages, { original: ['eng', 'en'] }, route.id);
    }
  });

  test(`${stem}: combined search, TMDB-keyed details and season-filtered episodes`, async () => {
    const { api, calls } = provider(stem);
    const page = await api.searchPage(definition, 'fixture', 1);
    assert.deepEqual(page.items.map(item => [item.title, item.year, item.kind, item.href]), [
      ['Fixture film', 2010, 'movie', contentMetadataTitleHref(definition, 4242, 'movie')],
      ['Fixture series', 2008, 'tv', contentMetadataTitleHref(definition, 77, 'tv')],
    ]);
    assert.equal(page.hasMore, false);
    const details = await api.details(definition, contentMetadataTitleHref(definition, 77, 'tv'));
    assert.deepEqual([details.contentId, details.type, details.seasonNumbers], [77, 'tv', [1]]);
    const episodes = await api.episodesPage(definition, contentMetadataTitleHref(definition, 77, 'tv'), 1);
    assert.deepEqual(episodes.episodes.map(row => [row.season, row.number, row.id]), [[1, 1, 'tt0000077:1:1'], [1, 2, 'tt0000077:1:2']]);
    assert.ok(calls.every(call => !call.startsWith('https://www.moviedb.wiki')));
    assert.deepEqual(definition.capabilities.home.sections.map(section => section.feedId), ['popular-movies', 'popular-tv']);
    assert.ok(Object.values(definition.capabilities.feeds).every(feed => feed.request.origin === META && feed.response.format === 'stremioMeta'));
  });

  test(`${stem}: films accept English rows only, with the metadata runtime`, async () => {
    const { api } = provider(stem);
    const href = definition.references.movie.canonical.template.replace('{{sourceId}}', 'movie').replace('{{contentId}}', '4242');
    const list = await accepted(api, definition, href);
    assert.deepEqual(list.map(row => row[1]), list.map(() => 'English'), 'Hindi/Tamil/Telugu/Kannada rows are never original audio');
    assert.deepEqual(list.map(row => row[0].split(':')[1]).filter(name => ['Elara', 'Aether'].includes(name)), ['Elara', 'Aether']);
    assert.ok(list.every(row => row[2] === 148 * 60));
    assert.ok(list.every(row => JSON.stringify(row[4]) === '["eng","en"]'), 'every accepted film row carries the English audio requirement');
    const wrong = provider(stem, { movie: { meta: { id: 'tmdb:4243', type: 'movie', name: 'Other', runtime: '2h' } } });
    assert.deepEqual(await accepted(wrong.api, definition, href), []);
  });

  test(`${stem}: episodes use the exact source row and its own runtime`, async () => {
    const { api } = provider(stem);
    const href = `https://www.moviedb.wiki/downloads/tv/77/season/1/episode/${encodeURIComponent('tt0000077:1:2')}/2`;
    assert.deepEqual(await accepted(api, definition, href), [[`${expected.episode}:Lyra`, 'English', 48 * 60, 'img1.hscow.com', ['eng', 'en']]]);
    assert.deepEqual(await accepted(api, definition, 'https://www.moviedb.wiki/downloads/tv/77/season/1/episode/367686/1'), [],
      'a pre-repair provider episode id is not matched by number alone');
  });
}
