# P1 room v0.6 — alignment, archive palette and honest browsing

User review on 2026-09-12: cover, metadata and progress are visually disconnected;
About reads like setup instructions; Vault needs usable sorting and On repeat.

## This slice

- Normal Now puts the whole square artwork, centered song/artist/album metadata
  and progress on one shared central axis. No metadata in screen corners.
- Remove superseded Now layout rules before defining its single responsive layout.
  Large screens use available stage height; narrow/short screens allow natural
  scrolling. Display mode is an optional external-display variation.
- Warm black, parchment text and muted brass belong to PLAYHEAD's chrome. Provider
  artwork and Spotify attribution remain unmodified. No fabricated beat animation.
- About explains Presence, Memory and Identity, current connection/coverage, and
  private-session limits. Detailed connection steps and privacy remain accessible
  in labelled disclosures; the ordinary page does not lead with developer setup.
- Vault sorts the loaded page by saved date, artist or album; indexes sort A–Z.
  Exact artist credits and artist+album grouping preserve prior identity boundaries.
- On repeat is an explicitly user-curated, temporary selection of loaded saved
  songs. It is not Spotify's On Repeat playlist, inferred repeats or play counts.
  Selection clears when the collection unmounts, expires, refreshes or changes page,
  including tab/Quiet/disconnect clearing. No persistence or Spotify write occurs.

## Data and limits

Current projection: track title, credited artists, album name, artwork URL, track
URL, duration; current playback position/state/observation timestamp; saved_at or
recent played_at. No genres, canonical album/artist IDs, lifetime counts or database.
Saved pages contain up to 50 tracks; local browsing renders at most 20 cards.
Public sharing, cross-page storage, genre inference and automatic repeat analytics
are out of scope. Spotify policy III.13 prohibits derived listening metrics; a later
analytics contract needs a supported source/use case, not a workaround.

References checked: [policy](https://developer.spotify.com/policy),
[saved tracks](https://developer.spotify.com/documentation/web-api/reference/get-users-saved-tracks),
[recent tracks](https://developer.spotify.com/documentation/web-api/reference/get-recently-played).

## Verification

Test sorting determinism, source immutability, ties, collisions and curated selection
without inferred plays. About server render must separate product, setup and privacy.
Run full npm run verify. Attempt browser verification through the supported browser;
report access failures explicitly and never substitute CI for rendered acceptance.
