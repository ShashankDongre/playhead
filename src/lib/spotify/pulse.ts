import { estimateProgress, type LivePresence } from "./presence.ts";

/** Transient playback display, not a listening-history metric. */
export function remainingPlayback(snapshot: LivePresence, ageMs: number): number | null {
  if (!["playing", "paused"].includes(snapshot.state) || !Number.isFinite(ageMs))
    return null;
  const progress = estimateProgress(snapshot, Math.max(0, ageMs));
  return progress === null || !snapshot.track
    ? null
    : Math.max(0, snapshot.track.durationMs - progress);
}
