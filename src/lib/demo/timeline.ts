import type { Play } from "./room";

export type Period =
  | { kind: "recent" }
  | { kind: "all" }
  | { kind: "month"; value: string }
  | { kind: "day"; value: string };

/** Calendar-month index; independent of local timezone and variable month length. */
export function monthIndex(iso: string) {
  return Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;
}
export function monthValue(index: number) {
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}
export function periodLabel(period: Period) {
  if (period.kind === "recent") return "Recently, in records.";
  if (period.kind === "all") return "Every recorded chapter.";
  const day = period.kind === "day";
  return new Intl.DateTimeFormat("en-GB", {
    ...(day ? { day: "numeric" } : {}),
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${period.value}${day ? "" : "-01"}T00:00:00.000Z`));
}
export function validDay(day: string, start: string, end: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const at = Date.parse(`${day}T00:00:00.000Z`);
  return (
    Number.isFinite(at) &&
    new Date(at).toISOString().slice(0, 10) === day &&
    day >= start.slice(0, 10) &&
    day <= end.slice(0, 10)
  );
}
export function timelinePlays(plays: Play[], period: Period) {
  const selected = plays
    .filter((play) =>
      period.kind === "month" || period.kind === "day"
        ? play.playedAt.startsWith(period.value)
        : true,
    )
    .sort((a, b) =>
      a.playedAt !== b.playedAt
        ? a.playedAt > b.playedAt
          ? -1
          : 1
        : a.id < b.id
          ? -1
          : a.id > b.id
            ? 1
            : 0,
    );
  return period.kind === "recent" ? selected.slice(0, 12) : selected;
}
