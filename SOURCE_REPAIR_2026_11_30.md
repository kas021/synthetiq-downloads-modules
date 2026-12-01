# Movie and TV source repair — 30 November 2026

MovieDB 0.1.0-experimental.9 and Alpha Movies 0.1.0-experimental.8 (1 December: English audio-track requirement added; see "Audio track language"). Both need **Downloads 1.0.170 or newer with content host 19**. Older apps skip both entries and keep the definitions they already have, which no longer work (see "Why"). Synthetiq Movies is unchanged.

All checks ran on one Mac on a UK home network on 30 November 2026, through the app's own resolver and download harness (`native/tools/complete-download-qa.ts`). This is workstation evidence. Nothing was run on a phone. This note contains no credentials, signed media links or personal data.

## Why

All three movie/TV modules failed at their first request.

| Module | What failed | Cause |
|---|---|---|
| MovieDB, Alpha Movies | search, details, seasons, the title check before each download and the runtime used by the duration check | `www.moviedb.wiki` now answers every path with a Cloudflare managed challenge (HTTP 403, `cf-mitigated: challenge`). Downloads does not get past bot checks, so a different metadata source was needed. |
| MovieDB | eight VidLove routes | `api.vidlove.cc` and `player.vidlove.cc` have had no DNS answer (SERVFAIL on every resolver) since 13 November. |
| MovieDB, Alpha Movies | Vidrock route | Vidrock now returns 15 named server rows, several of them empty. Host 18 counted every row, empty ones included, against a 12-row limit and rejected the response. Fixed in the app (host 19); see below. |
| Synthetiq Movies | everything | HTTP 451: blocked in the UK under a legal order. Not circumvented; definition unchanged. |

## Design

**References were already keyed by TMDB ID.** Both modules declare `metadataProvider: "tmdb"`. Their title, movie and episode references carry the TMDB ID (`contentId`) and kind (`movie`/`tv`). When the app opens a film or series from its own catalogue, or falls back from another source, it builds the reference straight from the canonical TMDB ID. Vidrock is also keyed by TMDB ID (`/api/movie/{id}`, `/api/tv/{id}/{season}/{episode}`). So the media request uses the canonical ID itself; no title text is matched at download time. The references are unchanged: saved titles and films keep working. The only difference is that `www.moviedb.wiki` is still declared, because it appears in those reference strings, but no request goes there any more.

**What the metadata still has to provide:** search, details (title, year, kind), the list of seasons and episodes, and the runtime that the app's duration check needs. It must be keyless and keyed by TMDB ID.

