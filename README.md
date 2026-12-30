# Synthetiq Downloads Modules

Data-only source definitions for Synthetiq Downloads. Sources are explicitly installed by the user; a fresh app does not include this repository.

## Install or update

In Downloads, open **Settings → Modules & Sources → Add module**, paste this link and choose **Install**:

```text
https://github.com/kas021/synthetiq-downloads-modules
```

Direct catalogue URL:

```text
https://raw.githubusercontent.com/kas021/synthetiq-downloads-modules/main/catalogue.json
```

Compatible entries install automatically. For existing installations, use the module's update/check action. Do not delete downloads or reinstall the app to update a definition.

## 14 November 2026 repairs

Anime/Flux remove dead routes and compare media duration with the episode's stated runtime. Earlier repairs cover DUB routing, subtitle mapping, title identity and movie media origins. See [13 November details](SOURCE_REPAIR_2026_11_13.md) and [14 November details](SOURCE_REPAIR_2026_11_14.md).

Update the app first: **1.0.159 (160)** includes host17 and the current subtitle-less SUB handling. Module definitions alone cannot supply missing host features. Host floors remain per-entry; AniPM requires host17/app1.0.158 or newer.

## 30 December 2026 DUB audio, films and AnimeAV1 identity (not yet published)

- English DUB could save Japanese audio: MegaPlay now serves some titles as one playlist with several audio tracks, Japanese first. Every MegaPlay DUB route now takes only the track labelled English and is refused when there is none: Synthetiq Anime 1.3.18, Flux 1.0.0-experimental.9, AnimeKai 0.1.0-experimental.5, JustAnime 0.1.0-experimental.6, AniPM 0.1.0-experimental.6.
- Anime and Flux declare MegaPlay's current stream host, so their MegaPlay fallback works again.
- Anime 1.3.19 and Flux 1.0.0-experimental.10 serve films again: a title AniKage labels `MOVIE` is checked against the title's stated duration. An episode of a series without a stated runtime is still refused.
- AnimeAV1 0.1.0-experimental.4 reads the provider's MyAnimeList number, so a title is matched by exact ID.
- AniPM could not be checked (bot challenge, not bypassed); its change is fixture-tested only. KickAssAnime is unchanged. Host floors are unchanged for every entry.
- Details: [SOURCE_REPAIR_2026_12_30.md](SOURCE_REPAIR_2026_12_30.md).

## 22 December 2026 KickAssAnime moved to kaa.al (not yet published)

KickAssAnime 0.1.0-experimental.6: the provider moved from `kaa.lt` (now an HTTP 301 for every request) to `kaa.al` with the same API and slugs. Saved references are unchanged; host 16 unchanged. A quick health run the same day passed Synthetiq Anime, Flux, JustAnime, AnimeKai, AnimeAV1 and (after this change) KickAssAnime; AniPM is still behind a Cloudflare challenge. Details: [SOURCE_REPAIR_2026_12_22.md](SOURCE_REPAIR_2026_12_22.md).

## 11 December 2026 AnimeAV1 experimental.3 and Synthetiq Movies withdrawn (not yet published)

- AnimeAV1 0.1.0-experimental.3 needs an app **with content host 21** (catalogue `minHostVersion` 21). MP4Upload serves its files only on port 183; host 21 downloads from an explicit HTTPS port only when the definition declares that exact origin, port included (here `a1`–`a4.mp4upload.com:183`). Older apps keep the AnimeAV1 they have installed and are asked to update the app.
- Synthetiq Movies is no longer listed in the catalogue: it is blocked in the UK (HTTP 451), which is not circumvented. Its definition file stays in `modules-data/`; anyone who has it installed keeps it and their downloads, and the app shows it as "No longer listed in its catalogue. Kept as installed."
- Details: [SOURCE_HEALTH_2026_12_11.md](SOURCE_HEALTH_2026_12_11.md).

## 11 December 2026 health run and JustAnime second supplier (not yet published)

A full module-health run passed Synthetiq Anime, Flux, JustAnime, AnimeKai, KickAssAnime, MovieDB and Alpha Movies (the last two on public DNS). AniPM (Cloudflare challenge), Synthetiq Movies (HTTP 451) and AnimeAV1 (media only on port 183) remain blocked. JustAnime 0.1.0-experimental.5 adds the provider's own Onyx server after MegaPlay, so JustAnime no longer depends on MegaPlay alone (host 16). Details: [SOURCE_HEALTH_2026_12_11.md](SOURCE_HEALTH_2026_12_11.md).

