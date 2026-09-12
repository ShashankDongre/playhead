# P0-C — Artwork-led experience contract v0.1

Status: review candidate. This document specifies P0; it does not implement the UI.
Authority: user requested G0 merge, then P0-C on a feature branch, with results
before the next PR. Base: `74f971e79f10f0f813076277ffb7563e416550c6`.

## 1. The experience we are building

> Enter someone's music. Move through time. Discover what they kept.

An intimate digital record room, not a music player or an analytics dashboard.
Success is a visitor understanding a musical world through covers, chronology,
returns, and a person's own words. Presence, Memory, Identity remain the pillars.

The three user-provided Spotify screenshots were inspected: dark restrained
panels, large readable type, prominent square artwork, and an uncluttered immersive
art view are the references. Borrow the restraint, not the player controls,
library sidebar, brand assets, screenshots, or their personal account data.
Screenshots stay outside Git. No derived personal listening fixtures.

## 2. Scope and precedence

- P0-C delivers this normative contract, one fictional fixture pack, and executable
  fixture checks. No changes to `src/`, dependencies, workflow, database, or routes.
- P0 UI implements the contract after review. It remains offline and clearly marked
  `DEMO — Fictional music and listening history` in every mode, including immersive.
- Fixture names, notes, artists, history, and counts are fictional. Never present
  them as Shashank's data. The persona is **The Listener**.
- No provider HTTP, OAuth, playback controls, lyrics/audio, imports, persistence,
  inferred personality, scoring, payments, publishing, or real analytics.
- No Three.js, particles, floating galaxies, cover tilt, blur/overlays on artwork,
  streaming SDK, timeline scroll hijacking, or extra infrastructure.
- MUST describes the P0 acceptance gate. Proposed design tokens may be tuned during
  visual review; changes to data meaning or behavior require a contract revision.
- This contract governs the demo only. It is not the canonical ledger/database
  schema, a provider-policy determination, or production authorization enforcement.

## 3. Information architecture and component responsibilities

One page with a normal vertical document scroll. Small anchors: NOW · PAST · VAULT ·
ABOUT. No permanent three-column dashboard. ABOUT is an inline explanation, not a
new page. A compact time control becomes sticky without hiding content or focus.

| Component      | Responsibility                                                | Inputs / events                                             |
| -------------- | ------------------------------------------------------------- | ----------------------------------------------------------- |
| RecordRoom     | Own selected year, active fixture scenario, open overlay      | Fixture pack; reset to NOW                                  |
| RoomHeader     | Persona, demo label, in-page anchors                          | Demo metadata; no account control                           |
| PresenceHero   | One large cover and honest observation state                  | Selected scenario OR selected year's latest recorded listen |
| TimeRail       | Select NOW or a year; never seek audio                        | Available year range, selected year; emits selection        |
| ListeningTrail | Chronological listening entries and date dividers             | Latest 12 events in selection                               |
| MemoryAside    | RETURNED and ON REPEAT evidence                               | Explicit fixture references/counts; no profile score        |
| VaultWall      | Deliberately saved tracks as a cover grid                     | Saved records; optional saved-by-year cutoff                |
| RecordDetail   | Artwork, title/artist, saved date, last recorded listen, note | Track selected from trail or Vault                          |
| ListeningMode  | Immersive current cover, title, state, close affordance       | Current scenario only; not a player                         |

Data flow: fixtures → view selectors → components. No component interprets raw
provider payloads. A future adapter will need a separately reviewed projection.
Use local React state in P0; no global state library or backend state.

## 4. Frames, artwork, and typography

| Frame                    | Layout                                                                   | Artwork and spacing                                                      |
| ------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Desktop 1440 × 900       | Centered content, max 1280px; 48px gutters; hero art left and text right | Hero square 420px; trail covers 80px; Vault 5 columns, 20px gaps         |
| Tablet 768 × 1024        | 24px gutters; stacked hero                                               | Hero max 360px, contained; Vault 3 columns, 16px gaps                    |
| Mobile 390 × 844         | 20px gutters; one-column hero/trail; normal document scroll              | Hero min(350px, available width); trail 64px; Vault 2 columns, 12px gaps |
| Narrow 320px / 200% zoom | Reflow without horizontal page scrolling                                 | Covers shrink within container; labels wrap; no clipped controls         |