**Chosen source: the public TMDB addon for Stremio, `https://tmdb.elfhosted.com`.** This is the open-source `tmdb-addon` run as a free public instance by ElfHosted. It is keyed by TMDB ID (`tmdb:27205`), needs no key from us (the operator's TMDB key stays on their server, and nothing secret is in these files), returns typed `movie`/`series` rows, and gives each episode its own runtime.

**Why not Cinemeta (`v3-cinemeta.strem.io`):** its IDs are IMDb IDs. Its search rows carry no TMDB ID, and there is no keyless TMDB→IMDb lookup, so it could not serve TMDB-keyed details, episodes or runtime without changing every saved reference and leaving the app's unified TMDB movie group. It also gives one runtime for a whole series, not per episode. Both are still reachable; Cinemeta is not used.

**What host 19 adds (app change, shared TypeScript only):**

- `stremioMeta` response decoder. It turns `tmdb:<n>` into the integer `n` (rows without that exact prefix are dropped). It maps `series` to `tv`, reads runtime only from strict text such as `148 min`, `2h28min` or `56min`, and drops episodes whose season/episode pair or ID appears twice.
- Request path templates may contain literal `:` and `=`, and search may put the query in the path as one encoded segment (`/catalog/movie/tmdb.search/search=<query>.json`). The query is percent-encoded, so it cannot add path segments or a query string.
- `search.combine`: the film search and the series search both run, and their rows are returned together (one page).
- `episodes.seasonField`: the provider lists every season in one response; only rows stating exactly the selected season are kept.
- `jsonRowSelect.maxRows` may be used with an exact `sourceEpisodeId`, so long series (over 100 episodes) still select one exact row.
- `filterLanguageValues`: per audio variant, accept only rows whose language is listed.
- Encrypted row tables: empty placeholder rows no longer count. The limits are 64 records and 24 rows with ciphertext. The total ciphertext budget, the 64 KiB per-row limit and the decrypt limits are the same as before.

Every one of these is refused for a definition declaring a host below 19.

## Exact definition changes

Both modules (same changes; MovieDB and Alpha Movies are now near-duplicates, see below):

- **Removed:** every `www.moviedb.wiki` request (search, details, season list and the first step of each download route). From MovieDB, the eight VidLove routes (`movie-auto`, `movie-vidapi`, `movie-megaknight`, `movie-ipcloud`, `tv-auto`, `tv-vidapi`, `tv-megaknight`, `tv-ipcloud`). Also the VidLove origins: `api.vidlove.cc`, `player.vidlove.cc`, and its media hosts `d.sublime.st`, `a2.sublime.st`, `cache.vdrk.site`, `a2.ravenflix.st`, `c.ravenflix.st`.
- **Added origins:** `https://tmdb.elfhosted.com` (metadata) and the exact Vidrock media hosts `https://img1.hscow.com`, `https://img.hscow.com`, `https://img1.fcxmb.com`, `https://img.fcxmb.com`. Playlists are on `img1.*`, segments on `img.*`. No wildcards were added.
- **Search:** `/catalog/movie/tmdb.search/search=<q>.json` and `/catalog/series/tmdb.search/search=<q>.json`, combined. Rows map to the unchanged title reference `…/home/{movie|tv}/{tmdbId}`.
- **Home:** two sections, Popular movies and Popular TV series (`/catalog/{movie|series}/tmdb.top.json`), first page only.
- **Details:** `/meta/{movie|tv}/tmdb:{id}.json`. The app's existing TMDB identity check requires the returned ID and kind to equal the requested ones. The fields used are title, year, genres, artwork, seasons and runtime.
- **Episodes:** `/meta/tv/tmdb:{id}.json`, filtered to the selected season. Season 0 (specials) is never offered as a season. The episode ID is the provider's own episode ID (for example `tt0903747:1:1`).
- **Film download** (`fallback-vidrock-movie` / `vidrock-movie`, IDs unchanged). Step 1 fetches the film's metadata by TMDB ID. It must return the same ID and kind `movie`, and supplies `runtimeMinutes` for the duration check. Step 2 is the unchanged Vidrock request.
- **Episode download** (`fallback-vidrock-episode` / `vidrock-episode`, IDs unchanged). Step 1 fetches the series metadata by TMDB ID, selects exactly one row by episode ID (ambiguity fails), and requires the row's season and episode numbers to equal the requested ones. That row's own runtime feeds the duration check; the series-level runtime is never used. Step 2 is the unchanged Vidrock request.
- **Audio language:** for Original audio, only Vidrock rows labelled `English` are accepted (`filterLanguage` + `filterLanguageValues`). Hindi, Tamil, Telugu, Kannada, Korean and unlabelled rows are never used, so they can never be labelled as English or as original audio.
- **Unusable Vidrock servers:**
  - Nova (segments wrapped in PNG images) and Astra (PNG segments on a TikTok CDN) stay rejected. Their hosts are not declared, so their rows are skipped.
  - Atlas has moved to `cdn2.ngcloud.app`, which returned HTTP 502 for every title tried. That host is not declared, so Atlas is not used. If it recovers, a data update adding that exact origin will bring it back.
  - The older Vidrock hosts already declared (`cdn2.slowcloud.live` and others) are kept but are no longer returned.
- Versions: MovieDB 0.1.0-experimental.7 → .8 → .9, Alpha Movies .6 → .7 → .8 (the second step on 1 December adds `requiredAudioLanguages`); `minHostVersion` 18 → 19; catalogue `minAppVersion` 1.0.162 → 1.0.170.

The identity checks are unchanged in strength. Title, kind, year, season, episode, audio-language and media checks are the same or stricter. The duration check still compares the media with the title's (or the episode's) own runtime within the app's existing tolerance. If the runtime is missing or unreadable, the route fails; the check is never skipped.

