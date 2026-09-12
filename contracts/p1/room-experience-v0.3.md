# P1-C — Focus, time and the collection

12 September 2026. User-authorized interface revision over P1-B; candidate until
browser review. The user confirmed real collection display and both scrolling
layouts, then requested stronger time orientation, Vault detail and a focused Now.

## Deliverable

- Now: a large, whole cover on black, compact metadata and a Focus toggle with a
  visible exit and Escape support. Spotify attribution and privacy controls remain
  reachable. A quiet presence pulse indicates fresh playing state, not audio beats.
- Record information uses only the existing projected album, artist and duration.
  No fabricated biography, trivia, play count or historical claim.
- Journey: a horizontal record-position scrubber with real date markers; a sticky
  vertical rail in Stack with current day/time, position and date jumps. Native
  scrolling updates selection. No wheel interception or extra vertical scroll box.
- Vault: numbered drawers, saved-date labels and an explicit Inspect record action
  opening a keyboard-dismissable detail dialog. Drawers are temporary views of
  Spotify Liked Songs, not permanent storage or ownership of recordings.
- Display at most 20 records in a drawer. Existing API pages contain up to 50;
  drawer changes use those already loaded records without another API request.
- Empty/single-item pages, identical dates, unavailable covers, narrow layouts and
  reduced motion have explicit fallbacks. Date labels are UTC and source-specific.

## Bounds

No new dependencies, scopes, provider calls, retention, metrics, AI facts, imports,
audio, playback controls, public access, merge or deployment. Existing cache,
cooldowns, expiry and fail-closed guards remain authoritative. No hydration-warning
suppression: the reported crxemulator attributes originate in an extension stack.

## Verification

Focused navigation boundary/SSR tests, existing provider tests, full npm run verify;
attempt browser acceptance and state access limitations. Manual checks cover range
endpoints, drawer boundaries, scroll/selection agreement, both layouts, dialog
focus/Escape, Focus exit, mobile/zoom, stale/Quiet state and no added API requests
when using presentation controls.

References checked 12 September 2026:

- https://developer.spotify.com/documentation/design — whole linked artwork,
  attribution, rounded corners, maximum 20 items per displayed content set.
- https://react.dev/reference/react-dom/client/hydrateRoot — identical initial
  markup; do not use suppression to conceal an unexplained mismatch.

## Later ideas, not implemented

Personal liner notes; eras named by the listener; sourced artist/record stories;
revisiting an imported date. Each needs its own source, retention and verification
boundary. A recent API page cannot supply a lifetime musical history.
