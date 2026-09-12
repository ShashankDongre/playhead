import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  timelinePlays,
  monthIndex,
  monthValue,
  periodLabel,
  validDay,
} from "../../src/lib/demo/timeline.ts";
const pack = JSON.parse(
  readFileSync(new URL("../../contracts/p0/fixture-v0.1.json", import.meta.url)),
);

test("Recent retains the independent 12-event oracle, All history keeps older events", () => {
  assert.deepEqual(
    timelinePlays(pack.plays, { kind: "recent" }).map((p) => p.id),
    pack.expected.recentPlayIds,
  );
  const all = timelinePlays(pack.plays, { kind: "all" });
  assert.equal(all.length, 16);
  assert.equal(all.at(-1).id, "play-001");
});
test("month selection filters the month, not its whole year or nearest record", () => {
  assert.deepEqual(
    timelinePlays(pack.plays, { kind: "month", value: "2024-09" }).map((p) => p.id),
    ["play-002"],
  );
  assert.deepEqual(timelinePlays(pack.plays, { kind: "month", value: "2024-08" }), []);
  assert.deepEqual(timelinePlays(pack.plays, { kind: "month", value: "2023-09" }), []);
});
test("day selection keeps only that UTC day, preserving equal-time events", () => {
  const day = timelinePlays(pack.plays, { kind: "day", value: "2026-09-10" });
  assert.equal(day.length, 6);
  assert.deepEqual(
    day.map((p) => p.id),
    ["play-010", "play-009", "play-008", "play-007", "play-006", "play-005"],
  );
  const today = timelinePlays(pack.plays, { kind: "day", value: "2026-09-11" });
  assert.deepEqual(
    today.map((p) => p.id),
    ["play-016", "play-015", "play-013", "play-014", "play-012", "play-011"],
  );
});
test("calendar filters are half-open at midnight and do not mutate input", () => {
  const input = [
    { id: "a", trackId: "x", playedAt: "2026-08-31T23:59:59.999Z" },
    { id: "b", trackId: "x", playedAt: "2026-09-01T00:00:00.000Z" },
    { id: "d", trackId: "x", playedAt: "2026-09-01T23:59:59.999Z" },
    { id: "c", trackId: "x", playedAt: "2026-09-02T00:00:00.000Z" },
  ];
  const before = JSON.stringify(input);
  assert.deepEqual(
    timelinePlays(input, { kind: "day", value: "2026-09-01" }).map((p) => p.id),
    ["d", "b"],
  );
  assert.deepEqual(
    timelinePlays(input, { kind: "month", value: "2026-09" }).map((p) => p.id),
    ["c", "d", "b"],
  );
  assert.equal(JSON.stringify(input), before);
});
test("filtered history is not capped at twelve and repeated tracks stay separate", () => {
  const plays = Array.from({ length: 20 }, (_, n) => ({
    id: `p${String(n).padStart(2, "0")}`,
    trackId: "x",
    playedAt: "2026-09-10T12:00:00.000Z",
  }));
  assert.equal(timelinePlays(plays, { kind: "day", value: "2026-09-10" }).length, 20);
  assert.equal(timelinePlays(plays, { kind: "month", value: "2026-09" }).length, 20);
  assert.equal(timelinePlays(plays.reverse(), { kind: "all" })[0].id, "p00");
});
test("month index crosses year boundaries and round-trips every fixture month", () => {
  assert.equal(monthValue(monthIndex("2025-12") + 1), "2026-01");
  for (let n = monthIndex(pack.coverage.start); n <= monthIndex(pack.demo.asOf); n++)
    assert.equal(monthIndex(monthValue(n)), n);
});
test("date input rejects impossible, malformed, and out-of-coverage dates", () => {
  for (const value of [
    "",
    "2026-02-30",
    "2026-13-01",
    "2026-9-1",
    "2021-01-01",
    "2026-09-12",
  ])
    assert.equal(validDay(value, pack.coverage.start, pack.demo.asOf), false, value);
  assert.equal(validDay("2024-02-29", pack.coverage.start, pack.demo.asOf), true);
  assert.equal(validDay("2026-09-11", pack.coverage.start, pack.demo.asOf), true);
});
test("period labels identify month and exact date without local timezone drift", () => {
  assert.equal(periodLabel({ kind: "month", value: "2024-09" }), "September 2024");
  assert.equal(periodLabel({ kind: "day", value: "2024-09-11" }), "11 September 2024");
});
