# P1 v0.7 — Immersive Now and Pulse

User direction, 2026-09-12: restore black/white/Spotify-green chrome, left-align
large artwork and song/artist/album, use the right side for a live Pulse, and make
normal Now fit one desktop viewport without requiring Display mode.

## Implemented boundary

- Now uses available viewport height, two desktop columns, and a left-aligned
  artwork/metadata composition. Header navigation stays compact; owner controls
  move out of ordinary Now into About. Footer is absent on Now.
- Target desktop acceptance: 1280x720, 1366x768 and 1920x1080 at 100% zoom, no
  vertical or horizontal scrolling. Small screens reflow; extreme short/zoomed
  windows retain access through natural scrolling rather than clipping controls.
- Restore neutral black surfaces, white type and green PLAYHEAD accents. No retro
  serif or brass. Provider artwork/attribution remain intact.
- Pulse starts with estimated remaining playback time from the existing allowlisted
  snapshot. Its observation signal runs once per fresh snapshot; it is not an audio
  beat or sound analysis. Pause freezes progress; stale/quiet/error removes the value.
- Pulse makes no extra provider calls and stores no new data. Now and Pulse share
  the same playback snapshot and freshness rules. No fake user-history claims.
- This is still the private loopback /live pilot. shashank.music is a future public
  destination, not a deployment or authorization to expose private owner routes.

## Personal universe: future boundary, not new infrastructure

Keep three concepts separate: transient presence, durable user-owned curation,
and an explicit public projection. A future Pulse fact needs a source, subject
(song/artist identity), observation/event time, coverage, visibility and expiry.
Unavailable facts render nothing. Persist user notes/picks only with deletion and
retention controls. Do not infer lifetime counts from a limited recent window.

Existing single-process memory caching is sufficient for this pilot. A shared cache
such as Redis becomes relevant if multiple workers need one shared live snapshot,
request coalescing and a shared provider backoff. It is not the durable archive.
Choose storage/hosting only after the supported data model and actual workload are
known; no infrastructure purchase, Redis dependency or deployment in this slice.

## Verification

Cover remaining-time clamp, pause, missing progress, stale thresholds, and all
non-playback states. Verify Pulse server rendering and reduced-motion styles.
Run npm run verify and CI. Browser layout acceptance is separate evidence; never
claim a rendered PASS when supported browser access is blocked.
