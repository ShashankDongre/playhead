import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  recentPlays,
  savedSelection,
  repeatPlays,
  returnedPlay,
  presenceAt,
  dayLabel,
  clock,
} from "../../src/lib/demo/room.ts";
const pack = JSON.parse(
  readFileSync(new URL("../../contracts/p0/fixture-v0.1.json", import.meta.url)),
);
const snapshot = (state) => pack.scenarios.find((s) => s.state === state);
const observe = (state, elapsed, duration = 210000) =>
  presenceAt(snapshot(state), duration, elapsed, pack.demo.asOf);

test("runtime selectors reconcile the independent admitted oracle without mutation", () => {
  const before = JSON.stringify(pack);
  assert.deepEqual(
    recentPlays(pack.plays, null).map((p) => p.id),
    pack.expected.recentPlayIds,
  );
  assert.deepEqual(repeatPlays(pack.plays, pack.demo.asOf), pack.expected.onRepeat);
  const returned = returnedPlay(pack.plays, "track-01", pack.demo.asOf);
  assert.equal(returned.previous.id, pack.expected.returned.previousPlayId);
  assert.equal(returned.gapDays, 730);
  assert.equal(JSON.stringify(pack), before);
});
test("equal timestamps retain both listens and use ASCII event order", () => {
  assert.deepEqual(
    recentPlays([...pack.plays].reverse(), null).map((p) => p.id),
    pack.expected.recentPlayIds,
  );
});
test("historical selection preserves empty year instead of choosing a nearby event", () => {
  assert.deepEqual(recentPlays(pack.plays, 2023), []);
  assert.equal(recentPlays(pack.plays, 2024)[0].id, "play-002");
  assert.equal(recentPlays(pack.plays, 2022)[0].id, "play-001");
});
test("Vault uses save cutoff, unique records and deterministic timestamp ties", () => {
  assert.deepEqual(
    savedSelection(pack.saved, 2023).map((s) => s.trackId),
    ["track-02"],
  );
  assert.deepEqual(
    savedSelection(pack.saved, 2024).map((s) => s.trackId),
    ["track-01", "track-02"],
  );
  assert.deepEqual(
    savedSelection(pack.saved, null).map((s) => s.trackId),
    ["track-06", "track-08", "track-09", "track-05", "track-03", "track-01", "track-02"],
  );
  assert.deepEqual(savedSelection(pack.saved, 2021), []);
});
test("repeat window excludes exact lower boundary, future and current presence", () => {
  const plays = [
    { id: "lower", trackId: "a", playedAt: "2026-09-04T20:00:00.000Z" },
    { id: "in", trackId: "b", playedAt: "2026-09-04T20:00:00.001Z" },
    { id: "upper", trackId: "c", playedAt: pack.demo.asOf },
    { id: "future", trackId: "d", playedAt: "2026-09-11T20:00:00.001Z" },
  ];
  assert.deepEqual(repeatPlays(plays, pack.demo.asOf), [
    { trackId: "b", count: 1 },
    { trackId: "c", count: 1 },
  ]);
});
test("RETURNED never fabricates a prior record or merges different track IDs", () => {
  assert.equal(returnedPlay([], "track-01", pack.demo.asOf), null);
  assert.equal(returnedPlay(pack.plays, "track-09", pack.demo.asOf), null);
  assert.equal(returnedPlay(pack.plays, "track-02", pack.demo.asOf), null);
});
test("RETURNED uses exact 90-day threshold and strictly earlier event", () => {
  const at = Date.parse(pack.demo.asOf);
  const event = (gap) => [
    { id: "a", trackId: "a", playedAt: new Date(at - gap).toISOString() },
  ];
  assert.equal(returnedPlay(event(90 * 86400000 - 1), "a", pack.demo.asOf), null);
  assert.equal(returnedPlay(event(90 * 86400000), "a", pack.demo.asOf).gapDays, 90);
  assert.equal(returnedPlay(event(0), "a", pack.demo.asOf), null);
});
test("progress advances from snapshot position, never double-counts provider time", () => {
  assert.deepEqual(observe("playing", 5000), { state: "playing", progressMs: 17000 });
  assert.deepEqual(observe("playing", -20), { state: "playing", progressMs: 12000 });
});
test("freshness boundary freezes exactly at 30 seconds, including delayed tab resumes", () => {
  assert.deepEqual(observe("playing", 29999), { state: "playing", progressMs: 41999 });
  assert.deepEqual(observe("playing", 30000), { state: "stale", progressMs: 42000 });
  assert.deepEqual(observe("playing", 500000), { state: "stale", progressMs: 42000 });
});
test("part-aged snapshot has only remaining freshness budget", () => {
  const s = { ...snapshot("playing"), observedAt: "2026-09-11T19:59:50.000Z" };
  assert.deepEqual(presenceAt(s, 210000, 20000, pack.demo.asOf), {
    state: "stale",
    progressMs: 32000,
  });
});
test("paused is frozen and still ages into stale", () => {
  assert.deepEqual(observe("paused", 20000), { state: "paused", progressMs: 64000 });
  assert.deepEqual(observe("paused", 30000), { state: "stale", progressMs: 64000 });
});
test("supplied stale snapshot never extrapolates", () => {
  assert.deepEqual(observe("stale", 90000), { state: "stale", progressMs: 44000 });
});
test("duration clamps without inventing a new song or completed event", () => {
  assert.deepEqual(observe("playing", 15000, 20000), {
    state: "playing",
    progressMs: 20000,
  });
  assert.equal(pack.plays.length, 16);
});
for (const state of ["quiet", "empty", "loading", "error"])
  test(`${state} has no presentation progress`, () => {
    assert.deepEqual(observe(state, 60000), { state, progressMs: null });
  });
test("snapshot replacement accepts seek and pause on same track", () => {
  const s = { ...snapshot("playing"), state: "paused", progressMs: 8000 };
  assert.deepEqual(presenceAt(s, 210000, 5000, pack.demo.asOf), {
    state: "paused",
    progressMs: 8000,
  });
});
test("labels use UTC fixture day and duration arithmetic", () => {
  assert.equal(dayLabel("2026-09-11T00:00:00.000Z", pack.demo.asOf), "Today");
  assert.equal(dayLabel("2026-09-10T23:59:59.999Z", pack.demo.asOf), "Yesterday");
  assert.equal(dayLabel("2024-09-11T20:00:00.000Z", pack.demo.asOf), "11 Sept 2024");
  assert.equal(clock(210000), "3:30");
});
