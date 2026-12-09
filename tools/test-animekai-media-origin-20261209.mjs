// Run with the Downloads app's tsx: DOWNLOADS_APP_ROOT=/path/to/app npx tsx --test /path/to/this-file.mjs
// On 2026-12-09 MegaPlay's getSources/getSourcesNew `enc` value was URL-safe Base64 (no padding) of an AES-CBC
// payload `{ "file": "https://fetch1.nexabloom.top/..." }`, still under the declared client-side key/IV. The stream
// host fetch1.nexabloom.top was not declared, so every candidate was refused. Synthetic IDs and paths below.
import assert from 'node:assert/strict';
import { createCipheriv, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

if (!process.env.DOWNLOADS_APP_ROOT) throw Error('Set DOWNLOADS_APP_ROOT to the Downloads app checkout');
const { createContentModuleApi, parseContentModuleDefinition } = await import(pathToFileURL(path.join(process.env.DOWNLOADS_APP_ROOT, 'native/core/content-module.ts')).href);
const file = new URL('../modules-data/animekai-downloads.smod.json', import.meta.url);
const text = readFileSync(file, 'utf8');
const definition = parseContentModuleDefinition(text);
const catalogue = JSON.parse(readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8'));
const entry = catalogue.modules.find(m => m.file === 'modules-data/animekai-downloads.smod.json');
const href = 'https://animekai.be/watch/exact-title/ep-1?ep=1';

test('definition, version and catalogue hash agree', () => {
  assert.equal(definition.version, '0.1.0-experimental.4');
  assert.equal(entry.version, definition.version);
  assert.equal(entry.sha256, createHash('sha256').update(text).digest('hex'));
  assert.equal(definition.minHostVersion, 16);
  assert.equal(entry.minHostVersion, 16);
});

test('the new stream host is declared exactly, without a wildcard', () => {
  assert(definition.origins.includes('https://fetch1.nexabloom.top'));
  assert(definition.origins.includes('https://fetch.nexabloom.top'), 'the previous host stays declared');
  assert(!definition.origins.some(o => o.includes('*') && o.includes('nexabloom')));
});

function fixture(host) {
  return createContentModuleApi(async request => {
    const url = new URL(request.url);
    const json = data => ({ ok: true, status: 200, headers: {}, body: JSON.stringify(data), finalUrl: request.url });
    if (url.hostname === 'animekai.be') return json({ sources: { sub: [{ source_url: 'https://megaplay.buzz/stream/mal/1/1/sub' }], dub: [] } });
    if (url.pathname.startsWith('/stream/mal/')) return { ok: true, status: 200, headers: {}, body: '<div class="fix-area" data-id="741"></div>', finalUrl: request.url };
    assert(['/stream/getSourcesNew', '/stream/getSources'].includes(url.pathname));
    assert.equal(url.searchParams.get('id'), '741');
    const spec = definition.capabilities.download.alternatives[0].steps.at(-1).response;
    const cipher = createCipheriv('aes-256-cbc', Buffer.from(spec.keyHex, 'hex'), Buffer.from(spec.ivHex, 'hex'));
    const enc = Buffer.concat([cipher.update(JSON.stringify({ file: `https://${host}/anime/fixture/master.m3u8` })), cipher.final()]).toString('base64url');
    assert(!enc.includes('='), 'observed shape: unpadded URL-safe Base64');
    return json({ enc, tracks: [{ file: 'https://ow13u.mysubsplay.com/fixture/eng.vtt', label: 'English', kind: 'captions', default: true }], server: 1 });
  }, { timeoutMs: 5000 });
}

test('an encrypted {file} row on fetch1.nexabloom.top is accepted with its caption; an undeclared host is not', async () => {
  const ok = await fixture('fetch1.nexabloom.top').download(definition, href, 'sub');
  assert.equal(ok.candidates[0].url, 'https://fetch1.nexabloom.top/anime/fixture/master.m3u8');
  assert.equal(ok.candidates[0].kind, 'hls');
  assert.equal(ok.subtitles[0].language, 'English');
  await assert.rejects(fixture('undeclared.example.net').download(definition, href, 'sub'));
});
