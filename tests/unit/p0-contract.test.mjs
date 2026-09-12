import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  assertFixture,
  recentPlays,
  repeatCounts,
} from "../contract/p0-fixture-check.mjs";

const fixture = JSON.parse(
  readFileSync(new URL("../../contracts/p0/fixture-v0.1.json", import.meta.url), "utf8"),
);

test("P0-C: closed fictional fixture pack satisfies the written contract", () => {
  assertFixture(fixture);
});

const invalid = [
  ["wrong version", (f) => (f.schemaVersion = "production")],
  ["missing demo label", (f) => (f.demo.label = "Live")],
  ["real persona substituted", (f) => (f.demo.persona = "Shashank")],
  ["unknown root key", (f) => (f.token = "unexpected")],
  ["unknown track key", (f) => (f.tracks[0].providerId = "unexpected")],
  ["duplicate track ID", (f) => (f.tracks[1].id = f.tracks[0].id)],
  ["malformed ID", (f) => (f.tracks[0].id = "bad id")],
  ["unknown artwork reference", (f) => (f.tracks[0].artworkKey = "missing")],
  ["remote artwork", (f) => (f.artwork[0].brief = "https://example.com/cover.jpg")],
  ["provider artwork provenance", (f) => (f.artwork[0].provenance = "spotify")],
  ["duplicate artwork key", (f) => (f.artwork[1].key = f.artwork[0].key)],
  ["unknown play track", (f) => (f.plays[0].trackId = "unknown")],
  ["duplicate play ID", (f) => (f.plays[1].id = f.plays[0].id)],
  ["impossible calendar date", (f) => (f.plays[0].playedAt = "2022-02-30T08:00:00.000Z")],
  ["noncanonical date", (f) => (f.plays[0].playedAt = "2022-05-01")],
  ["future event", (f) => (f.plays[0].playedAt = "2027-01-01T00:00:00.000Z")],
  ["event before coverage", (f) => (f.plays[0].playedAt = "2021-01-01T00:00:00.000Z")],
  ["event in known gap", (f) => (f.plays[0].playedAt = "2023-01-01T00:00:00.000Z")],
  ["inverted gap", (f) => (f.coverage.gaps[0].end = f.coverage.gaps[0].start)],
  ["overlapping gap", (f) => f.coverage.gaps.push({ ...f.coverage.gaps[0] })],
  ["future coverage", (f) => (f.coverage.end = "2027-01-01T00:00:00.000Z")],
  ["claimed complete history", (f) => (f.coverage.completeness = "complete")],
  ["duplicate saved track", (f) => f.saved.push({ ...f.saved[0] })],
  ["unknown saved track", (f) => (f.saved[0].trackId = "unknown")],
  ["future saved date", (f) => (f.saved[0].savedAt = "2027-01-01T00:00:00.000Z")],
  ["unknown note track", (f) => (f.notes[0].trackId = "unknown")],
  ["markup note", (f) => (f.notes[0].text = "<script>alert(1)</script>")],
  ["oversized note", (f) => (f.notes[0].text = "a".repeat(281))],
  ["nonfictional note", (f) => (f.notes[0].provenance = "personal")],
  ["missing scenario", (f) => f.scenarios.pop()],
  ["invalid scenario", (f) => (f.scenarios[0].state = "live")],
  ["duplicate scenario", (f) => (f.scenarios[1].id = f.scenarios[0].id)],
  ["unknown presence track", (f) => (f.scenarios[0].trackId = "unknown")],
  ["future observation", (f) => (f.scenarios[0].observedAt = "2026-09-11T20:00:01.000Z")],
  [
    "stale playing snapshot",
    (f) => (f.scenarios[0].observedAt = "2026-09-11T19:59:30.000Z"),
  ],
  ["fresh snapshot labelled stale", (f) => (f.scenarios[2].observedAt = f.demo.asOf)],
  ["quiet track leakage", (f) => (f.scenarios[3].trackId = "track-01")],
  ["quiet timestamp leakage", (f) => (f.scenarios[3].observedAt = f.demo.asOf)],
  ["quiet progress leakage", (f) => (f.scenarios[3].progressMs = 0)],
  ["negative progress", (f) => (f.scenarios[0].progressMs = -1)],
  ["fractional progress", (f) => (f.scenarios[0].progressMs = 0.5)],
  ["overrun progress", (f) => (f.scenarios[0].progressMs = f.tracks[0].durationMs + 1)],
  ["zero duration", (f) => (f.tracks[0].durationMs = 0)],
  ["unsafe duration", (f) => (f.tracks[0].durationMs = Number.MAX_SAFE_INTEGER + 1)],
  ["invented repeat count", (f) => (f.expected.onRepeat[0].count += 1)],
  [
    "wrong tie order",
    (f) =>
      ([f.expected.recentPlayIds[2], f.expected.recentPlayIds[3]] = [
        f.expected.recentPlayIds[3],
        f.expected.recentPlayIds[2],
      ]),
  ],
  [
    "incorrect return reference",
    (f) => (f.expected.returned.previousPlayId = "play-001"),
  ],
  ["invented return interval", (f) => (f.expected.returned.gapDays += 1)],
  ["year containing events claimed empty", (f) => (f.expected.emptyYear = 2024)],
];

for (const [label, mutate] of invalid) {
  test(`P0-C rejects ${label}`, () => {
    const changed = structuredClone(fixture);
    mutate(changed);
    assert.throws(() => assertFixture(changed));
  });
}

test("P0-C accepts exact zero and duration endpoint progress", () => {
  for (const progressMs of [0, fixture.tracks[0].durationMs]) {
    const changed = structuredClone(fixture);
    changed.scenarios[0].progressMs = progressMs;
    assertFixture(changed);
  }
});

test("P0-C stale threshold is inclusive at 30 seconds", () => {
  const changed = structuredClone(fixture);
  changed.scenarios[2].observedAt = "2026-09-11T19:59:30.000Z";
  assertFixture(changed);
});

test("P0-C repeat window excludes lower boundary and future, includes upper boundary", () => {
  const plays = [
    { trackId: "a", playedAt: "2026-09-04T20:00:00.000Z" },
    { trackId: "b", playedAt: "2026-09-04T20:00:00.001Z" },
    { trackId: "b", playedAt: "2026-09-11T20:00:00.000Z" },
    { trackId: "c", playedAt: "2026-09-11T20:00:00.001Z" },
  ];
  assert.deepEqual(repeatCounts(plays, fixture.demo.asOf), [{ trackId: "b", count: 2 }]);
});

test("P0-C selectors are stable under input reversal and preserve inputs", () => {
  const plays = structuredClone(fixture.plays).reverse();
  const before = structuredClone(plays);
  assert.deepEqual(
    recentPlays(plays).map((p) => p.id),
    fixture.expected.recentPlayIds,
  );
  assert.deepEqual(repeatCounts(plays, fixture.demo.asOf), fixture.expected.onRepeat);
  assert.deepEqual(plays, before);
});

test("P0-C fixture includes missing art, unsaved and never-recorded examples", () => {
  assert.ok(fixture.tracks.some((t) => t.artworkKey === null));
  assert.ok(fixture.tracks.some((t) => !fixture.saved.some((s) => s.trackId === t.id)));
  assert.ok(
    fixture.saved.some((s) => !fixture.plays.some((p) => p.trackId === s.trackId)),
  );
});
