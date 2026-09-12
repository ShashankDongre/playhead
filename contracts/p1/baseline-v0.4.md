# P1 baseline correction

The user rejected v0.3 on 12 September 2026 and explicitly requested a corrected
baseline and merge before further expansion. This supersedes v0.3 presentation
choices, not the provider or privacy contracts.

- Journey represents listening through time. Show a full month/year heading,
  chronological date/time slider in Shelf, and its vertical counterpart with
  dated milestones in Stack. Only dates within the loaded recent window are
  navigable; there is no fabricated multi-year listening history. Time controls
  select the nearest available event, preserving repeated events.
- Vault represents deliberate saving. Use a cover wall and record inspection;
  no Journey slider, chronology rail, or Stack/Shelf toggle. Saved dates belong
  inside record details. Display at most 20 covers per set from the existing page.
- Now uses the normal available viewport for artwork and compact track metadata.
  Optional Focus remains for an external display. Expanding metadata must not
  push the artwork off screen. Small screens and zoom retain natural scrolling
  where needed to keep content accessible.
- Remove stacked headings, duplicated temporal controls and numbered drawer
  metaphors. Share artwork/detail primitives, not whole page navigation.

No new scopes, API calls, polling changes, data retention, imports, metrics,
dependencies, deployment or additional creative features in this correction.

Verification: date selection across January/year boundaries, duplicate timestamps,
empty/single-item windows, distinct Vault/Journey SSR, existing provider tests and
full verify. User screenshots are regression evidence. Cloud Browser currently
rejects the local server with ERR_BLOCKED_BY_CLIENT; report browser acceptance
as unverified, even after the explicitly authorized baseline merge.