**Near-duplicates:** after this repair MovieDB and Alpha Movies make the same requests and differ only in identity, labels and a few older Vidrock origins that Alpha Movies kept. Both IDs are kept because users have them installed, and saved references depend on them. They are not two independent sources: one outage at Vidrock or at the metadata host stops both.

## Download proof

Every run went through the app's own resolver, identity and fallback code and the harness's complete transfer. Each passing run went through every check the harness makes:

- the TMDB ID, kind and (for episodes) season and episode number returned by the metadata host equal the request;
- only English-labelled rows are accepted;
- the playlist duration matches the metadata runtime within the app's tolerance;
- every resource is downloaded, and the package is verified by SHA-256 and byte length;
- the packaged duration matches the playlist;
- `assertSourceMedia` finds video and audio tracks and the expected duration;
- a full local decode with `-xerror` passes.

Audio levels were measured on every track (60 s from minute 10, FFmpeg `volumedetect`); none was silent. All media was deleted after each run. Reports keep no signed links.

| Module | Title (TMDB) | DNS | Server row | Segments | Package bytes | Media duration | Metadata runtime | Video | Audio tracks, in order (container tags) | Package SHA-256 (first 16) |
|---|---|---|---|---|---|---|---|---|---|---|
| Alpha Movies | Shrek (2001, 808) | public† | Lyra | 535 | 813,030,844 | 5575.5 s | 90 min | H.264 960×540 | eng, hin | `7cd0c33813c5badf`‡ |
| Alpha Movies | The Wild Robot (2024, 1184918) | public† | Lyra | 586 | 1,345,952,216 | 6103.9 s | 102 min | H.264 960×540 | eng | `2869e25a96d8fcca` |
| Alpha Movies | Stranger Things S1E1 (66732) | public† | Lyra | 906 | 293,579,077 | 2961.8 s | 48 min (episode) | H.264 1280×720 | eng, tel, tam, hin | `050e1c6ea6f27d17`‡ |
| MovieDB | Despicable Me 4 (2024, 519182) | public† | Lyra | 544 | 1,285,452,062 | 5667.6 s | 94 min | H.264 960×540 | eng | `b7573c2710ffadcb` |
| MovieDB | Deadpool & Wolverine (2024, 533535) | public† | Lyra | 2409 | 974,895,229 | 7675.4 s | 128 min | H.264 1718×720 | **hin**, tam, tel, eng | `34f8ae0ca4f5b0f6`‡ |
| MovieDB | Game of Thrones S1E1 (1399) | **system** | Lyra | 978 | 466,949,993 | 3697.3 s | 62 min (episode) | H.264 1280×720 | **hin**, kan, tel, tam, eng | `545a0be349e3bcf9`‡ |
| MovieDB | Stranger Things S1E1 (66732) | public† | Lyra | 906 | 293,579,077 | 2961.8 s | 48 min (episode) | H.264 1280×720 | eng, tel, tam, hin | `050e1c6ea6f27d17` |

† `QA_DNS_SERVER=1.1.1.1`, the harness's isolated resolver. The app and the system DNS settings were not changed.
‡ Packaged by the first version of the Mac packager fix. For these titles the output is byte-identical under the final version: the Stranger Things episode and the Game of Thrones public-resolver rerun produced the same SHA-256 under both versions and both resolvers. Under that first version, The Wild Robot and Despicable Me 4 came out 60.7 s and 56.4 s longer than their playlists; both were downloaded again with the final version, and the rows above are those reruns.

Vidrock assigns each server row to `hscow` or `fcxmb` per request: the same row of the same title changed host between lookups minutes apart. The reports omit URLs, so the host of each run is not recorded, and these runs do not show which family served which download. Lookups during the session put the Lyra rows of these titles on both families. Every `img1.*` playlist inspected put its segments on `img.*`.

**System resolver.** Twelve runs used the system resolver.
- Nine failed at media inspection with a DNS error (`network` or `media-host`) after the metadata, identity and Vidrock steps had all succeeded: Shrek (Alpha twice, MovieDB once), The Wild Robot (Alpha twice), Stranger Things S1E1 (Alpha, MovieDB), Despicable Me 4 and Deadpool & Wolverine (MovieDB).
- One (Game of Thrones, before the episode-window fix below) failed before any media request.
- Two completed:
  - Game of Thrones S1E1 through MovieDB;
  - Stranger Things S1E1 through Alpha Movies (00:20 UTC on 1 December, final packager; 293,579,077 bytes, byte-identical to the public-resolver runs).

