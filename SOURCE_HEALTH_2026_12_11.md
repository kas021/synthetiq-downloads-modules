# Source health — 11 December 2026 (afternoon)

One Mac on a UK home network, the app's module-health harness
(`npm run module-health -- --full`, content host 20, app 1.0.174), run under
`caffeinate`. Workstation evidence only: it proves the definitions and the
app's shared TypeScript through the Mac/Node adapter, not the phone
downloaders, background transfer or on-device playback. No signed links,
tokens or personal data are recorded here.

Published catalogue run: `qa-module-health/2026-12-11/full-144403`
(catalogue sha256 `b72bb0c138bc`, = `main` 4562c92).

| Module | Version | Result | Notes |
| --- | --- | --- | --- |
| Synthetiq Anime | 1.3.17 | pass (SUB downloaded, played; DUB resolves) | MegaPlay (shared supplier) |
| Synthetiq Flux | 1.0.0-experimental.8 | pass | same upstreams as Anime |
| JustAnime | 0.1.0-experimental.4 | pass | MegaPlay; experimental.5 below adds a second supplier |
| AnimeKai | 0.1.0-experimental.4 | pass | MegaPlay only (the provider lists two "servers", both MegaPlay) |
| KickAssAnime | 0.1.0-experimental.5 | pass | independent supplier (krussdomi); Mob Psycho 100 has no English episode on the provider, DUB proven on Death Note |
| MovieDB | 0.1.0-experimental.9 | pass on public DNS 1.1.1.1 | Vidrock media hosts fail on the system resolver |
| Alpha Movies | 0.1.0-experimental.8 | pass on public DNS 1.1.1.1 | same requests as MovieDB |
| AniPM | 0.1.0-experimental.5 | blocked: Cloudflare challenge (HTTP 403) | not bypassed; the MegaPlay backup embed is now reported "unavailable" by the provider |
| Synthetiq Movies | 1.0.1-experimental.4 | blocked: HTTP 451 in the UK | not bypassed |
| AnimeAV1 | 0.1.0-experimental.1 | fail (definition-broken, fixed in unpublished experimental.2) | experimental.2 resolves on host 20 but its media is only on port 183, refused by the app's media-origin policy (owner decision) |

## KickAssAnime "360p only" is the harness, not the source

The provider's master playlist offers 640x360, 960x540, 1280x720 and
1920x1080 with separate Japanese, English and Spanish audio renditions. The
harness asks for preferred height 360 in full mode (smallest sensible
download) and 720 in quick mode, where the same route reports 1280x720. The
app's own download quality setting is unaffected. No definition change.
The harness summary now lists every offered rendition next to the chosen one.

## JustAnime 0.1.0-experimental.5: second supplier (not published)

JustAnime's own server list (`/api/watch/<id>/episode/<n>/servers`) offers
`onyx` besides MegaPlay. Onyx answers with a playlist on the provider's own
`core.justanime.to` proxy; the segments are MPEG-TS (named `.jpg`, typed
`image/jpeg`, checked as aligned TS by the app) on `s-<n>.megavid.se`, which
answer only with the Referer the provider states in the same response
(`https://animex.one/`). Its picture carries an AnimePahe mark: a different
supplier from MegaPlay.

- Route `justanime-onyx` (SUB and DUB) is added after MegaPlay, which stays
  first. Origins added: `https://animex.one` (Referer only), `https://*.megavid.se`.
- Onyx SUB has burned-in English subtitles (checked on two frames of Mob
  Psycho 100 E1) and no caption file, so the app treats it as a last-resort
  captionless route; MegaPlay's captioned SUB is always preferred.
- Onyx DUB returns a playlist different from SUB (no twin). The spoken
  language is the provider's label, as for every other DUB route.
- Other servers seen: `gigi` (SUB only, direct MP4 on a third-party site),
  `calm` (HTTP 502), `revo` (only AI "dubtitle" captions). Not added.

Evidence:
- Onyx alone (MegaPlay removed in a scratch copy): quick pass SUB+DUB
  (`candidates/2026-12-11/quick-144806`); full pass SUB: 211 segments,
  235,357,746 bytes, 1452.12 s, 1920x1080, SHA-256, full decode and seeks
  passed (`candidates/2026-12-11/full-144846`).
- The experimental.5 file as committed (both routes): full pass, MegaPlay chosen first, 375,672,857 bytes, 1452.03 s, 1920x1080 (`candidates/2026-12-11/full-150532`).
- Fixture: `tools/test-justanime-onyx-route-20261211.mjs` (11 JustAnime tests pass).

## Download characteristics (Mac, same network)

| Source | Format | Renditions | Segments (24 min episode) | Observed |
| --- | --- | --- | --- | --- |
| MegaPlay (Anime, Flux, JustAnime, AnimeKai) | HLS TS, muxed, unencrypted | 1080p only | 365 x ~4 s, ~1.07 MB each | 389 MB in 104-212 s (1.8-3.7 MB/s) |
| JustAnime Onyx | HLS TS, muxed | 1080p only (lower bitrate) | 211 x ~6.9 s, ~1.1 MB | 245 MB in 113 s (2.2 MB/s) |
| KickAssAnime (krussdomi) | HLS TS, separate audio | 360p-1080p | 291 video + 291 audio at 360p | 92.6 MB in 60-73 s (1.3-1.5 MB/s) |
| Vidrock (MovieDB, Alpha Movies) | HLS TS, muxed | one 720p row | 906 x ~3.3 s (48 min) | 312 MB in 128-188 s (1.7-2.4 MB/s) |

No per-host throttling was observed in this run (no 429, no retries). The
morning run's 30-minute stalls coincided with the Mac sleeping. No faster
legitimate source was found that a definition change could select: MegaPlay
and Vidrock expose a single rendition; KickAssAnime's speed is dominated by
small segments and the separate audio playlist (one request per 5 s of audio).
