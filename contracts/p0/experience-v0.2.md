# P0 — Immersive room revision v0.2

Authority: Shashank's 2026-09-12 review of the working Windows preview and eight
supplied screenshots. Implement this revision on the existing P0 feature branch.
Status: implementation contract; visual admission remains pending.

This revision supersedes v0.1's page layout, year-only navigation, global historical
hero/Vault coupling, and prohibition on scroll snapping. The original v0.1 document
remains the historical checkpoint. Fictional data, provenance, full square artwork,
presence freshness, no playback, dialog behavior, and evidence rules remain intact.

## Room surfaces

- Black canvas #000, surface #101010, raised #1c1c1c, white #f5f5f5, secondary
  #b3b3b3, restrained green #1ed760. Artwork supplies the main color.
- A compact persistent header selects Now, Journey, Vault, About. One visible view
  at a time; no long stitched document or database-like listening rows.
- Now is the landing listening scene: centered complete artwork, title, artist,
  honest demo state, and a persistent read-only progress dock. No intro above it.
  Record details and a chrome-free Focus view remain explicit actions.
- Journey defaults to the last 12 recorded events as large horizontal artwork
  cards. All history reveals all 16 sample events. Each event keeps its own ID,
  UTC date and time, including simultaneous and repeated tracks.
- Vault is a horizontal saved-record shelf, ordered by savedAt then track ID, with
  a separately labelled On repeat shelf. It is the current fictional collection,
  independent of Journey's date selection, never a reconstructed past library.
- About holds explanation and the seven preview states. The demo disclaimer stays
  visible in the shell and every dialog; it is not repeated as oversized chrome.
- Desktop aims to fit Now in one viewport. Journey and Vault scroll inside their
  surfaces. Small/short screens and 200% zoom may scroll to preserve readable text
  and controls; never clip content solely to enforce a fixed height.

## Time and depth

- Native month range, one-month steps, from coverage start through fixture asOf.
  Label: Explore month. Arrow keys move one month, Home/End select endpoints even
  when unchanged. The chosen month includes only events in that UTC calendar month.
- Native exact-date input filters a UTC day. Invalid/out-of-coverage dates cannot
  select history. Clearing the date returns to Recent. All history is explicit.
- Empty months/days stay empty with a gap explanation, not substituted records.
  Month selection, day selection, Recent and All history are mutually exclusive.
- Shelf mode uses native horizontal overflow with proximity snapping, touch,
  trackpad, visible scrollbar, labelled previous/next buttons and keyboard access.
  Never intercept the user's vertical wheel to force horizontal movement.
- Stack mode uses an internal native vertical scroller and large sticky record
  cards. Later cards layer over earlier ones with small header offsets and shadows;
  the image itself stays whole and undistorted. A side rail shows current record
  date, chronological position, and direct navigation to recorded events.
- The position rail counts records, not elapsed calendar time. Gaps between dates
  remain explicit. Scrolling changes the visible event, not the selected period.
- Reduced motion disables smooth scrolling and sticky overlap; chronology and all
  controls remain usable. Focused stack cards rise above overlapping cards.
- Switching views preserves the selected period and presence clock. Navigation
  does not restart a stale/quiet/paused snapshot or pretend a new song arrived.

## Reviewable acceptance

1. Now opens directly into the listening scene; desktop needs no page scroll.
2. Vault and Journey have complete square art, readable captions, and reachable
   first/last cards by mouse buttons, native scrolling, touch and keyboard.
3. September 2026, September 2024, empty September 2023, and exact 10 September
   2026 return the right records. Ties retain deterministic event-ID order.
4. Stack scrolling updates the rail's date/position. Clicking a rail point scrolls
   to that event. Reduced motion and focused/zoomed cards remain readable.
5. Quiet clears all presence surfaces, including dock and focus overlay. Stale
   progress freezes at the existing 30-second boundary, even while browsing history.
6. Check desktop, 768px, 390px, 320px, short landscape, 200% zoom, dialog focus,
   console/hydration and network. Automated selectors/SSR do not prove these.

No new dependencies, real artwork/music ingestion, provider connection, database,
deployment, or merge. Supplied screenshots are references only and stay outside Git.
