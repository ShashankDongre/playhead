# P1 Vault browsing v0.5

Small correction to the merged v0.4 baseline, requested 2026-09-12.

- Now removes the On this record disclosure and reclaims its layout column.
- Vault starts with an artist index. Artists, Albums and All songs organize the
  current loaded saved page; selecting a group opens its saved covers. Back and
  mode changes reset cover pagination. Details always refer to the selected song.
- Grouping uses exact credited artist text; album groups use artist plus album
  text, not album title alone. These are browsing labels, not canonical identities.
- Label the page boundary explicitly. Never imply the loaded page is the full Vault.
- Journey, OAuth, provider requests, scopes, caches and privacy lifecycle are unchanged.
- No genre inference, repeat rankings, new analytics, retention or dependencies.
  Current DTO has no genres. Spotify policy III.13 restricts derived usage metrics;
  repeat analytics require a separate supported source and contract review.

Verification: grouping preserves source order and entries, handles colliding album
names and multi-artist credits, and does not mutate input. Render checks distinguish
Vault browsing from Journey chronology. Run npm run verify and PR CI before merge.
Rendered interaction acceptance remains explicit if the browser cannot reach localhost.
