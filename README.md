# PLAYHEAD

A living record of a person through music.

**Presence. Memory. Identity.** Album art, time, and human notes form a personal
digital record room. Spotify is an optional connector, not the identity or schema.

## Accepted PLAYHEAD v0.1 baseline

On 12 September 2026, the user accepted the normal Live composition from PR #6
(main `98c95ee0`) as PLAYHEAD v0.1 worthy. The subsequent
[v0.1 cleanup](contracts/p1/v01-baseline-cleanup.md) removes Display mode and
compacts Journey's end navigation/coverage disclosure. Native Fullscreen remains.
This is acceptance of the private local Live experience, not a public deployment
or a claim that every viewport and interaction has passed browser testing.

## Current scope

P0 is the offline record room: an immersive Now landing scene, horizontal artwork
shelves, month/day navigation, stacked Journey, Vault, and record details.
The [v0.2 experience revision](contracts/p0/experience-v0.2.md) records the user
review that replaces the original long page and year-only control.
ABOUT contains seven presence preview states and a snapshot restart action.
The [v0.3 interaction revision](contracts/p0/experience-v0.3.md) removes nested
Journey scrolling and preserves room navigation state. Vault has Kept/On Repeat
views. The optional [P1-A local pilot](contracts/p1/local-presence-v0.1.md) adds
`/live` with server-only Spotify OAuth and current playback. It is disabled until
configured. The user confirmed first live playback on 12 September 2026.
[P1-B private browsing](contracts/p1/private-browsing-v0.2.md) adds optional recent
tracks and paged Liked Songs under separate read-only consent. No database,
lifetime archive import, public access or deployment is connected.
The branch/PR is a candidate until reviewed and merged; passing checks are evidence,
not human admission. Repository privacy does not provide application authentication.

## Run locally

Use Node.js 24 (see `.nvmrc`) and npm. G0 requires no environment variables.

```sh
npm ci
npm run verify
npm run dev -- --hostname 127.0.0.1
```

Open http://127.0.0.1:3000. `npm run verify` runs formatting, type checks, unit
tests, tracked-file hygiene, a production build, and HTTP guards against that build. `npm start` serves that build.
The HTTP check needs port 3000 free; stop your dev server before verification.
Stage intended new files before the hygiene check: it checks Git's index, including
staged additions. It does not scan ignored/untracked files or detect every secret.

## Connect your Spotify locally

Follow [the live setup and acceptance checklist](tests/contract/p1-live-acceptance.md).
Create a Spotify developer app with redirect
`http://127.0.0.1:3000/api/spotify/callback` and your account allowlisted. Set
`PLAYHEAD_LOCAL_SPOTIFY=1` and `SPOTIFY_CLIENT_ID` in ignored `.env.local`, restart,
then open `/live`. PKCE needs no Client Secret. The pilot requests only current
playback. Journey/Vault offer **Connect collection** for the two additional read
permissions. Tokens and page snapshots remain in server memory for at most one
hour; Quiet and Disconnect clear displayed data. No refresh token or historical
ledger is retained. Run one process bound to
loopback; do not deploy or tunnel this pilot. Read the privacy explanation before
consenting. Initial current-track and real collection access are user-confirmed. Full keyboard,
mobile, focus and multi-tab acceptance remain to be demonstrated.

## Structure and dependency direction

One modular monolith, one deployable application. Create folders with their first
real implementation; the following future modules are a map, not existing code.

| Path                                    | Responsibility                                 | State              |
| --------------------------------------- | ---------------------------------------------- | ------------------ |
| `src/app/`                              | App Router shell; later routes compose modules | G0                 |
| `scripts/`                              | Bounded repository checks                      | G0                 |
| `tests/unit/`                           | Deterministic checker tests                    | G0                 |
| `src/components/playhead/`              | Artwork-led interface                          | P0                 |
| `src/lib/domain/`                       | Provider-neutral entities and invariants       | Deferred           |
| `src/lib/spotify/`                      | Local adapter, OAuth and explicit presence DTO | P1-A candidate     |
| `src/lib/policy/`                       | Explicit authority and visibility decisions    | Before real data   |
| `src/lib/projection/`                   | Allowlisted public view models                 | Before public data |
| `src/lib/ledger/`                       | Provenanced, idempotent listening events       | P2                 |
| `src/lib/db/`, `db/migrations/`         | Persistence and schema lineage                 | P2                 |
| `tests/contract/`, `tests/integration/` | Boundary and adapter verification              | With modules       |

UI consumes projections, never raw provider responses. Connectors translate to
domain contracts. Domain code does not import Next.js, provider SDKs, or database
clients. Future private modules must be explicitly server-only.

## Product and trust rules

- Read-only observation first; no playback or playlist mutations.
- No tokens, private archives, raw provider payloads, or user data in Git/CI logs.
- Public visibility is opt-in. Quiet Mode must hide presence, not falsely label a
  frozen song as live; shared caches must be invalidated when visibility changes.
- Live snapshots are observations, not proof of completed listens. Recent-history
  reconciliation can have gaps; never claim a complete lifetime history by default.
- Historical claims state source, coverage, and uncertainty. A missing event is not
  proof that a person did not listen. Extrapolated progress stops at duration and
  becomes stale instead of inventing a next track.
