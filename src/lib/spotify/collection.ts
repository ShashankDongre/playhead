import { projectPlayback, record, type LiveTrack } from "./presence.ts";

export type CollectionKind = "recent" | "vault";
export type CollectionState =
  | "ready"
  | "scope-required"
  | "disconnected"
  | "quiet"
  | "rate-limited"
  | "restricted"
  | "error"
  | "waiting";
export type CollectionPage = {
  state: CollectionState;
  items: { track: LiveTrack; at: string }[];
  nextOffset: number | null;
  observedAt: number;
  retryAfterMs: number;
};
export const emptyPage = (
  state: CollectionState,
  now: number,
  retryAfterMs = 30000,
): CollectionPage => ({
  state,
  items: [],
  nextOffset: null,
  observedAt: now,
  retryAfterMs,
});
export function validOffset(value: string): number | null {
  if (!/^(0|[1-9]\d{0,6})$/.test(value)) return null;
  const n = Number(value);
  return n <= 1000000 && n % 50 === 0 ? n : null;
}
export function projectCollection(
  value: unknown,
  kind: CollectionKind,
  offset: number,
  now: number,
): CollectionPage {
  const body = record(value);
  if (!Array.isArray(body.items) || body.items.length > 50)
    return emptyPage("error", now);
  if (
    kind === "vault" &&
    (body.offset !== offset ||
      !Number.isSafeInteger(body.total) ||
      (body.total as number) < 0)
  )
    return emptyPage("error", now);
  const items: CollectionPage["items"] = [];
  for (const row of body.items) {
    const entry = record(row);
    const at = entry[kind === "recent" ? "played_at" : "added_at"];
    // Keep only provider timestamps with explicit UTC and real calendar values.
    if (
      typeof at !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(at)
    )
      continue;
    const stamp = Date.parse(at);
    if (
      !Number.isFinite(stamp) ||
      stamp > now ||
      new Date(stamp).toISOString().replace(".000Z", "Z") !== at.replace(".000Z", "Z")
    )
      continue;
    const track = projectPlayback(
      {
        item: entry.track,
        currently_playing_type: "track",
        is_playing: false,
        progress_ms: 0,
      },
      now,
    ).track;
    if (track) items.push({ track, at: new Date(stamp).toISOString() });
  }
  const next = offset + body.items.length;
  return {
    state: "ready",
    items,
    observedAt: now,
    retryAfterMs: 60000,
    nextOffset:
      kind === "vault" &&
      body.items.length === 50 &&
      next < (body.total as number) &&
      next <= 1000000
        ? next
        : null,
  };
}