Proposed palette: canvas `#111210`, panel `#1B1D19`, primary text `#F1F1E9`,
secondary `#B6B9B0`, restrained accent `#C7D4AA`. Artwork supplies color; the UI
does not extract colors from a provider image. System sans-serif first; no remote
font calls. Display title 40–88px responsive; body 16–18px; metadata at least 14px.
Validate actual contrast in P0; the palette is not a compliance claim.

ART-01: preserve the entire square image at its aspect ratio. Use containment,
not crop, distortion, text overlays, gradients over the image, blur, or tilt.
Caption and actions live outside the image. Clicking its enclosing button opens
detail/immersive state; do not add an image-obscuring play icon.

ART-02: fixture artwork keys describe **planned original synthetic covers**. P0-C
ships no artwork files. P0 must create original assets, mark their provenance,
and resolve every key. No copied album art or generative imitation of the supplied
covers. The missing-art fixture MUST show a same-size neutral frame with the track
and artist in text. Broken assets must not collapse layout.

ART-03: size images explicitly; load hero first, lazy-load below-fold covers.
Provide a named button and avoid duplicate spoken image/caption text. Artwork is
never the only way to identify or open a track. Natural scroll, no scroll snapping.

## 5. Presence, progress, and freshness

The committed fixture clock is fixed at `2026-09-11T20:00:00.000Z`, display zone UTC,
locale `en-GB`. Initial render and screenshots MUST NOT depend on the machine's
clock, local timezone, randomness, or browser storage. Explicitly starting a demo
scenario may advance its presentation clock; resetting restores the fixture.

| Scenario state | Visible copy                     | Artwork / progress behavior                                          |
| -------------- | -------------------------------- | -------------------------------------------------------------------- |
| playing        | Playing in demo                  | Track shown; locally advancing presentation progress                 |
| paused         | Paused in demo                   | Same track; progress frozen                                          |
| stale          | Last observed in demo — not live | Last known track; progress frozen at stored value                    |
| quiet          | Quiet mode — presence hidden     | No track, art, progress, observation time, or title in DOM/a11y tree |
| empty          | Nothing playing in this demo     | Neutral frame; no stale prior track                                  |
| loading        | Loading demo state               | Static placeholder and one polite status message                     |
| error          | Demo state unavailable           | Neutral frame; explicit Retry demo action, no automatic loop         |

PRES-01: no real LIVE badge in P0. Even animated demo playback remains labelled demo.
Scenario controls are labelled **Preview states**, tucked into ABOUT; they cannot
change an account or make real privacy promises.

PRES-02: on a new snapshot, anchor progress to the snapshot's `progressMs` and a
local monotonic time. Do NOT add elapsed time from a provider's last-state-change
timestamp. In demo playback, display = clamp(snapshotProgress + elapsed, 0,
duration). Paused/stale states add zero. Future real snapshots need separate
clock reconciliation; this is a local presentation rule, not provider truth.

PRES-03: fresh until elapsed since observation reaches 30,000ms. At that boundary,
freeze the last displayed value and mark stale. A supplied stale fixture instead
starts frozen at its stored progress. At duration, stop at duration and await an
explicit next snapshot; never fabricate a song change or completed-listen event.
Paused snapshots also become stale after the freshness limit.

PRES-04: replace the entire presence snapshot, not just track ID. Pause/seek/resume
can change while the track ID stays the same. On hidden-tab resume, reconcile
elapsed time and stale status before drawing; no background animation loop.

PRES-05: quiet hides only presence, not already-selected fictional public history.
Entering quiet closes ListeningMode and removes old presence content. Production
revocation and cache invalidation remain future requirements, not demo enforcement.

## 6. Scroll and time travel

TIME-01: NOW is a distinct button beside a native year range input. Years run from
the earliest recorded fixture event to the fixture year, integer step 1. Arrow keys
change one year; Home/End reach endpoints. The accessible label is **Explore year**
and value text says, for example, **2024 — recorded listening**. Touch and keyboard
receive the same functions as a pointer; no hover-only information.

