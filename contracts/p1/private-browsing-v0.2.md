# P1-B — Private browsing and artwork-first room

Authority: user confirmed first live playback on 12 September 2026 (reported 2–3s
discovery and less than 1s perceived progress difference), then requested immersive
Now, frictionless historical browsing and actual account data. This is observed
user feedback, not a measured latency guarantee or full acceptance.

## Scope and supersession

Extend P1-A's local, single-process, ephemeral session with optional read access to
recent tracks and saved tracks. The explicit Connect collection form requests
`user-read-currently-playing user-read-recently-played user-library-read` using the
existing PKCE/state flow. Basic Connect still requests only current playback.
Returned scopes are compared as sets against the transaction's requested set.
This supersedes P1-A's current-track-only boundary only for these direct displays.

No audio/control/write scopes, database, refresh-token retention, public profile,
derived repeat/return metrics, historical completeness claims or deployment.
Provider responses and personal screenshots never enter code, AI tools or logs.

## Source and retention contract

- GET /api/spotify/recent: latest available page, at most 50 tracks. No assertion
  that this is a complete day, year or lifetime. No automatic historical crawl.
- GET /api/spotify/vault?offset=N: 50 saved tracks per page; offset must be an
  integer multiple of 50 in [0, 1000000]. Next offset is calculated from validated
  provider pagination; never fetch arbitrary provider-supplied URLs. Pages can
  shift if the library changes while browsing; manual refresh re-reads it.
- Each item contains only the existing LiveTrack display fields plus the supplied
  played-at or saved-at timestamp. No profile/device/context/country/IP/raw data.
- One cached page per kind per session, 60-second refresh interval, one collection
  request in flight per session, three-second minimum between collection reads.
  No prefetch, background collection polling or automatic page traversal.
- Shared process budget: at most 20 Web API request starts per rolling 60 seconds.
  Presence keeps its existing minimum 15s playing / 60s paused-empty interval.
  All endpoints honor the same provider Retry-After pause. The local budget is a
  self-imposed guard, not Spotify's quota and not a guarantee against rate limits.
- Quiet/disconnect/expiry abort collection reads, clear cached pages and invalidate
  in-flight results. Browser hides collection data when hidden, on failed controls,
  cross-tab invalidation, expiry or loss of connection. No persistence to disk.

## Experience

Live room has Now / Journey / Vault / About navigation, compact text, whole large
artwork and an explicit fullscreen action. Fullscreen failures remain recoverable;
Escape uses the browser's normal exit. No crop, overlay, blur or distortion of art.
Collection shelf controls and Stack/Shelf choice are visible. One vertical scroll
surface; native horizontal shelf scroll; no wheel hijacking. Reduced motion removes
transitions and stack overlap. Live collection timestamps are exact UTC labels.
The fictional demo Journey opens in All history + Stack, with year jump markers and
always-visible month/day controls. Real and fictional data never mix.

## Reviewed sources and remaining history work

- [Recent tracks](https://developer.spotify.com/documentation/web-api/reference/get-recently-played)
- [Saved tracks](https://developer.spotify.com/documentation/web-api/reference/get-users-saved-tracks)
- [Rate limits](https://developer.spotify.com/documentation/web-api/concepts/rate-limits)
- [Developer policy](https://developer.spotify.com/policy): direct display only;
  no derived listenership metrics, user profiles or model ingestion.
- [Extended streaming history](https://support.spotify.com/us/article/understanding-your-data/):
  lifetime export is the next input for older years. Its stream timestamp describes
  stream end, not necessarily the API's play timestamp. An import path needs its own
  validated schema, source/coverage labels, private-session exclusion, deletion and
  persistence decision. An export is not an exemption from provider restrictions.

## Verification

Test scope binding/order, sanitized malformed pages, pagination validation,
cache/coalescing/budget/429 behavior, and Quiet/disconnect/expiry races using only
synthetic data. Full verify before publication. Real recent/library consent and
rendered desktop/mobile/fullscreen/navigation acceptance remain separate user tests.