## 11 December 2026 Anime/Flux DUB path (not yet published)

Synthetiq Anime 1.3.17 and Flux 1.0.0-experimental.8 read MegaPlay's moved `/videojs/stream/` embed path for English DUB (same exact origin, same audio check, host 16). Details: [SOURCE_REPAIR_2026_12_11.md](SOURCE_REPAIR_2026_12_11.md).

## 30 November 2026 movie and TV repair (not yet published)

MovieDB 0.1.0-experimental.9 and Alpha Movies 0.1.0-experimental.8 need an app **with content host 19** (catalogue `minAppVersion` 1.0.170; the host 19 build has not shipped yet). Older apps skip them and keep their installed definitions, which no longer work. Details: [SOURCE_REPAIR_2026_11_30.md](SOURCE_REPAIR_2026_11_30.md).

- `www.moviedb.wiki` now shows a bot challenge to every request. Search, details, episodes and the runtime check now use public TMDB-keyed metadata (`tmdb.elfhosted.com`, a public instance of the open-source TMDB addon for Stremio). Downloads does not get past bot checks.
- Saved title and film references are unchanged; titles are still identified by TMDB ID. Episode references saved before this update cannot be matched; choose the episode again.
- MovieDB's eight VidLove routes, dead since 13 November, are removed. Both modules now use only Vidrock and accept only rows labelled English for Original audio. Hindi, Tamil, Telugu, Kannada, Korean and unlabelled rows are never used.
- A row labelled English can still mux several dubs, sometimes with Hindi first. Both Vidrock routes now also require the saved audio track to be English (`requiredAudioLanguages`, ISO 639 `eng`/`en`): Downloads keeps only the English track, and refuses a row whose tracks are labelled with other languages. Apps that cannot check the audio language (currently Android and desktop) refuse these routes instead of saving unknown audio.
- MovieDB and Alpha Movies are now near-duplicates (same requests). Both IDs are kept because they are installed; they are not two independent sources.
- Limits: the Vidrock media hosts often fail DNS on some home routers. Synthetiq Movies remains blocked in the UK (HTTP 451). Nothing was tested on a phone.

## 15 November 2026 movie paging (published)

MovieDB and Alpha Movies 0.1.0-experimental.6 declare the provider's own next-page control, so browse and search continue past the first page and stop where the provider stops. This needs host18 / app **1.0.162** or newer. Older apps skip these two entries and keep the experimental.5 definitions they already have installed; they cannot newly install either source until the app is updated. Module identities, saved references and media routes are unchanged.

## 15 November 2026 sweep (published)

MovieDB experimental.7 and Alpha Movies experimental.6 were published to `main` on 15 November after 10 focused paging/route-order tests passed and all ten catalogue hashes were checked. All ten public exact-commit raw definitions were read back and their hashes matched; GitHub may briefly cache the previous `main` catalogue. Publication does not change the source-availability limits below.

Every source was checked on its own, with no help from another source. Results and evidence are in [SOURCE_SWEEP_2026_11_15.md](SOURCE_SWEEP_2026_11_15.md).

- Complete downloads verified from the workstation: Synthetiq Anime, Synthetiq Flux, JustAnime.
- Resolves but no complete download verified: KickAssAnime (workstation packaging limit), MovieDB and Alpha Movies (their one usable media host went down during the test).
- Not working or not checkable from the test network: AnimeKai (provider not answering), AniPM (desktop bot challenge), AnimeAV1 (media-origin policy), Synthetiq Movies (HTTP 451).

MovieDB 0.1.0-experimental.7 only changes route order: the provider that answers is tried first. Host 18 / app 1.0.162, as for experimental.6.

## Current phone catalogue

| Source | Module version | Minimum content host |
| --- | --- | --- |
| Synthetiq Anime | 1.3.19 | 16 |
| AniPM | 0.1.0-experimental.6 | 17 |
| AnimeAV1 | 0.1.0-experimental.4 | 21 |
| Synthetiq Flux | 1.0.0-experimental.10 | 16 |
| JustAnime | 0.1.0-experimental.6 | 16 |
| AnimeKai | 0.1.0-experimental.5 | 16 |
| KickAssAnime | 0.1.0-experimental.6 | 16 |

The catalogue is anime-only. MovieDB, Alpha Movies and Synthetiq Movies are no longer listed; their definitions stay in `modules-data/` for existing installs.