- Policy review precedes real-data ingestion and derived analytics. Importing a
  personal export is not an automatic policy or copyright exemption.
- Append-only engineering decisions do not prohibit correcting/deleting personal
  data. Retention, disconnect, export, and deletion must exist with data collection.
- No AI personality scores, lyrics scraping, copyrighted audio hosting, or payments.

## Working method

Inspect → bound the slice → implement → verify → review → admit → record evidence.

Use `feature/<slice>` branches and PRs to `main`; do not force-push or auto-merge.
GitHub branch protection must be configured separately; this document does not
enforce it. Require the `foundation` CI job and no direct/force pushes where the
repository plan supports those settings. No paid upgrades are authorized here.

Keep exactly two Notion pages:

- [Build Log — append only](https://app.notion.com/p/3d8ec2afa99e8104aa27df04f64a0674)
- [Next Steps — mutable checklist](https://app.notion.com/p/3d8ec2afa99e811da9f8fc95b55bc482)

Notion carries intent, decisions, and progress. Git carries executable contracts,
code, and tests. PRs carry verification and review evidence. Link them; do not
maintain competing copies of a roadmap or an additional documentation system.
Notion append-only behavior is a working convention, not tamper-proof storage.

P0-C review artifacts: [experience contract](contracts/p0/experience-v0.1.md) and
[fictional fixture pack](contracts/p0/fixture-v0.1.json). Their checks run within
`npm test`. G0 was human-approved and merged through PR #1 at
`74f971e79f10f0f813076277ffb7563e416550c6`. P0-C was approved and merged through PR #2
at `5e04eebb96ee4c3b3eb0adac1e518f2d930f0675`.

P0 uses `src/lib/demo/room.ts` and `timeline.ts` for pure fixture selectors and
presentation-time rules, and `src/components/playhead/` for UI. These are not production ingestion
or privacy boundaries. [Artwork provenance](public/artwork/README.md) documents
the original assets. No dependencies were added for this implementation.

Selector and server-rendering checks run in the existing test command. Browser
layout, hydration, dialogs, reduced motion, and network acceptance are **pending**:
the user opened the previous build on Windows and supplied visual feedback;
the Cloud Browser still could not access localhost for the revised build. Follow the
[browser acceptance procedure](tests/contract/p0-browser-acceptance.md) before
admitting the P0 implementation. Tests do not certify accessibility or visual quality.

Next: pull this branch, reconnect locally, choose Journey → Connect collection,
and verify recent tracks, Vault pages and fullscreen. The demo Journey now opens
across all sample years in Stack mode with visible month/day controls. Request
Spotify Extended Streaming History for older years; archive import and durable
credentials require their next bounded implementation.
Later: Pulse → Memory → Vault → Journey → Time → Returned.
Privacy and deletion are prerequisites, not features deferred until final launch.

Framework reference: [Next.js installation](https://nextjs.org/docs/app/getting-started/installation).
Open-source licensing and commercial distribution remain undecided.

P1 baseline correction: [distinct rooms](contracts/p1/baseline-v0.4.md) supersedes
P1-C's rejected shared presentation. Journey has a month/year heading and real
listening-time navigation; Vault has its own saved-cover wall and record details.
Normal Now sizes artwork from available stage space. Display mode is optional for
an external screen. Provider access and retention are unchanged.

The user requested this corrected baseline be merged before further expansion.
Mechanical checks and merge status are recorded in PR #3 and Notion. The agent's
Cloud Browser still rejects localhost with `ERR_BLOCKED_BY_CLIENT`; new visual
and keyboard acceptance must not be described as passed. The reported
crxemulator hydration attributes come from a browser extension, not this change.

### Vault browsing correction (v0.5)

Now removes the On this record disclosure. Vault opens an artist index with Albums
and All songs views; select a group to browse its saved covers. Organization covers
only the currently loaded page, without extra Spotify calls. Genres and repeat
statistics are not implemented. See `contracts/p1/vault-v0.5.md`.

### Normal room and browsing (v0.6)

Normal Now aligns artwork, song/artist/album and progress on one centered axis.
PLAYHEAD uses warm black, parchment and brass; About separates the product,
connection status, coverage, setup and privacy. Vault indexes sort A–Z; songs sort
by saved date, artist or album. **On repeat is picked by you**, not Spotify's playlist
or calculated listening frequency. Mark a loaded song to include it for this visit.
Picks clear on leaving Vault, collection expiry, refresh/page change or disconnect.
No storage, requests, scopes or public sharing were added. See `contracts/p1/room-v0.6.md`.

### Immersive Now (v0.7)

The live room restores neutral blacks, white type and green accents. Normal Now
places large artwork and song details on the left; Pulse occupies the right and
shows estimated remaining track time from the same snapshot. No extra Spotify
requests or storage are involved. Normal desktop Now targets one viewport without
scrolling. Owner controls, including optional Display mode, are in About; Now has
no footer or owner toolbar. Small/zoomed screens preserve access through reflow.

The implementation remains at `/live`, private on this computer. A future public
`shashank.music` needs an explicit visitor projection and deployment. The next
universe layer should distinguish transient presence, durable user curation, and
public facts with source/coverage/expiry. Redis is optional future shared caching,
not the archive; no new infrastructure has been added. See
`contracts/p1/immersive-now-v0.7.md`.