So each module has one complete TV download on the system resolver, made while the router happened to answer for the hosts needed. No film completed on the system resolver.

**Fixed along the way (app):**
- The Mac packager failed on every Vidrock title: each segment restarts its MPEG-TS continuity counters, and `-xerror` stopped on the first boundary. It now remuxes a single clear-TS playlist one file at a time on the source's own timeline, and keeps `-xerror`.
- Episode windows hit the 100-row page limit on series whose all-season list is longer than that (Game of Thrones); the season filter now runs before that limit.
- One Shrek transfer stopped with a network error at segment 527 of 535 and was repeated. One run was interrupted by the test environment and repeated.

## Search identity

Live searches on the system resolver, 30 November 2026, both modules. The same results came back for both. The check copies what the app does: the title is normalised the same way (`normalizedAnimeTitle`), and the year and kind must match exactly. Every case must pick exactly one row, and that row must carry the expected TMDB ID.

| Case | Query | Rows | Same-name rows | Picked | Expected | Result |
|---|---|---|---|---|---|---|
| Recent film with punctuation | Dune: Part Two | 1 | 1 | movie 693134 (2024) | 693134 | pass |
| Older film | Casablanca | 26 | 6 (1943, 2019, 2023, 2002, 2023, undated) | movie 289 (1943) | 289 | pass |
| Remake pair, original | The Lion King (1994) | 40 | 2 | movie 8587 | 8587 | pass |
| Remake pair, remake | The Lion King (2019) | 40 | 2 | movie 420818 | 420818 | pass |
| TV series | Breaking Bad | 15 (films and series together) | 1 | tv 1396 | 1396 | pass |
| Ampersand | Deadpool & Wolverine | 2 | 1 | movie 533535 | 533535 | pass |
| Interpunct title, ASCII query | WALL-E | 41 | 1 (WALL·E) | movie 10681 | 10681 | pass |
| Non-English original (Korean) | Parasite | 31 | 6 (1982–2024) | movie 496243 (2019) | 496243 | pass |
| Accented query, French original | Amélie | 42 | 2 | movie 194 (2001) | 194 | pass |

TMDB dates Casablanca 1943 (its general release). With the year 1942 the check found no match and picked nothing; it did not pick a wrong film. The app's TMDB catalogue uses the same 1943, because both come from TMDB. When the app opens a title from its catalogue, it does not search at all: the reference is built from the TMDB ID.

## What does not work, and why

- **DNS on this network.** The home router's resolver often answers SERVFAIL for the four Vidrock media hosts, and which ones fail changes over minutes. Seen on 30 November:
  - `img1.hscow.com` failed in the morning and resolved in the evening;
  - `img.hscow.com` (where the segments are) and both `fcxmb` hosts mostly failed;
  - all four resolve on 1.1.1.1 and 8.8.8.8.

  Every attempt on the system resolver (eight, below) got through metadata, identity and Vidrock, then failed at media inspection with a DNS error. No title used only hosts that resolve here: every title whose segment host was checked (4 films, 2 episodes) has its playlist on `img1.*` and its segments on `img.*`. The usable English rows of 23 sampled films were split between `hscow` and `fcxmb`. The app adds no DNS workaround, so phones behind a similar router may fail the same way.
- **Original audio means English rows only.** This is right for films made in English. Films whose original language is something else get nothing; Parasite's rows are labelled Korean, Tamil and Hindi, and the only English row is Astra, which is PNG-wrapped and undeclared. A non-English film that has an English dub row would be saved under the label Original audio, because the metadata does not say which language is original. The owner should decide whether the label should change.
- **Vidrock's language label describes the row, not the audio track order (needs an owner decision).** I probed the first segment of every `hscow`/`fcxmb` row for seven titles:
  - Some English rows carry English only (The Wild Robot, Despicable Me 4, Inception Lyra/Vega).
  - Some carry English first plus dubs (Shrek: English, Hindi; Stranger Things S1E1: English, Telugu, Tamil, Hindi).
  - Some put English last behind Hindi: Deadpool & Wolverine has Hindi, Tamil, Telugu, English, and the same stream sits behind its rows labelled English, Hindi, Tamil and Telugu. Game of Thrones S1E1 has Hindi, Kannada, Telugu, Tamil, English.
  - Some rows tag their only track `und` (Inception Elara/Aether).

  The definition now refuses rows labelled anything other than English. That stops a Hindi- or Tamil-labelled row being saved as English or as Original audio. On 30 November no data definition could see the tracks inside a segment, so English could be present but not first (Deadpool & Wolverine below). Spoken language was not verified by listening; the evidence is container language tags and non-silent levels on every track.