All entries remain experimental and non-recommended. Definitions passing fixtures or resolving a candidate does not guarantee a full download or provider uptime. Known limits include DNS-dependent media hosts (the Vidrock movie hosts fail on some home routers' DNS), AniPM's desktop bot challenge, AnimeAV1 origin-policy failures, Synthetiq Movies HTTP451, and rejection of image-wrapped film segments. Flux shares upstreams with Anime and is not an independent supplier.

Complete workstation transfers and physical-device acceptance are separate. Build160 has been installed and launched on the owner's iPhone; this does not certify downloads, background operation, spoken audio, captions or offline playback on that device. SUB may be saved without a subtitle file when captioned alternatives fail; the app labels this and does not infer verified burned-in captions from a missing track.

The public app interprets bounded `.smod.json` data definitions and does not execute the historical Player ZIP/JavaScript archives. Preserve stable module identities and existing saved media. No keys, signed media links or personal data belong in this public repository.

## Files

- `catalogue.json` — installable phone data modules.
- `modules-data/*.smod.json` — bounded data definitions.
- `SOURCE_SHORTLIST.json` — requested source architecture and blockers.
- `SOURCE_COMPATIBILITY.json` — mapping, live inspection and remaining phone gates.
- `modules/*.zip`, `src/*` — historical executable packages for internal use.

This public repository is readable by the app without credentials. Do not add
secrets, private request tokens, signed media links or personal data.

## Anime 1.3.4 update — 2026-10-01

Install app 1.0.76 or later before updating Anime through the module manager.
The source family, module identity and existing episode aliases are retained.
The definition uses only bounded data operations. Five AniKage provider rows
and three Koto MegaPlay embed positions are declared; no Player JavaScript is
executed. EchoVideo and packed resolver routines remain outside this definition.

The mobile host now resolves relative HLS variants correctly. The isolated
Hermes/native-HTTP check reached the Death Note episode 1 SUB/DUB playlists,
but its simulator background-transfer service was unavailable. This is not
physical transfer or offline playback certification. Flux was compared as a
reference; a separate Downloads Flux definition was not published in that historical batch. It is now available as experimental.1; see the 11 October review.

## Anime 1.3.5 — Host 8

Requires Downloads 1.0.80 or later. Adds the published Player Wave/EchoVideo fallback as data, with declared origins and bounded URL path extraction. Update an installed Anime module separately from the app; app upgrades do not silently replace user-installed definitions. Existing module family IDs and episode aliases are retained. Full native phone acceptance remains pending; see SOURCE_COMPATIBILITY.json.

## AnimeAV1 — Host 9 / app 1.0.84

Update the app before installing this definition. It retains the published
Player identity and reads SvelteKit and player-call literals as bounded data.
Only the declared MP4Upload SUB server and exact HTTPS port are admitted.
The inspected episode was AV1 Main with AAC audio; device codec support matters.
Its Spanish subtitles were burnt into the sampled video, not selectable tracks.
Quality is unknown in the source response; Data Saver cannot promise a lower
rendition. Use Auto if you want the original file. Workstation transfer/decode is
recorded separately from native phone, background and offline playback acceptance.

## 8 October 2026 source batch

Current per-source Host 11–13 / Downloads 1.0.91–1.0.92 requirements, exact movie/TV identity, quality selection and genuine workstation transfer evidence are described in [SOURCE_BATCH_2026_10_08.md](SOURCE_BATCH_2026_10_08.md). Alpha and MovieDB are now installable experimental definitions. All entries remain non-recommended. The current tested MovieDB TV route returned a 20-second silent placeholder and failed content acceptance.

Exact Black Clover SUB/DUB transfer results, One Piece episode windows, Alpha’s empty S2E1 segment and MovieDB’s S2E1 placeholder are recorded in [OBSERVED_CDN_REPAIR_2026_10_08.md](OBSERVED_CDN_REPAIR_2026_10_08.md). Those workstation checks do not establish physical-phone acceptance.

## 11 October 2026 source review

The five current review candidates are **Synthetiq Anime, AniPM, Synthetiq Flux, Alpha Movies and MovieDB**. This is a three-anime/two-movie mix, not five certified independent media providers. Anime, AniPM and Flux used the same MegaPlay/CDN chain in the sampled cases. AnimeAV1 and Synthetiq Movies remain available for historical compatibility, with their current blockers preserved.

[Current remote-package and route comparison](SOURCE_REVIEW_2026_10_11.md) records commits, package hashes, actual quality options and failed routes. [MovieDB refinement](MOVIEDB_REFINEMENT_2026_10_11.md) records explicit IPCloud mapping and 39 focused tests. No new complete media/caption transfer or physical playback is asserted. Update installed modules through Settings separately from app updates.
