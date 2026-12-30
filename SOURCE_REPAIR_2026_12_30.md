# Source health and repair — 30 December 2026

One Mac on a UK home network, the app's module-health harness in **quick**
mode (resolve, then the first and last media bytes; no complete download),
content host 21, app 1.0.174, system resolver. Requests were made one at a
time at a viewer's pace. Workstation evidence only: it proves the definitions
and the app's shared TypeScript through the Mac/Node adapter, not the phone
downloaders, background transfer or on-device playback. No signed links,
tokens or personal data are recorded here.

Nothing in this note is published. The published catalogue (`main` 321ddb5)
was the starting point.

## What was checked

All seven modules, quick, published catalogue; then eight titles through
search, details, episode list and stream resolution for SUB and DUB: Frieren
E1 (current), Death Note E1, Naruto Shippuden E321 (long series), One Piece
E1000 (over 1000 episodes), Attack on Titan Season 2 E1 (sequel), Your Name.
(film), SPY×FAMILY E1 (non-ASCII title), Steins;Gate E1 (punctuation).

| Module | Published | Published result | Candidate | Candidate result |
| --- | --- | --- | --- | --- |
| Synthetiq Anime | 1.3.17 | DUB saved Japanese audio on Death Note; film refused; MegaPlay fallback dead | 1.3.19 | all eight titles pass SUB and DUB |
| Synthetiq Flux | 1.0.0-experimental.8 | same as Anime (same supplier) | 1.0.0-experimental.10 | all eight titles pass SUB and DUB |
| AnimeKai | 0.1.0-experimental.4 | DUB saved Japanese audio on Death Note; Frieren season 1 not in the provider's catalogue | 0.1.0-experimental.5 | seven titles pass; Frieren season 1 still not offered (correctly refused) |
| JustAnime | 0.1.0-experimental.5 | all eight pass; search stalled about 6 s once | 0.1.0-experimental.6 | all eight pass |
| AnimeAV1 | 0.1.0-experimental.3 | SUB passes where the provider's episode count equals MyAnimeList's; film link broken at the provider | 0.1.0-experimental.4 | exact ID read for every title checked |
| KickAssAnime | 0.1.0-experimental.6 | SUB passes on all eight; DUB where the provider has an English track | unchanged | not changed |
| AniPM | 0.1.0-experimental.5 | **could not be checked**: bot challenge (HTTP 403) at the first request, not bypassed | 0.1.0-experimental.6 | fixture tests only |

## 1. English DUB saved Japanese audio (Anime, Flux, AnimeKai; AniPM and JustAnime hardened)

MegaPlay now serves some titles as one playlist with several audio tracks
(Italian, Japanese, English, Portuguese, Spanish, French, Russian), Japanese
marked `DEFAULT=YES`, and returns that same playlist for its sub and its dub
player ID. The DUB routes named no audio language, so the app took the
playlist default: Death Note E1 "DUB" was Japanese audio on Synthetiq Anime,
Flux and AnimeKai. The harness reported it as "DUB route returned exactly the
SUB media playlist"; the app's resolver confirmed the selected track was
Japanese.

Change: every MegaPlay DUB candidate now carries `audioLanguage: en`. The
app then takes only the track the playlist labels English and refuses the
route when there is none. A playlist with a single (muxed) audio is
unaffected. SUB routes name no language and keep the playlist default, because
the original audio is not Japanese for every title.

- Synthetiq Anime 1.3.18, Flux experimental.9: the Koto DUB route and the
  MegaPlay fallback (which now has separate SUB and DUB candidate rows).
- AnimeKai experimental.5: both DUB routes.
- AniPM experimental.6: the MegaPlay backup DUB route. Not checked live.
- JustAnime experimental.6: its DUB was already correct (the provider's own
  playlist lists only English); the row now requires English as well.

## 2. Anime/Flux MegaPlay fallback was dead

MegaPlay's stream rows now point at `fetch1.nexabloom.top`. Anime and Flux
declared only `fetch.nexabloom.top`, so the fallback's candidate was dropped
as an undeclared origin and the fallback never produced a stream. The exact
origin is now declared (no wildcard), as JustAnime and AnimeKai already do.

