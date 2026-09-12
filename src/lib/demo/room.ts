/** Pure selectors over the admitted fictional pack. Not a provider/ingestion boundary. */
export type Track = {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  artworkKey: string | null;
};
export type Play = { id: string; trackId: string; playedAt: string };
export type Saved = { trackId: string; savedAt: string };
export type Scenario = {
  id: string;
  state: string;
  trackId: string | null;
  observedAt: string | null;
  progressMs: number | null;
};
export type Selection = number | null;
export const FRESH_MS = 30_000;
const DAY = 86_400_000;
const ascii = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function recentPlays(plays: Play[], year: Selection) {
  return plays
    .filter((p) => year === null || Number(p.playedAt.slice(0, 4)) === year)
    .sort((a, b) => ascii(b.playedAt, a.playedAt) || ascii(a.id, b.id))
    .slice(0, 12);
}
export function savedSelection(saved: Saved[], year: Selection) {
  return saved
    .filter((s) => year === null || Number(s.savedAt.slice(0, 4)) <= year)
    .sort((a, b) => ascii(b.savedAt, a.savedAt) || ascii(a.trackId, b.trackId));
}
export function repeatPlays(plays: Play[], asOf: string) {
  const end = Date.parse(asOf);
  const counts = new Map<string, number>();
  for (const play of plays) {
    const at = Date.parse(play.playedAt);
    if (at > end - 7 * DAY && at <= end)
      counts.set(play.trackId, (counts.get(play.trackId) ?? 0) + 1);
  }
  return [...counts]
    .map(([trackId, count]) => ({ trackId, count }))
    .sort((a, b) => b.count - a.count || ascii(a.trackId, b.trackId))
    .slice(0, 3);
}
export function returnedPlay(plays: Play[], trackId: string, asOf: string) {
  const previous = recentPlays(
    plays.filter((p) => p.trackId === trackId && p.playedAt < asOf),
    null,
  )[0];
  if (!previous) return null;
  const gapDays = Math.floor((Date.parse(asOf) - Date.parse(previous.playedAt)) / DAY);
  return gapDays >= 90 ? { previous, gapDays } : null;
}

/** Elapsed is monotonic time since snapshot adoption, never time since a provider change. */
export function presenceAt(
  snapshot: Scenario,
  duration: number,
  elapsed: number,
  asOf: string,
) {
  if (
    snapshot.trackId === null ||
    snapshot.progressMs === null ||
    snapshot.observedAt === null
  )
    return { state: snapshot.state, progressMs: null };
  const age = Math.max(0, Date.parse(asOf) - Date.parse(snapshot.observedAt));
  const remaining = Math.max(0, FRESH_MS - age);
  const advance =
    snapshot.state === "playing" ? Math.min(Math.max(0, elapsed), remaining) : 0;
  const progressMs = Math.min(duration, Math.max(0, snapshot.progressMs + advance));
  return {
    state:
      snapshot.state === "stale" || age + elapsed >= FRESH_MS ? "stale" : snapshot.state,
    progressMs,
  };
}
export function clock(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
export function dateLabel(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}
export function dayLabel(iso: string, asOf: string) {
  const day = iso.slice(0, 10);
  if (day === asOf.slice(0, 10)) return "Today";
  if (day === new Date(Date.parse(asOf) - DAY).toISOString().slice(0, 10))
    return "Yesterday";
  return dateLabel(iso);
}