TIME-02: choosing a year enters **PAST / YEAR** mode. Hero shows the latest recorded
listen in that year, labelled **From YEAR**, with no progress or currently-playing
claim. Trail shows up to 12 events from that year. Vault shows current fixture saved
records added on/before that year-end, labelled **Saved by YEAR — demo selection**;
this is NOT a reconstructed historical library. RETURNED is hidden in PAST; ON
REPEAT is hidden rather than reusing the current seven-day window.

TIME-03: choose a year with no events (2023) and show **No recorded listening for
2023 in this demo**. Do not jump to a nearby year, invent an era, or claim silence.
The sample history has gaps; the time control remains usable. Partial coverage is
visible next to the historical label. NOW restores the exact chosen presence
scenario and latest trail; it does not overwrite paused/quiet/error state.

TIME-04: sort events descending by `playedAt`; ties use ascending event ID (ASCII).
Repeated track IDs are separate listens. Only event ID deduplicates fixture events.
Grouping is UTC calendar day, not a rolling 24-hour interval. Today/Yesterday are
relative to fixture asOf, not Date.now(). Show the year explicitly for older dates.

TIME-05: ordinary scroll changes viewport, not selected year. Selection changes
content in place without programmatic scrolling or focus loss. It announces only
the final selection politely, not every animation frame. Do not conflate the
listening-position progress indicator with the year scrubber.

## 7. The Vault, detail, and memory

VAULT-01: unique saved-track records; default order savedAt descending, then trackId
ascending. Header count is the displayed saved selection, not play count. Covers
are equal-sized in V0; obsession-sized layouts are deferred. Clicking a cover opens
detail, not playback. Titles remain available to touch/keyboard users.

DETAIL-01: desktop uses a bounded dialog, mobile a full-width dialog with internal
scroll. Show square art, title, artist, album, **Saved in demo** date if saved, **Last
recorded listen in demo** if present, and one explicitly fictional note. Unsaved and
no-history are honest absent states, not inferred dates. Escape/Close return focus
to the opener and restore scroll position. No nested overlays. No note editor or
persistence in P0. Render notes as plain text, never interpreted HTML/Markdown.

DETAIL-02: no external provider URLs exist in fixtures; no clickable fake “Open in
Spotify” action. An explanatory **Provider link unavailable in demo** may appear.
Actual links, branding, and artwork permissions require P1 policy review.

MEM-01: RETURNED appears for the playing demo's current track if an earlier fixture
listen exists and the gap is at least 90 exact 24-hour days. Copy: **Previous recorded
listen: DATE · N days between these recorded observations (demo)**. Never **unheard
for N days**. Link to the cited previous event in detail; keep the partial-coverage
notice. Compare exact track IDs only; no cross-release equivalence claim.

MEM-02: ON REPEAT counts recorded events in the UTC window
`(asOf − 7 × 24h, asOf]`; the lower boundary is excluded. Do not include current
presence as a new play. Show at most 3 tracks, counts descending then trackId
ascending. Label **On repeat in the sample · recorded listens, last 7 days**.
Hide when there are no eligible events. This is fixture arithmetic, not permission
to analyze Spotify data in production.

LISTEN-01: activate the current artwork's **Open listening view** button only in
playing or paused NOW mode. Immersive view shows one large contained cover, title,
artist, state, progress, demo label, and Close; never controls playback or auto-enters
browser fullscreen. Escape closes, traps focus while open, and returns focus to the
opener. History selection closes it. Stale transition freezes/labels it; quiet,
loading, empty, or error closes and clears it. Reduced motion keeps all functions.

## 8. Motion and accessibility acceptance targets

- Target keyboard-complete operation, visible focus, named controls, semantic
  headings/landmarks, dialogs with focus containment/return, and no keyboard traps.
- Minimum interactive target 44 × 44 CSS px; mobile sticky control respects safe
  area and never obscures focused elements; document reserves its height.
- Contrast targets: 4.5:1 ordinary text, 3:1 large text/UI indicators. Verify in
  rendered P0, including errors, secondary text, and focus states.
- Ambient progress is read-only, not a slider. Do not announce every tick. Accessible
  text updates on deliberate snapshot/state change; time navigation is separately named.
- Default nonessential transitions 160–240ms opacity/translation ≤ 8px; no changing
  artwork geometry. With reduced motion, remove nonessential motion and smooth
  scroll; progress may update discretely once per second. No flashing/shimmer.
