# P0 v0.3 browser acceptance — pending

The user reviewed v0.2 positively and supplied Windows screenshots demonstrating
competing scroll areas and clipped Now actions. v0.3 responds to that evidence;
those screenshots do not verify the revised behavior.

Selector and server-rendering tests do not execute effects, layout, focus, media
queries, or hydration. Cloud Browser again rejected localhost with
`net::ERR_BLOCKED_BY_CLIENT` on 2026-09-12. Keep PR #3 draft until the revised
browser gate below is executed. Contracts: `contracts/p0/experience-v0.2.md` and `experience-v0.3.md`.

## Update the existing Windows preview

Press Ctrl+C in the terminal running Next.js. Use the existing clone; no reinstall
is needed because dependency manifests are unchanged. Pull is fast-forward-only;
stop on a conflict instead of discarding local changes. Next dev can append its own
instructions to AGENTS.md; this update does not change that file.

```powershell
& {
    $ErrorActionPreference = "Stop"
    Set-Location "$env:USERPROFILE\playhead-preview"
    $branch = git branch --show-current
    if ($branch -ne "feature/p0-record-room-v0-1") { throw "Unexpected branch: $branch" }
    git pull --ff-only origin feature/p0-record-room-v0-1
    if ($LASTEXITCODE -ne 0) { throw "Pull failed; stop and share the output." }
    git rev-parse HEAD
    npm.cmd run dev -- --hostname 127.0.0.1
}
```

Open `http://127.0.0.1:3000` and refresh. Keep the terminal running.
For formal acceptance, stop dev and run `npm.cmd run verify`, check exit code, then
`npm.cmd start -- --hostname 127.0.0.1`. Production avoids dev-only network traffic.
Node 24 is required. No environment variables, provider login, execution-policy
change, or token copying is needed.

## Five-minute visual review

1. **Now:** centered artwork directly on landing, black surroundings, current-record
   dock at the bottom. No long intro or rows. Open Focus view and close with Escape.
2. **Journey:** scroll the covers horizontally or use the arrow buttons. Select
   All history, then Stack. Scroll into older records; watch the date/position rail.
3. **Time:** open “Explore a month or day”, then select September 2024 (Glass Harbour), September 2023 (a gap), or exact
   date 10 September 2026 (six records). Returning to Recent gives twelve records.
4. **Vault:** browse all seven saved records horizontally; open any cover for detail.
   Switch Kept/On Repeat without scrolling down; return to the same shelf position.
5. **About:** choose quiet and Restart selected demo. Now and the dock must clear
   prior artwork/title/progress. Choose playing and restart to see animation again.

Send the printed commit SHA, desktop/mobile screenshots, and what feels awkward.

## Complete browser acceptance gate

- At 1440×900, 768×1024, 390×844, 320px width, short landscape, and 200% zoom:
  no horizontal document overflow, cropped artwork, cut-off text, unreachable last
  record, or hidden close button. Now fits a normal desktop viewport; small/short
  views may scroll. Only active view is visible and keyboard reachable.
- Header switches views with a sliding indicator and brief fade; ArrowLeft/Right,
  Home/End work when navigation has focus. Each view restores its scroll position.
  Reduced motion removes transitions. No competing nested vertical scrollers.
  Now actions fit at 1280×720 and 1920×1080; zoom retains reachable content.
  Switching views does not restart the presence clock. Journey's period
  and layout survive a round-trip to Now/Vault/About. Hidden panels are unfocusable.
- Native horizontal scroll, touch/trackpad, keyboard and previous/next buttons reach
  both shelf ends. Arrow buttons disable at boundaries and recover after resizing
  or returning from a hidden view. Vertical wheel is not hijacked.
- Explore month: one-month keyboard steps, Home/End endpoints, including unchanged
  endpoint from Recent. September 2026 = 13 events; September 2024 = one; September
  2023 = zero. Dates outside the fixture coverage cannot select an invalid period.
- Explore exact date: 10 September 2026 = six events (play-010 through play-005);
  11 September = six, with play-013 before play-014 at the same time. Clearing the
  date restores Recent. All history = 16; Recent = 12. Empty periods stay empty.
- Stack: cards layer with whole art, visible dates and shadows. Rail follows the
  visible chronological record. Position slider and newer/older controls reach each event, including
  first/last. Tab through all cards, open detail, Escape: correct opener regains
  focus above any overlapping card. Selecting another period resets its scroll.
- Reduced motion: no smooth scrolling or sticky overlap. All record/time functions
  still work. At zoom/narrow widths no card text is clipped by fixed dimensions.
- Playing advances from 0:12, freezes at 0:42 after 30 seconds, and says not live.
  Paused stays at 1:04 then becomes stale; supplied stale stays at 0:44. Test while
  Journey is open and after background-tab resume. No fabricated next track.
- Quiet/empty/loading/error clear both Now and dock, without removing fictional
  saved/history records. Error has Retry demo. Preview reset preserves Journey
  period. Listening overlay closes on deliberate scenario or view changes.
- Record and Focus dialogs: Escape/Close, Tab containment, pointer/keyboard opener
  focus return, scroll restoration. If opener disappears on stale, focus returns
  to room heading. No audio, playback controls, fake provider link, nested dialog.
- Detail: unsaved Blue Hour Arcade; never-listened A Room Kept Open; fictional
  Glass Harbour note. RETURNED = play-002 / 730 days, not an unheard claim. Repeat
  counts Night Windows 4, Ember Atlas 3, Blue Hour Arcade 1 remain labelled demo.
- Missing artwork (Untitled Morning) and deliberately blocked SVG use full-size
  neutral frames and readable captions. Broken images never collapse a card.
- Check contrast, 44px targets, visible focus, screen-reader names/status messages.
  No per-frame live announcements. Chronology is record position, not elapsed years.
- Console and Network: no hydration errors, provider calls, audio/video, remote fonts
  or artwork. Same-origin Next assets and original SVGs are expected.

Record browser/version, viewport, screenshots, failures/fixes, exact tested SHA,
and commands in PR #3. Automated passes do not certify accessibility or visual feel.
