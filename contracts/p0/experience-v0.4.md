# P0 v0.4 — The years are visible

12 September 2026. User reported that default Recent and collapsed date controls
lost the feeling of travelling through years. This supersedes v0.3's default
selection and date-disclosure layout, retaining its single vertical scroll owner.

- Journey opens All history + Stack over all 16 existing fictional records.
- The sticky rail exposes each recorded year once, jumping to that year's first
  available record. Active year and exact record/time remain visible. Unknown
  years/periods are not fabricated or assigned zero listens.
- Month range, Recent/All history and exact-day input are always visible. Shelf
  remains a directly selectable alternative, with its native horizontal scroll
  and labelled previous/next controls. No wheel hijacking or nested stack scroller.
- Original fixture, whole synthetic covers, UTC semantics, neutral states and
  reduced-motion behavior remain. Live data stays in /live, under P1-B.
- Verify desktop/mobile/zoom and keyboard reachability; SSR tests prove default
  records and controls only, not rendered scrolling or visual quality.
