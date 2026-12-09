# Source reliability sweep — 8 December 2026

One Mac on a UK home network, the system resolver (no public-resolver runs were needed), the app's own download harness (`native/tools/complete-download-qa.ts`, host 19). Workstation evidence only; nothing was run on a phone. Contains no signed links or credentials.

| Module | Result |
|---|---|
| Synthetiq Anime 1.3.16 | Search, home and episode list work. Complete download verified (Mob Psycho 100 E1 SUB, 375,672,857 bytes, 1452.03 s, SHA-256, decode passed). |
| Synthetiq Flux 1.0.0-experimental.7 | Same as Anime (shared upstream): identical package. |
| JustAnime 0.1.0-experimental.3 | Search and episodes work, downloads refused: the MegaPlay stream rows moved to `fetch1.nexabloom.top`, which was not declared. **experimental.4 declares that exact host**; the same episode then downloaded and verified (same package as Anime). |
| AniPM 0.1.0-experimental.5 | Search and episodes answered once; later requests (including the harness) got a Cloudflare challenge (HTTP 403, `server: cloudflare`). No download. Not circumvented. |
| AnimeKai 0.1.0-experimental.3 | Search and episodes work. Both MegaPlay routes fail: `getSourcesNew` and `getSources` return `enc` as a 123-byte value that the declared AES-CBC key/IV no longer decrypts (not block-aligned). Needs a new cipher definition or host feature; not a data-only edit. |
| KickAssAnime 0.1.0-experimental.5 | Search, episodes and route resolve work; 582 media requests all HTTP 200, then the app packager fails (separate audio rendition, as recorded on 15 November). App fix needed. |
| AnimeAV1 0.1.0-experimental.1 | Search and episodes work. The MP4Upload embed page no longer calls `player.src(...)`; it renders `<video-player><video src=...>` and serves from `a4.mp4upload.com:183` (declared: `a1`). Needs a host decoder that reads a video `src` attribute together with URL extraction. |
| MovieDB 0.1.0-experimental.9, Alpha Movies 0.1.0-experimental.8 | Search, home and episode lists work (TMDB-keyed metadata). Downloads fail: Vidrock now returns only Nova (PNG-wrapped, rejected), Atlas (`cdn2.ngcloud.app`, HTTP 502) and Astra (PNG segments); the Lyra/Elara/Vega/Aether rows on the declared hosts are all empty. Provider-side; no definition change can help. |
| Synthetiq Movies 1.0.1-experimental.4 | HTTP 451 (legal block) on search. Not circumvented. |
