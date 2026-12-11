# Source repair — 11 December 2026

Synthetiq Anime 1.3.17 and Synthetiq Flux 1.0.0-experimental.8 (Host 16,
data-only; not published).

- AniKage now lists MegaPlay embeds as `/videojs/stream/s-2/<id>/<audio>`
  instead of `/stream/s-2/<id>/<audio>`. The English DUB route and the MegaPlay
  fallback select the new path on the same exact origin `megaplay.buzz`; the
  server, ID and audio fields move one path segment right. The audio check is
  unchanged: a DUB request still requires a `dub` embed, and the retired
  `/stream/` path is refused rather than guessed.
- SUB routes, media origins and the episode-runtime check are unchanged.

Found by the Downloads module-health harness (`npm run module-health`) on
11 December 2026: both definitions failed DUB with "No pipeline URL matched the
declared origin and path prefixes" on two reviewed titles. With these files a
quick run resolved DUB on Mob Psycho 100 E1 with a playlist different from SUB
and fetched valid first/last segments. Fixture test:
`tools/test-anime-flux-dub-routes.mjs` (new path accepted, retired path refused).

Not verified: spoken language of the DUB audio (the provider's label is
trusted); for Death Note E1 the Koto SUB and DUB rows returned the same source,
which the harness reports as identical media rather than a pass. Workstation
evidence only, not phone acceptance.
