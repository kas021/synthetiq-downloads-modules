# Source health and repair — 22 December 2026

One Mac on a UK home network, the app's module-health harness in **quick**
mode only (resolve and first/last media bytes; no complete download), content
host 21, app 1.0.174, system resolver. Workstation evidence only: it proves the
definitions and the app's shared TypeScript through the Mac/Node adapter, not
the phone downloaders, background transfer or on-device playback. No full run
was made (low disk on the report volume). No signed links, tokens or personal
data are recorded here.

The published catalogue (`main` 860118b, sha256 `1f1809a234dd`) was identical
to this branch before the repair. It lists seven anime modules.

## Quick run on the published catalogue

`npm run module-health -- --quick --since-last --out /tmp/module-health-20261222 --json …`
(run `quick-20261222T190353-f71af72e`, 75 s).

| Module | Version | Result | Notes |
| --- | --- | --- | --- |
| Synthetiq Anime | 1.3.17 | pass | SUB and DUB resolve, media bytes checked (MegaPlay / AniKage) |
| Synthetiq Flux | 1.0.0-experimental.8 | pass | SUB and DUB; same upstreams as Anime |
| JustAnime | 0.1.0-experimental.5 | pass | first attempt: search timed out; harness retry after 20 s passed SUB and DUB |
| AnimeKai | 0.1.0-experimental.4 | pass | SUB and DUB (MegaPlay) |
| AnimeAV1 | 0.1.0-experimental.3 | pass | SUB, MP4 first bytes on MP4Upload :183 (host 21) |
| KickAssAnime | 0.1.0-experimental.5 | **fail** | search: every request to kaa.lt answers HTTP 301 (harness class `unknown`) |
| AniPM | 0.1.0-experimental.5 | **blocked** | search: Cloudflare challenge (HTTP 403) on ani.pm's own API, as on 11 December; not bypassed |

## KickAssAnime 0.1.0-experimental.6: provider moved to kaa.al

`kaa.lt` now answers every path, including `POST /api/fsearch`, with HTTP 301
to the same path on `kaa.al`. The app does not follow redirects for content
requests, so search failed. `kaa.al` serves the same API: one search request
returned the same `result`/`maxPage` shape with the same slugs
(`mob-psycho-100-ef91`).

Change: every `kaa.lt` request origin, template, Referer and the declared
origin now use `kaa.al` (20 lines, nothing else). Video, subtitle and audio
hosts (krussdomi), identity, episode, audio and caption checks are unchanged.
Slugs are unchanged, so saved title and episode references keep working.
Host 16 unchanged.

Evidence:
- Quick pass of the candidate catalogue (run `quick-190547`): Mob Psycho 100
  E1 SUB resolves to 1280x720 (offered 1920x1080/1280x720/640x360), media bytes
  checked; Mob Psycho 100 has no English DUB on the provider (as on 11
  December), so DUB was proven on Death Note E1 (offered 360p–1080p), media
  bytes checked.
- Fixture: `tools/test-kickassanime-domain-20261222.mjs` (3 tests pass).
- Not checked: a complete download (no full run today).

## AniPM (no definition change)

Still a Cloudflare challenge at the first request. Not bypassed; whether
AniPM works from a phone's network stack needs an on-device check. It stays
listed as experimental, as it was on 11 December.

## Validation

- App parsers (throwaway script outside both repos): the app's
  `parseModuleCatalogue` (content host 21) admits all 7 entries; for each,
  `parseContentModuleDefinition` and `createInstalledDataModule` accept the
  file and its SHA-256, version and `minHostVersion` match the catalogue
  (7 ok, 0 fail). All 10 files in `modules-data/` parse.
- This repository's fixture tests with the app's tsx: 10 files, 87 tests,
  83 pass, 4 todo, 0 fail.
- App tests `origin-policy`, `module-health`, `kickassanime-module`,
  `catalogue-sync`, `module-updates-model`, `data-module-url-install`: 64 pass,
  0 fail (these use the app's own fixtures, not these files).

## Not proven

No complete download, packaging or playback today. Nothing tested on a phone.
Results depend on this UK network: AniPM's block and any regional block
are "could not be checked from here", not "unavailable".