## 3. Films were refused on Anime and Flux

AniKage lists a film as format `MOVIE` with a stated duration, and one episode
row whose runtime is null. Since 14 November every route takes the expected
length from the episode row and refuses a row without one, so every film
failed for SUB and DUB ("map invalid").

Change (Anime 1.3.19, Flux experimental.10, a separate commit): two routes,
`anikage-film` and `anikage-film-dub`. They are the ordinary Koto routes
except that the title must be labelled `MOVIE` and the media length is
compared with the title's stated duration, with the same tolerance. They run
only when the ordinary routes gave no candidate and reuse the cached
responses, so they add no request. A series, OVA or special episode without a
stated runtime is still refused; a `MOVIE` without a stated duration is
refused before any media request.

This narrows the 14 November rule for `MOVIE` titles only. If that rule
should stay absolute, drop this one commit; the audio fix does not depend on
it.

## 4. AnimeAV1 identity by exact ID

AnimeAV1 gave no year and no ID, so a name match could be proven only by an
identical episode count. The provider counts differently for some titles
(SPY×FAMILY 25 against 12, Steins;Gate 25 against 24), which were refused.
Its title page carries `media.malId`; experimental.4 passes it on as the
details `externalId`. The app accepts the same number, refuses a different
one, and keeps the old rule when the page has none. Read back live: Death
Note 1535, Steins;Gate 9253, Spy x Family 50265, Kimi no Na wa. 32281, One
Piece 21.

## Not changed, and why

- **KickAssAnime**: no fault found. DUB is offered only where the provider has
  an English track; "no DUB" for Naruto Shippuden, Steins;Gate and One Piece is
  the provider's catalogue.
- **JustAnime search**: stalled about 6 s and answered HTTP 503 once in six
  requests; the rest took under 0.3 s. That is the provider. The app waits 6 s
  per source and reports "did not answer", not "not available".
- **AnimeAV1 film**: the provider's own MP4Upload link for Your Name. is
  malformed (HTTP 404). Its other servers are not supported by the module.
- **AnimeKai Frieren**: the provider lists only season 2; season 1 is refused
  as a season mismatch, which is correct.
- **AniPM**: uncheckable from this network. Its MegaPlay backup also still has
  the older embed path and does not declare `fetch1.nexabloom.top`; neither was
  changed blind.
- **Rate limits**: during the last run AniList's public metadata API and
  AniKage each answered HTTP 429 once, after Synthetiq Anime and Flux had been
  checked back to back; the three affected Flux cases passed when repeated
  alone a few minutes later. Anime and Flux use the same two services, so a
  phone with both installed spends that allowance twice. The app reports a
  rate limit as "could not be checked", not as "not available".
- **Catalogue housekeeping**: AnimeAV1's experimental.3 changelog line had been
  filed under AniPM; it is moved to AnimeAV1. No definition is affected.

## Tool gaps found (app repository, not changed here)

- The harness lists episodes with the unpaged call (1000-row limit) although
  the app uses the windowed call, so One Piece E1000 "fails" in the harness on
  AnimeKai and AnimeAV1 while the app's path resolves it.
- The harness does not pass the details ID to the name-match check as the app
  does, so it still reports AnimeAV1's SPY×FAMILY and Steins;Gate as "not
  corroborated".

## Validation

- Candidate catalogue, quick, all seven modules (app parsers, SHA-256, version
  and host floor of every entry checked by the harness): six pass; AniPM bot
  challenge as before.
- Candidate catalogue, the eight titles above: Synthetiq Anime, Flux and
  JustAnime pass SUB and DUB on all eight; AnimeKai on seven (Frieren season 1
  not offered). Death Note DUB is now the English track on Anime, Flux and
  AnimeKai. Media bytes checked on every pass.
- This repository's fixture tests with the app's tsx: 16 files, 174 tests,
  170 pass, 4 todo (unchanged, they wait for a host feature), 0 fail. The new
  audio tests fail against the published definitions, as intended.

## Not proven

No complete download, packaging or playback. Nothing tested on a phone.
AniPM's block and any regional block are "could not be checked from here",
not "unavailable". Spoken language was checked by the playlist's own language
label, not by listening.
