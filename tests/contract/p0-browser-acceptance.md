# P0 browser acceptance — pending

The implementation has deterministic selector and server-rendering tests. Those
tests do not execute effects, browser layout, focus, media queries, or hydration.
Cloud Browser rejected the local preview with `net::ERR_BLOCKED_BY_CLIENT` on
2026-09-12. No screenshots or browser-pass claims are available at this checkpoint.
Keep the implementation PR draft until this gate is executed in a working browser.

Run `npm ci`, `npm run build`, then `npm start`. Open `http://localhost:3000`.
Use a production build so dev-server traffic is not confused with product traffic.

## First preview on Windows

Use PowerShell in a parent folder where you keep projects. Node must report v24.x;
Git must be installed and able to access your private repository. This fresh clone
leaves existing checkouts alone. If the destination already exists, choose another
empty folder name rather than deleting or overwriting it.

```powershell
node --version
git clone --branch feature/p0-record-room-v0-1 --single-branch https://github.com/ShashankDongre/playhead.git playhead-p0-review
if ($LASTEXITCODE -ne 0) { throw "Clone failed; stop here." }
Set-Location playhead-p0-review
git rev-parse HEAD
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw "Install failed; stop here." }
npm.cmd run verify
if ($LASTEXITCODE -ne 0) { throw "Verification failed; stop here." }
npm.cmd start -- --hostname 127.0.0.1
```

Leave that terminal open, then open `http://127.0.0.1:3000` in Chrome. Stop the
server later with Ctrl+C. The loopback bind keeps this preview on your machine.
The `.cmd` suffix avoids PowerShell selecting npm's script shim; no execution-policy
change is needed. If authentication fails, sign in using your normal GitHub/Git
credential flow; never paste tokens into a command or this chat.

Start with five visible checks: year **2023**, **2024**, **NOW**; open a Vault record
and press Escape; choose **quiet** in ABOUT → Preview states. Send the printed
commit SHA plus a desktop screenshot, a 390px-wide screenshot, and any console
errors. This is the first review pass; the complete gate below remains required.

## Complete acceptance gate

1. At 1440×900, 768×1024, 390×844, 320px width, and 200% browser zoom, inspect the
   hero, trail, Vault, and dialogs. No horizontal document scrolling, clipped text,
   cropped covers, or obscured focus. Vault columns: 5 / 3 / 2. Hero: 420 / 360 /
   at most 350px. Save desktop and mobile screenshots with observed dimensions.
2. Tab from the skip link through navigation, hero, and year control. Use Home,
   ArrowRight, ArrowLeft, End on Explore year. 2023 shows no recorded listening;
   2024 shows Glass Harbour without progress, one recorded listen, and two saved
   records. NOW restores the selected presence scenario and 12 recent events.
   Ordinary scrolling never changes the selected year or steals focus.
   Also press End directly from NOW (thumb already at 2026) and click/release the
   2026 endpoint: both must explicitly enter historical 2026 mode. Home must select
   2022 even when the thumb already sits at 2022. No endpoint requires a detour.
3. In ABOUT → Preview states, exercise all seven options. Restart selected demo
   resets the snapshot. Playing advances from 0:12; at 30 seconds it freezes at
   0:42 and says not live. Paused stays at 1:04 and becomes stale at 30 seconds.
   Supplied stale starts/stays at 0:44. Error has an explicit working Retry demo.
4. While playing, open Listening view; verify contained cover, demo label,
   progress, and Close with no playback buttons. Tab/Shift+Tab stay in the dialog;
   Escape/Close restore focus and document scroll. Repeat closing after it becomes
   stale: its removed opener must fall back to the room heading. Test background
   tab/resume after 30 seconds; no continued live claim or invented next track.
   Check pointer and keyboard openers separately; each must regain focus on Close.
5. Quiet/empty/loading/error clear the presence cover/title/time/progress. Quiet
   does not erase fictional historical records. In PAST mode, changing the preview
   scenario preserves selected history; NOW then shows the new scenario.
6. Open records from trail/Vault/RETURNED. Check saved dates, unsaved Blue Hour
   Arcade, never-recorded A Room Kept Open, and the fictional Glass Harbour note.
   RETURNED cites play-002 and 730 days, not an unheard claim. No nested dialogs.
   On repeat: Night Windows 4, Ember Atlas 3, Blue Hour Arcade 1.
7. Confirm missing art for Untitled Morning does not collapse or clip. Block one
   local SVG in developer tools to exercise the broken-image fallback as well.
8. Emulate reduced motion: no smooth scroll/nonessential transitions; progress
   updates discretely. Verify focus visibility, control target sizes and contrast.
   Check screen-reader labels/status changes without tick-by-tick announcements.
9. Inspect console and Network through these interactions: no hydration errors,
   provider/API calls, audio/video, external fonts or artwork. Static same-origin
   Next assets and six local SVGs are expected. No production security claim.

Record observed browser/version, viewport, commands, screenshots, failures/fixes,
and exact tested source SHA in the PR. Human visual review of artwork centrality
and the feeling of moving through a musical past remains a separate judgment.
