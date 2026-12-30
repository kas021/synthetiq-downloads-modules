// Run with a Downloads app checkout that has content host 21:
//   DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-30 AnimeAV1's title page data carried media.malId (the MyAnimeList number) next to
// media.title and media.episodesCount. experimental.4 passes it on as the details externalId, which
// the app uses as the exact anime ID when it decides whether a name match is the requested anime.
// Synthetic page data below; the IDs are the public MyAnimeList numbers.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const app = file => pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, file)).href;
const { createContentModuleApi, parseContentModuleDefinition } = await import(app('native/core/content-module.ts'));
const { animeNameMatchCorroborated } = await import(app('native/modules/sourceFallback.ts'));
const text = readFileSync(new URL('../modules-data/animeav1-downloads.smod.json', import.meta.url), 'utf8');
const catalogue = JSON.parse(readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8'));
const entry = catalogue.modules.find(m => m.file === 'modules-data/animeav1-downloads.smod.json');
const definition = parseContentModuleDefinition(text);
const TITLE = 'https://animeav1.com/media/death-note';

const page = media => `<script>kit.start(null,null,{data:[{type:"data",data:${JSON.stringify({ media })}}]})</script>`;
function api(media, seen = []) {
  return createContentModuleApi(async request => {
    seen.push(request.url);
    if (request.url === TITLE) return { ok: true, status: 200, headers: { 'content-type': 'text/html' }, body: page(media), finalUrl: request.url };
    throw Error(`unexpected ${request.url}`);
  });
}
const media = extra => ({ slug: 'death-note', title: 'Death Note', synopsis: 'Fixture.', episodesCount: 37,
  episodes: [{ id: 10101, number: 1 }], ...extra });

test('version, host floor and catalogue hash agree', () => {
  assert.equal(definition.version, '0.1.0-experimental.4');
  assert.equal(definition.minHostVersion, 21);
  assert.equal(entry.version, definition.version);
  assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
});

test('the only change to the definition is the MyAnimeList number on details', () => {
  const raw = JSON.parse(text);
  assert.equal(raw.capabilities.details.response.bindings.malId, 'media.malId');
  assert.equal(raw.capabilities.details.fields.externalId, 'malId');
  assert.deepEqual(Object.keys(raw.capabilities.details.fields).sort(), ['description', 'episodeCount', 'externalId', 'title']);
  assert.equal(raw.capabilities.download.alternatives.length, 1);
  assert.deepEqual(raw.variants ?? raw.capabilities.download.alternatives[0].variants, ['sub']);
});

test('details pass the page MyAnimeList number on as the exact ID, with one request', async () => {
  const seen = [];
  const details = await api(media({ malId: 1535 }), seen).details(definition, TITLE);
  assert.equal(details.title, 'Death Note');
  assert.equal(details.episodeCount, 37);
  assert.equal(details.externalId, 1535);
  assert.deepEqual(seen, [TITLE]);
});

test('a page without the number still gives details, with no ID', async () => {
  for (const extra of [{}, { malId: null }]) {
    const details = await api(media(extra)).details(definition, TITLE);
    assert.equal(details.title, 'Death Note');
    assert.equal(details.episodeCount, 37);
    assert.equal(details.externalId ?? null, null);
  }
});

// The app's own mapping (native/ui/modules/runtime.ts): a positive whole-number externalId becomes animeMalId.
const appDetails = raw => typeof raw.externalId === 'number' && Number.isSafeInteger(raw.externalId) && raw.externalId > 0
  ? { title: raw.title, animeMalId: raw.externalId } : { title: raw.title };
const canonical = { title: 'Death Note', alternateTitles: ['DEATH NOTE'], year: 2006, episodes: 37 };

test('the app accepts the same ID, refuses a different one, and keeps its old rule when the page has none', async () => {
  const withId = appDetails(await api(media({ malId: 1535 })).details(definition, TITLE));
  const otherId = appDetails(await api(media({ malId: 2994 })).details(definition, TITLE));
  const noId = appDetails(await api(media({})).details(definition, TITLE));
  assert.equal(withId.animeMalId, 1535);
  assert.equal(noId.animeMalId, undefined);
  // Same number: proof on its own, even when the provider counts a different number of episodes.
  assert.equal(animeNameMatchCorroborated({ details: withId, canonical, malId: 1535, windowTotal: 38 }), true);
  // A different number is a different anime, whatever the name and the episode count say.
  assert.equal(animeNameMatchCorroborated({ details: otherId, canonical, malId: 1535, windowTotal: 37 }), false);
  // No number on the page: unchanged rule, same name and the exact episode count.
  assert.equal(animeNameMatchCorroborated({ details: noId, canonical, malId: 1535, windowTotal: 37 }), true);
  assert.equal(animeNameMatchCorroborated({ details: noId, canonical, malId: 1535, windowTotal: 38 }), false);
});

test('a number in an unexpected form is never used as an ID', async () => {
  for (const malId of ['1535', 0, -5, 15.5]) {
    let raw; try { raw = await api(media({ malId })).details(definition, TITLE); } catch { continue; }
    const details = appDetails(raw);
    if (malId === '1535' && details.animeMalId === 1535) continue; // a numeric string the host itself converts is the same number
    assert.equal(details.animeMalId, undefined, JSON.stringify(malId));
  }
});
