// Run with a Downloads app checkout that has content host 21:
//   DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-09 MP4Upload's embed page rendered <video-player id="m4p"> ... <video src="https://aN.mp4upload.com:183/d/<token>/video.mp4">
// (N = 1..4 observed) instead of calling player.src(...). Synthetic IDs and tokens below.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const { CONTENT_HOST_VERSION, createContentModuleApi, parseContentModuleDefinition } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/core/content-module.ts')).href);
const { assertDeclaredMediaUrl, splitDeclaredMediaOrigins } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/modules/originPolicy.ts')).href);
const file = new URL('../modules-data/animeav1-downloads.smod.json', import.meta.url);
const text = readFileSync(file, 'utf8');
const catalogue = JSON.parse(readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8'));
const entry = catalogue.modules.find(m => m.file === 'modules-data/animeav1-downloads.smod.json');
const HOSTS = [1, 2, 3, 4].map(n => `https://a${n}.mp4upload.com:183`);
const EMBED = 'https://www.mp4upload.com/embed-fixture10101.html';
const EPISODE = 'https://animeav1.com/media/death-note/1?sourceEp=10101';

test('definition, version, host floor and catalogue hash agree', () => {
  assert(CONTENT_HOST_VERSION >= 21, 'this test needs an app with content host 21');
  const definition = parseContentModuleDefinition(text);
  assert.equal(definition.version, '0.1.0-experimental.3');
  assert.equal(definition.minHostVersion, 21);
  assert.equal(entry.version, definition.version);
  assert.equal(entry.minHostVersion, 21);
  assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
  for (const host of HOSTS) assert(definition.origins.includes(host));
  assert(!definition.origins.some(o => o.includes('*')));
});

test('a host 19 app refuses the definition', () => {
  const raw = JSON.parse(text); raw.minHostVersion = 19;
  assert.throws(() => parseContentModuleDefinition(JSON.stringify(raw)), /requires minHostVersion 20/);
});

test('host 21 media policy admits exactly the four declared :183 origins and nothing near them', () => {
  const definition = parseContentModuleDefinition(text);
  const { exactOrigins, allowedOriginSuffixes } = splitDeclaredMediaOrigins(definition.origins);
  for (const host of HOSTS)
    assert.doesNotThrow(() => assertDeclaredMediaUrl(`${host}/d/fixture-token/video.mp4`, [...exactOrigins], allowedOriginSuffixes));
  for (const url of ['https://a5.mp4upload.com:183/d/t/video.mp4', 'https://a1.mp4upload.com:184/d/t/video.mp4',
    'https://www.mp4upload.com:183/d/t/video.mp4', 'http://a1.mp4upload.com:183/d/t/video.mp4'])
    assert.throws(() => assertDeclaredMediaUrl(url, [...exactOrigins], allowedOriginSuffixes), /undeclared media origin/, url);
});

const svelte = () => {
  const data = { media: { slug: 'death-note', title: 'Death Note', episodesCount: 1, episodes: [{ id: 10101, number: 1 }] },
    episode: { id: 10101, number: 1 }, embeds: { SUB: [{ server: 'MP4Upload', url: EMBED }] } };
  return `<script>kit.start(null,null,{data:[{type:"data",data:${JSON.stringify(data)}}]})</script>`;
};
const embed = src => `<div id="m4w"><video-player id="m4p"><media-container class="m4v" data-code="fixture10101">` +
  `<video src="${src}" poster="https://a4.mp4upload.com/i/1/fixture.jpg" preload="metadata" playsinline></video></media-container></video-player></div>`;
function api(src) {
  return createContentModuleApi(async request => {
    const url = new URL(request.url);
    const html = body => ({ ok: true, status: 200, headers: { 'content-type': 'text/html' }, body, finalUrl: request.url });
    if (url.href === 'https://animeav1.com/media/death-note/1') return html(svelte());
    if (url.href === EMBED) return html(embed(src));
    throw Error(`unexpected ${url.origin}${url.pathname}`);
  });
}

test('the video src on any declared host gives one exact file candidate; anything else is refused', async () => {
  const definition = parseContentModuleDefinition(text);
  for (const host of HOSTS) {
    const result = await api(`${host}/d/fixture-token/video.mp4`).download(definition, EPISODE, 'sub');
    assert.equal(result.candidates.length, 1);
    assert.equal(result.candidates[0].url, `${host}/d/fixture-token/video.mp4`);
    assert.equal(result.candidates[0].kind, 'file');
  }
  for (const src of ['https://a5.mp4upload.com:183/d/fixture-token/video.mp4', 'https://a1.mp4upload.com/d/fixture-token/video.mp4',
    'https://a1.mp4upload.com:183/x/fixture-token/video.mp4', 'https://a1.mp4upload.com:183/d/fixture-token/other.mp4'])
    await assert.rejects(api(src).download(definition, EPISODE, 'sub'));
});