## Audio track language (1 December 2026)

MovieDB 0.1.0-experimental.9 and Alpha Movies 0.1.0-experimental.8 add `requiredAudioLanguages: { "original": ["eng", "en"] }` to both Vidrock routes, a content host 19 app feature (app commits `227c771`, `79b97cd`). Downloads reads each audio stream's ISO 639 language descriptor and:

- keeps only the stream labelled `eng`/`en` (main audio before an audio-description track);
- keeps a single stream with no language label (or `und`, e.g. Inception Elara/Aether), as before;
- refuses the row when its tracks are labelled only with other languages, when several tracks have no label, or when the English stream changes between segments, and then tries the next row or source.

Where it applies: the iOS native downloader and the Mac QA packager. Android and desktop cannot check the audio language yet, so they refuse these two routes rather than save unknown audio. Direct-file rows with the requirement are refused everywhere. Mac harness check, 1 December 2026, public resolver: Deadpool & Wolverine through MovieDB 0.1.0-experimental.9 (row Lyra; this stream carried Hindi, Tamil, Telugu, English on 30 November) completed and verified (688,124,865 bytes, 7675.4 s, SHA-256, full decode). The saved file has one audio track, tagged `eng`, and it is not silent. Spoken language was not checked by listening. Alpha Movies and the phone path were not run live.
- **Not used:** Nova and Astra (PNG-wrapped segments, rejected by design), Atlas (`cdn2.ngcloud.app`, HTTP 502 throughout), Orion and Luna (empty rows on 30 November). Many titles offer only these servers, so they cannot be downloaded through either module, for example The Matrix and The Dark Knight (only Hindi rows besides Nova/Atlas/Astra), Pulp Fiction, Toy Story and The Lord of the Rings: The Fellowship of the Ring (Nova/Atlas/Astra only), and Big Buck Bunny (one non-empty row).
- **One supplier.** MovieDB and Alpha Movies both depend on `tmdb.elfhosted.com` (a free third-party instance with no service guarantee) and on Vidrock. If either is down, both modules stop.
- **Old episode references.** Episodes saved or queued before this update carry `www.moviedb.wiki` episode IDs, which the new metadata does not have, so the route fails cleanly; choose the episode again. Title and film references keep working.
- **Unaired episodes** may be listed, because the new metadata has no aired flag; they fail at resolution. Search and Home return one page.
- **Long series.** More than 20 seasons exceeds the app's existing season limit. A series whose metadata response is over 1 MiB (several thousand episodes) fails the existing response limit.
- **Synthetiq Movies:** HTTP 451 (legal block in the UK), unchanged. It needs a check from outside the UK and was not circumvented.
- **Scope:** UK network, Mac harness only. No phone install, no background transfer, no offline playback. The Mac packager needed a fix for Vidrock's segments (app commit, Node/Mac adapter only). Whether the iOS and Android native transfer paths accept these segments has not been checked.

## Hashes

| Module | Version | sha256 (exact file bytes) |
|---|---|---|
| MovieDB (`moviedb-wiki-v1`) | 0.1.0-experimental.9 | `80fe73612e0b0ea6d41f5cdd8d94fd468f65f3445b8d4daa7fd530841646b23f` |
| Alpha Movies (`alpha-movies`) | 0.1.0-experimental.8 | `87a4b738bb015d46eb42d3703d1f82dc31a21beedfe97baac4fc84e5292d2237` |

No other definition changed. `tools/test-movie-repair-20261130.mjs` replaces `tools/test-movie-paging.mjs` and `tools/test-moviedb-route-order.mjs`, which tested the old `www.moviedb.wiki` paging and the VidLove route order.
