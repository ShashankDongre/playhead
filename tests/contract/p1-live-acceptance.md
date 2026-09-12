# Private live acceptance — P1-A observed, P1-B pending

The user confirmed initial consent and current-track display on 12 September 2026:
reported 2–3s discovery and less than 1s perceived progress difference. This is
user-observed feedback, not a measured guarantee. Full interaction acceptance and
P1-B collection consent remain pending. Do not mark those gates passed from unit tests. Never share tokens, OAuth callback URLs, Network exports,
private listening screenshots or `.env.local` in the PR/chat/Notion.

## Setup on the existing Windows preview

Stop the running server with Ctrl+C, pull the feature branch using the P0 update
procedure, and keep Node 24. Dependencies are unchanged.

1. In the [Spotify developer dashboard](https://developer.spotify.com/dashboard),
   create your PLAYHEAD app, select Web API and add your Spotify account to User
   Management. The app owner needs Premium; Development Mode allows up to five
   authorized users under the current rules.
2. Register exactly `http://127.0.0.1:3000/api/spotify/callback`. Do not substitute
   `localhost`, HTTPS, another port or a trailing slash.
3. Copy the app's **Client ID**. No Client Secret is required or requested.
4. Run the following. It refuses to overwrite an existing environment file; if one
   exists, edit only these two values yourself, preserving other settings.

```powershell
& {
    $ErrorActionPreference = "Stop"
    Set-Location "$env:USERPROFILE\playhead-preview"
    if (Test-Path .env.local) { throw ".env.local exists. Edit it instead of overwriting." }
    $playheadClientId = Read-Host "Spotify app Client ID (not Client Secret)"
    if ($playheadClientId -notmatch '^[a-fA-F0-9]{32}$') { throw "Expected a 32-character Client ID." }
    @("PLAYHEAD_LOCAL_SPOTIFY=1", "SPOTIFY_CLIENT_ID=$playheadClientId") | Set-Content -Encoding ascii .env.local
    npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
}
```

5. Open `http://127.0.0.1:3000/live`. Read the privacy/setup section, click Connect
   Spotify, and approve only current-playback access. Rejection returns a clear
   failure message. Successful consent returns to the private room.

The server must stay on loopback, one process, no tunnel/LAN sharing/deployment.
Sessions expire at token expiry, at most one hour; refresh tokens are discarded.
Server restart requires reconnecting. This is intentional for the first pilot.

## First live session (10 minutes)

- From `/live`, click Connect in an extension-free browser session. Expect a POST
  to `/api/spotify/connect`, then a 303 redirect to Spotify consent. The POST Origin
  must be `http://127.0.0.1:3000`. Do not open the API URL directly to start login.

- Play a normal track in Spotify. Within the next check (~15 seconds while playing),
  verify full artwork, artist/album/title, official logo/link, and progress. No audio
  comes from PLAYHEAD. A paused/empty previous state can take up to 60 seconds.
- Skip twice, then seek within the same track. PLAYHEAD reconciles on a later check;
  it never invents a next song at the progress endpoint. Browser frames produce no
  upstream requests. Request timestamps must not double-count song elapsed time.
- Pause and resume: progress freezes on the observed pause; resume is discovered
  within the paused polling interval. Hide/return to the tab; polling stops while
  hidden and a new check occurs on return. Stale playing art clears after 30 seconds
  without fresh evidence (90 seconds for paused), never claiming it is live.
- Open a second `/live` tab: tabs share the same server session and upstream cache.
  Quiet clears both displays (immediate invalidation via BroadcastChannel where
  supported), stops provider checks, and preserves the temporary connection.
  Resume remains read-only. Without BroadcastChannel, other tabs clear next poll.
- Disconnect during playback and while a check is pending. Both tabs clear, an
  old response cannot restore art, and `/api/spotify/now` reports disconnected.
  Refresh must not reconnect silently. Also try the Spotify Apps revocation link.
- Start connect then deny; retry. Wrong/missing state and replay cannot establish a
  session. App allowlist denial shows restricted; no successful login claim.
- Stop/restart the server: old cookies confer no authority. Connect again explicitly.
- Confirm the browser receives no access/refresh token, device/profile/raw payload;
  cookies are opaque HttpOnly SameSite=Lax. Do not copy response dumps into evidence.
- P0 Now/Journey/Vault remain labelled fictional; provider data never enters their
  counts, history or notes. No artwork/title is logged in server output.

Synthetic coverage exercises 204, 401, 403, 429/Retry-After, malformed and unsupported
items, expiry, PKCE replay, concurrent reads, and disconnect/Quiet races. Do not
provoke actual rate limiting as a live test. Track the actual observed latency and
interaction failures with redacted descriptions, browser version, viewport and SHA.

## Handoff

### Troubleshooting connection before consent

- `unconfigured` with a disabled Connect button: check the two local environment
  values above and restart the server. Never post the environment file.
- `restricted` at `/api/spotify/connect` before Spotify opens: update the feature
  branch, restart the server and reload `/live`. Earlier builds incorrectly sent
  `Referrer-Policy: no-referrer` on the form page, making browser form POSTs carry
  `Origin: null`. The corrected page uses `same-origin`; the server still rejects
  null/missing/foreign origins. See [browser behavior](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy#effect_on_the_origin_header).
- A hydration warning showing `crxemulator` attributes and a `chrome-extension://`
  stack points to an extension modifying the root HTML. Retry in Chrome Guest or
  disable that extension and reload. Do not add those attributes to the app or
  suppress hydration warnings. This warning is separate from OAuth rejection.
- If Connect still fails, report only the local route, HTTP status, state and
  whether Spotify consent opened. Never share callback query strings or cookies.

Report only: tested SHA, browser/viewport, consent success/failure, display and
pause/skip/seek behavior, Quiet/Disconnect results, and rough latency. Historical
storage, encrypted refresh tokens and public authentication are a separate slice.

## P1-B collection and immersion acceptance

1. Pull and restart using the existing Windows procedure; no dependency changes.
   Open /live and connect again (restarts erase the temporary session).
2. Verify Now has larger whole artwork and compact linked text without permanent
   underlining. Open Fullscreen; Escape restores the browser. Test a short laptop
   viewport, 390px mobile and 200% zoom: controls remain reachable via one scroller.
3. Choose Journey → Connect collection. Consent should add read access to recent
   listening and saved tracks only. The server still cannot control playback.
   Returning from consent opens Now; choose Journey or Vault again.
4. Journey displays up to 50 recent entries with UTC timestamps. It is not a complete
   day or lifetime archive. Shelf/Stack controls and horizontal arrows are visible.
   Vault has 50 saved tracks per page, separate saved dates, and next/previous pages.
   Unavailable/local/invalid items can be absent; page length is not a play count.
5. Switch views with mouse and arrow/Home/End keys. Each view starts at its top;
   its layout and Vault page selection survive switching while connected. Data is
   revalidated from the server cache. No stale response should populate another page.
6. Collection refresh is manual, cached for 60 seconds; each new page is paced by
   at least three seconds. A waiting/rate-limit state delays refresh. No background
   page crawl. Display snapshots clear after two minutes or leaving the foreground.
7. Quiet, Disconnect, server restart and session expiry must clear both current art
   and collection pages, including another open tab. Failed controls hide data.
8. In the separate fictional demo, Journey opens All history + Stack across 2022–2026;
   jump to a year, use the visible month/day controls, then choose Shelf. Empty
   periods remain gaps. Repeat with reduced motion and keyboard-only navigation.
9. Request Extended Streaming History in Spotify account privacy settings for the
   older years. Import is not implemented here; do not send the archive in chat.

Synthetic tests cover the process-wide 20-starts/minute budget, shared provider
Retry-After, page cache/coalescing, scope binding, sanitization, pagination and
in-flight invalidation. This does not guarantee Spotify will never rate-limit us.

## P1-C focus and time acceptance

User confirmed real Now, recent and saved records, and both native scrolling
layouts on P1-B. The following are new candidate checks, not yet browser-certified.

- On Now, activate Focus: header/footer disappear, whole artwork grows, Quiet and
  Disconnect remain reachable. Exit focus and Escape restore the normal controls.
  If already in browser fullscreen, Escape may also exit browser fullscreen.
- Open On this record: album, artist and duration match Spotify, with no invented
  trivia or plays. Change tracks: expanded information resets to the new record.
- Quiet/stale/disconnect remove the artwork and information, and leave Focus.
- Journey: scroll Shelf and Stack. Date and record position follow the visible
  cards. Drag either range to first/last and across 20/21, 40/41 boundaries.
  The horizontal ruler stays accessible at the top in Stack. Date jumps, previous
  and next record work. Switch layout and verify the selected record stays visible.
- Vault: inspect a record, Tab within the dialog, Escape/Close and verify focus
  returns to Inspect record. Expiry, hidden tab and Quiet must also remove dialogs.
  Saved dates are clearly distinct from played dates.
- Drawer changes show at most 20 records, including a short final drawer. The API
  page controls remain separate; library changes can shift subsequent pages.
- Network: scrubbing, layout switching, Focus, details and drawers must not send
  new collection requests. Existing Now polling continues independently.
- Test 1920x1080, 1366x768, 390px, 200% zoom, reduced motion and missing artwork.
  No clipped controls, accidental document scrolling or keyboard traps.
- The crxemulator warning: in chrome://extensions enable Developer mode to locate
  ID bekkpoinfafbjglppgdobfdeckghdhlo, disable that extension and reload /live.
  If any hydration warning remains without it, capture the new diff. Do not add
  suppressHydrationWarning to conceal an unexplained mismatch.

## Baseline v0.4 correction — supersedes P1-C visual expectations

The user rejected P1-C's visually identical Journey/Vault and control-heavy layout.
Merge authorization is explicit; browser acceptance remains separate from that merge.

- [ ] Normal desktop Now: whole cover, title, artist, progress and attribution are
      visible together without scrolling at 1440×900 and 1366×768. Opening record
      information should not push the artwork out of view. Long titles remain readable.
- [ ] Display mode: optional for an external screen; Escape returns navigation and
      focus. This mode is not required to get the normal immersive layout.
- [ ] Journey Timeline: only the vertical time axis is present, with full month/year
      heading and dated milestones. Newer is above older. Scroll and milestone
      selection remain synchronized; first/last and 20/21/40/41 are reachable.
- [ ] Journey Covers: only the horizontal time axis is present, from oldest at left
      to newest at right. Keyboard arrows cross actual events, Home selects oldest,
      End selects newest. Same-time events remain reachable by record arrows.
- [ ] A same-day recent window shows its actual day/times, not fabricated January
      or multi-year data. Synthetic January/year-boundary tests cover longer windows.
- [ ] Vault: cover wall, saved-record details, no time slider, milestones or layout
      toggle. Local previous/next covers traverse the loaded page; provider page
      navigation still reaches later Liked Songs subject to existing backoff.
- [ ] Record details: Escape/Close restores opener focus; Quiet/disconnect/expiry
      removes it. Missing artwork has a readable fallback.
- [ ] At 390px and 200% zoom, content remains reachable with natural scrolling.
      Reduced motion removes sticky-card motion; both orientations remain usable.
- [ ] No new provider requests from time controls, local saved-cover pagination,
      inspection or Display mode. Existing privacy/rate acceptance above still applies.

Cloud Browser retry for the running local server returned ERR_BLOCKED_BY_CLIENT.
No rendered verification is claimed for this correction. User screenshots document
regressions in P1-C; they do not certify this new version.

## v0.5 small Vault correction

Supersedes prior On this record acceptance: the disclosure is removed from Now.

- [ ] Now: cover, title and progress fit normal desktop; no On this record control.
- [ ] Vault opens Artists; Albums separates same-title albums with different credits.
- [ ] Open a group, inspect a song, close with Escape; correct song and focus return.
- [ ] Back/mode changes reset cover pagination; All songs preserves loaded source order.
- [ ] Loaded-page label stays visible; provider page changes reset the local index.
- [ ] Keyboard and narrow viewport: all browse buttons and cards remain reachable.
- [ ] Quiet/disconnect/tab changes clear snapshots as before; no extra provider requests.

Rendered checks remain pending where Cloud Browser blocks localhost access.

## v0.6 — Normal Now, About and Vault sorting

- [ ] Normal desktop at 1920×1080 and 1366×768: artwork, title/artist/album and
      progress share a center line; no detached corner text or sideways overflow.
- [ ] At 390×844 and short windows, cover stays square and every label/control can
      be reached by natural scrolling. Display mode exits with Escape.
- [ ] Artwork failure and long artist/title/album text remain readable; Spotify
      attribution remains visible. PLAYHEAD chrome uses parchment/brass on warm black.
- [ ] About presents product → connection status → coverage/setup/privacy disclosures.
      Open each using keyboard; check disconnected and connected status text.
- [ ] Vault Artists/Albums indexes are A–Z; All songs and group views support
      Recently saved, Artist A–Z and Album A–Z, limited to the loaded page.
- [ ] Mark two songs On repeat, view the shelf, remove one and inspect the other.
      No selection exists until explicitly marked; no play counts are shown.
- [ ] Leaving Vault, changing/refreshing the provider page, snapshot expiry, Quiet
      and Disconnect clear the temporary selection. Sorting and mode switching do not.
- [ ] No extra provider calls occur when sorting, grouping or marking On repeat.

Supported Cloud Browser navigation was attempted against the running local server
on 2026-09-12 and returned ERR_BLOCKED_BY_CLIENT. Rendered acceptance remains pending.

## v0.7 — One-screen Now and Pulse

- [ ] Desktop at 1280×720, 1366×768 and 1920×1080, 100% zoom: no Now scrolling;
      complete artwork and left-aligned title/artist/album; Pulse on the right.
- [ ] Footer and owner toolbar are absent from normal Now. About exposes Quiet,
      Disconnect and optional Display mode; Escape returns focus to Now navigation.
- [ ] Long title/credits preserve layout; full values remain accessible in DOM and
      hover titles. Provider artwork is whole and unchanged, attribution visible.
- [ ] Pulse countdown closely matches the same progress snapshot, freezes on pause,
      and disappears on stale/Quiet/disconnect. Fresh signal is not an audio beat.
- [ ] Narrow view reflows Pulse below metadata. Short/zoomed windows allow access
      through scrolling; no nested scroll area in artist text.
- [ ] Reduced motion disables the snapshot signal. No extra network request is
      produced by Pulse or its one-second display updates.

Cloud Browser localhost access remains blocked in this environment; these rendered
checks must not be represented as passed based on unit or HTTP tests.

## PLAYHEAD v0.1 admission and cleanup

The user accepted the normal Live composition from PR #6 on 12 September 2026
with a desktop screenshot. This is human visual acceptance of that normal Now
view. The other viewport/keyboard checks above are not implied to have passed.
All earlier Display mode checks are superseded: the feature has been removed.
Native Fullscreen and record inspector Escape handling remain.

- [ ] About has Quiet/Disconnect but no Display mode toggle; Now retains its
      accepted layout and the native Fullscreen button.
- [ ] Journey bottom: compact Newer/range/Older navigation, correct disabled ends,
      and range matching the current group of loaded records in Shelf and Stack.
- [ ] Coverage disclosure starts closed; mouse or keyboard opens it. It explains
      the recent-window limit without promising an archive import or linking to demo.
- [ ] At narrow widths the range wraps below the buttons without horizontal overflow.
- [ ] Empty Journey remains understandable and does not display a fictitious range.

Automated tests cover navigation bounds and server rendering. The changed footer's
rendered/interactive acceptance remains pending while browser localhost access is blocked.