- At 320px, 390px, 768px, and 1440px, and at 200% zoom, inspect no clipped content,
  horizontal page scroll, lost close button, or inaccessible note text.
- These are acceptance targets, not a claim of accessibility certification.

## 9. Closed fixture shape and invariants

Companion: `fixture-v0.1.json`. It contains no functions, URLs, private records,
artwork binaries, runtime flags, or provider IDs. Extra keys are rejected by tests.
UI implementation may introduce a typed view-model derived from this contract;
this test harness is not a production input validator.

| Record   | Required fields / meaning                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------- |
| Root     | schemaVersion = playhead.p0.v1; demo; coverage; artwork; tracks; plays; saved; notes; scenarios; expected   |
| demo     | label (exact disclaimer), persona = The Listener, asOf (canonical UTC ISO), timeZone = UTC, locale = en-GB  |
| coverage | start, end, completeness = partial, gaps of start/end (half-open intervals)                                 |
| artwork  | key, provenance = synthetic-planned, brief (original design direction; not an existing cover)               |
| track    | id, title, artist, album, durationMs (positive safe integer), artworkKey (known key or null)                |
| play     | id (unique), trackId (known), playedAt (canonical UTC ISO within coverage, outside gaps)                    |
| saved    | trackId (unique/known), savedAt (not after asOf)                                                            |
| note     | id, trackId, text (plain, ≤ 280 characters), writtenAt (not after asOf), provenance = fictional             |
| scenario | id, state, trackId, observedAt, progressMs; active states require data, neutral states require nulls        |
| expected | recentPlayIds (latest 12); onRepeat [{trackId,count}]; returned {trackId,previousPlayId,gapDays}; emptyYear |

IDs are nonempty stable ASCII strings. Timestamps must round-trip through ISO UTC,
not merely parse loosely. No future events/observations, out-of-range progress,
unknown references, duplicate IDs, malformed dates, invalid states, or invented
coverage are accepted. Playing/paused observations are fresh at fixture asOf;
stale observations are ≥ 30 seconds old. At least one scenario of each state is
present. Notes cannot contain markup. Dataset is synthetic, coverage intentionally
partial. Arithmetic checks validate the expected examples, not real-world truth.

## 10. Acceptance matrix and deliverables

| ID    | Evidence required                                                                        | P0-C status            |
| ----- | ---------------------------------------------------------------------------------------- | ---------------------- |
| AC-01 | Frame sizes, component ownership, art and caption rules specified                        | Contract supplied      |
| AC-02 | Fixed-clock fixture and all 7 presence states validate                                   | Automated fixture test |
| AC-03 | Latest-12 order, equal-timestamp tie, repeat counts and RETURNED refs reconcile          | Automated fixture test |
| AC-04 | Unknown keys/IDs, impossible times, future observations, leaks into quiet state rejected | Negative fixture tests |
| AC-05 | Time travel/empty year, saved-by-year semantics, modal and keyboard behavior specified   | Contract supplied      |
| AC-06 | Build/type/format/path guard passes; no runtime/dependency change                        | G0 checks + diff       |
| AC-07 | Rendered desktop/tablet/mobile and reduced-motion review                                 | Deferred to P0 UI      |
| AC-08 | Browser tests: year/Now, dialog focus, pause/stale/quiet, missing art                    | Deferred to P0 UI      |
| AC-09 | Network inspection: no provider calls/audio/remote fonts in demo                         | Deferred to P0 UI      |
| AC-10 | Human judges art centrality, legibility, and sense of moving through a musical past      | Deferred to P0 UI      |

No screenshot or visual quality claim is justified by fixture tests. Visual assets
and fine layout decisions remain the bounded creative work of the next slice.

## 11. Handoff

P0-C review admits semantics, fixtures, and acceptance criteria, not rendered UX.
Next implementation slice: **P0 — Record Room, offline fixtures only**, beginning
with hero + trail + Vault, then time/detail/listening interactions from this contract.
No live provider integration or deployment without separate authority.

Source-of-truth split stays small: this versioned contract + fixture/tests in Git;
decisions/evidence and progress in the same two linked Notion pages. No third page.
