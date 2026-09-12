# P1-A — Private local presence pilot

Status: implementation contract, 12 September 2026. User requested backend and real
Spotify testing. This slice is a local, single-process, ephemeral Now Playing
companion. It is not the public profile or historical ledger. P0 remains fictional.

## Delivery and boundary

- `/live`: separate private connection and current-track room; no real data enters
  Journey, Vault, Returned, On Repeat, notes, fixture files, or evidence logs.
- Server-only PKCE S256 authorization, scope `user-read-currently-playing` only.
  No client secret, playback control, recently-played/library access or SDK.
- Explicit opt-in `PLAYHEAD_LOCAL_SPOTIFY=1`, valid `SPOTIFY_CLIENT_ID`, fixed origin
  `http://127.0.0.1:3000`. Bind the server to that loopback address. No deployment,
  tunneling, LAN sharing, reverse proxy, serverless/multiple processes, public URL,
  commercial use or claim of Spotify approval in this slice.
- Opaque random HttpOnly SameSite=Lax cookies. Same-origin POST starts/replaces a
  connection, toggles Quiet, or disconnects. Exact Host and Origin checks; GET
  rejects cross-site fetches except the OAuth redirect. These are local safeguards,
  not production owner authentication. Local software/admins remain trusted.
- `/live` uses `Referrer-Policy: same-origin` so native local form submissions
  retain their Origin. API responses, including OAuth redirects/callbacks, use
  `no-referrer`. Missing, null and foreign POST origins remain rejected. Setting
  `no-referrer` on the form page itself breaks this flow by producing `Origin: null`.
- One-shot state plus cookie-bound PKCE verifier expires after 10 minutes. Session
  ID rotates after successful exchange. Unknown state, expired transactions,
  replay, missing permission or malformed token fail closed. Provider errors are
  converted to fixed messages; payloads and credentials are never logged.
- Access token lives in bounded process memory until token expiry, at most one
  hour. Refresh token is discarded. No token, secret, code, device, profile,
  private-session flag, raw response, or source timestamp reaches the client DTO.
- No personal data on disk or in a database. Disconnect deletes credentials and
  cached projection, cancels requests, clears cookies, and stops polling. Quiet
  clears the projection and cancels requests, while keeping the temporary session.
  In-flight work must never republish after either action. Other tabs reconcile
  immediately through BroadcastChannel where supported, otherwise next poll.

## Presence contract

Explicit projection: `state`, `track` (title, artist, album, artwork URL or null,
verified Spotify URL, durationMs), `progressMs`, `observedAt` (our request-start
clock), `retryAfterMs`. State: playing, paused, empty, quiet, disconnected,
unconfigured, restricted, rate-limited, error, unsupported. Neutral states carry
no track/progress. Unknown/private/ad/episode/local/malformed items are neutral.

Only `https://api.spotify.com/v1/me/player/currently-playing` is fetched after
consent. A session shares one in-flight fetch and cache across tabs. Minimum
15-second playing interval; paused/empty 60 seconds; unavailable 30 seconds;
429 honors Retry-After (including HTTP dates), using 60 seconds if missing.
There is no background poller or webhook. Browser polling stops when hidden.
The client estimates progress from the returned observation and a monotonic clock,
clamps at duration, freezes when paused, and clears stale content after 30 seconds
without a successful check (90 seconds for paused snapshots refreshed every 60). A song boundary never invents the next song or a play.

## Privacy and policy review

Before consent, `/live` explains read scope, ephemeral retention, no audio/history,
artwork requests to Spotify CDN, and how to disconnect/revoke in Spotify Apps.
No analytics, telemetry, AI ingestion, profile computation or history persistence.
The browser receives only current metadata needed to display this private room.
Spotify artwork remains whole and unaltered, attributed with the official full
logo and linked back to the track. Provider images may be browser-cached according
to Spotify's CDN; PLAYHEAD does not save them. No network requests from P0.

Reviewed official sources on 12 September 2026:

- [PKCE](https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow)
- [Redirect URI](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri): loopback literal allowed; localhost not allowed.
- [Current playback](https://developer.spotify.com/documentation/web-api/reference/get-the-users-currently-playing-track)
- [Rate limits](https://developer.spotify.com/documentation/web-api/concepts/rate-limits)
- [Quota modes](https://developer.spotify.com/documentation/web-api/concepts/quota-modes): developer owner Premium and user allowlist prerequisites.
- [Policy](https://developer.spotify.com/policy): privacy/disconnect requirements;
  derived metrics, profiles and AI ingestion restrictions. Private experimentation
  is not an exemption. Imports are not a policy bypass.
- [Design](https://developer.spotify.com/documentation/design): attribution, full
  artwork and link-back requirements.

This is a conservative engineering boundary, not legal certification. Wider use,
public presence, persistence, imports and historical analysis need a separate
review. Persistent OAuth needs encrypted token storage, owner auth, retention and
reliable disconnect across processes before it is admitted.

## Verification and live acceptance

Automated tests: PKCE/state/replay/expiry, host/origin checks, DTO allowlisting,
private/unsupported states, error mapping, deduplication/backoff, disconnect and
Quiet during requests. Full repository verify before publication. No live tokens,
listening metadata or screenshots in CI. Browser visual acceptance is distinct
from source tests; run the checklist in `tests/contract/p1-live-acceptance.md` with
the owner's real consent after configuring the local app.
