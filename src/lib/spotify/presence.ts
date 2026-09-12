/** Public DTO only. No provider credentials or raw response types in this module. */
export type LiveState =
  | "playing"
  | "paused"
  | "empty"
  | "quiet"
  | "disconnected"
  | "unconfigured"
  | "restricted"
  | "rate-limited"
  | "error"
  | "unsupported";
export type LiveTrack = {
  title: string;
  artist: string;
  album: string;
  artwork: string | null;
  url: string;
  durationMs: number;
};
export type LivePresence = {
  state: LiveState;
  track: LiveTrack | null;
  progressMs: number | null;
  observedAt: number;
  retryAfterMs: number;
};
export function neutral(
  state: LiveState,
  now: number,
  retryAfterMs = 30_000,
): LivePresence {
  return { state, track: null, progressMs: null, observedAt: now, retryAfterMs };
}
export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
const text = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 1000;
export function projectPlayback(value: unknown, observedAt: number): LivePresence {
  const body = record(value),
    item = record(body.item),
    album = record(item.album);
  if (record(body.device).is_private_session === true)
    return neutral("empty", observedAt, 60_000);
  if (
    body.currently_playing_type !== "track" ||
    item.type !== "track" ||
    item.is_local === true
  )
    return neutral("unsupported", observedAt, 60_000);
  const duration = item.duration_ms,
    progress = body.progress_ms;
  const artists = Array.isArray(item.artists)
    ? item.artists.map((a) => record(a).name)
    : [];
  if (
    !text(item.name) ||
    !text(album.name) ||
    !text(item.id) ||
    !/^[a-zA-Z0-9]{22}$/.test(item.id) ||
    artists.length === 0 ||
    artists.length > 50 ||
    !artists.every(text) ||
    typeof duration !== "number" ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    typeof progress !== "number" ||
    !Number.isFinite(progress) ||
    progress < 0 ||
    typeof body.is_playing !== "boolean"
  )
    return neutral("unsupported", observedAt, 60_000);
  const images = Array.isArray(album.images) ? album.images : [];
  const artwork = images
    .map((i) => record(i).url)
    .find(
      (u) =>
        typeof u === "string" && /^https:\/\/i\.scdn\.co\/image\/[a-zA-Z0-9]+$/.test(u),
    );
  return {
    state: body.is_playing ? "playing" : "paused",
    track: {
      title: item.name,
      artist: artists.join(", "),
      album: album.name,
      artwork: typeof artwork === "string" ? artwork : null,
      url: `https://open.spotify.com/track/${item.id}`,
      durationMs: duration,
    },
    progressMs: Math.min(progress, duration),
    observedAt,
    retryAfterMs: body.is_playing ? 15_000 : 60_000,
  };
}
export function retryDelay(value: string | null, now: number): number {
  if (!value) return 60_000;
  const seconds = /^\d+(\.\d+)?$/.test(value) ? Number(value) : NaN;
  const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - now;
  return Number.isFinite(delay) && delay > 0 ? Math.max(1000, delay) : 60_000;
}
export function estimateProgress(
  snapshot: LivePresence,
  elapsedMs: number,
): number | null {
  if (
    !snapshot.track ||
    snapshot.progressMs === null ||
    elapsedMs >= (snapshot.state === "paused" ? 90_000 : 30_000)
  )
    return null;
  return Math.min(
    snapshot.track.durationMs,
    snapshot.progressMs + (snapshot.state === "playing" ? Math.max(0, elapsedMs) : 0),
  );
}
