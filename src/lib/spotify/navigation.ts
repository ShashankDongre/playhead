/** Presentation coordinates only; never a measure of listening or elapsed time. */
export const DRAWER_SIZE = 20;
export function drawerAt(length: number, position: number) {
  const count = Math.max(0, Math.trunc(length));
  const index = count
    ? Math.min(
        count - 1,
        Math.max(0, Number.isFinite(position) ? Math.trunc(position) : 0),
      )
    : 0;
  const start = Math.floor(index / DRAWER_SIZE) * DRAWER_SIZE;
  return { index, start, end: Math.min(count, start + DRAWER_SIZE) };
}
export function dateMarkers(items: ReadonlyArray<{ at: string }>) {
  const seen = new Set<string>();
  return items.flatMap(({ at }, index) => {
    const day = at.slice(0, 10);
    if (seen.has(day)) return [];
    seen.add(day);
    return [{ day, index }];
  });
}
export function nearestPosition(coordinates: readonly number[], target: number) {
  let selected = 0;
  for (let i = 1; i < coordinates.length; i++) {
    if (Math.abs(coordinates[i] - target) < Math.abs(coordinates[selected] - target))
      selected = i;
  }
  return selected;
}

/** Real time coordinates; a gap remains a gap, never invented listening. */
export function timeWindow(items: ReadonlyArray<{ at: string }>) {
  const dates = items.map(({ at }) => Date.parse(at)).filter(Number.isFinite);
  return dates.length
    ? { start: Math.min(...dates), end: Math.max(...dates) }
    : { start: 0, end: 0 };
}
export function nearestTime(items: ReadonlyArray<{ at: string }>, target: number) {
  return nearestPosition(
    items.map(({ at }) => Date.parse(at)),
    target,
  );
}
