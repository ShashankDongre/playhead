// Test-only fixture validation. Not a production policy/projection implementation.
import assert from "node:assert/strict";

const DAY = 86_400_000;
const STATES = ["playing", "paused", "stale", "quiet", "empty", "loading", "error"];
const compareId = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function shape(value, keys) {
  assert.ok(value && typeof value === "object" && !Array.isArray(value));
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), "closed fixture shape");
}

function text(value) {
  assert.equal(typeof value, "string");
  assert.ok(value.trim().length > 0);
  assert.ok(!/[<>]/.test(value), "fixture text is plain text");
}

function id(value) {
  text(value);
  assert.match(value, /^[a-z0-9-]+$/);
}

function utc(value) {
  assert.equal(typeof value, "string");
  const ms = Date.parse(value);
  assert.ok(Number.isFinite(ms), "valid UTC timestamp");
  assert.equal(new Date(ms).toISOString(), value, "canonical UTC timestamp");
  return ms;
}

function unique(records, key) {
  assert.ok(Array.isArray(records));
  assert.equal(new Set(records.map((r) => r[key])).size, records.length, `unique ${key}`);
}

export function recentPlays(plays) {
  return [...plays]
    .sort(
      (a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt) || compareId(a.id, b.id),
    )
    .slice(0, 12);
}

export function repeatCounts(plays, asOf) {
  const end = utc(asOf);
  const counts = new Map();
  for (const play of plays) {
    const time = utc(play.playedAt);
    if (time > end - 7 * DAY && time <= end) {
      counts.set(play.trackId, (counts.get(play.trackId) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([trackId, count]) => ({ trackId, count }))
    .sort((a, b) => b.count - a.count || compareId(a.trackId, b.trackId))
    .slice(0, 3);
}

export function assertFixture(f) {
  shape(f, [
    "schemaVersion",
    "demo",
    "coverage",
    "artwork",
    "tracks",
    "plays",
    "saved",
    "notes",
    "scenarios",
    "expected",
  ]);
  assert.equal(f.schemaVersion, "playhead.p0.v1");
  shape(f.demo, ["label", "persona", "asOf", "timeZone", "locale"]);
  assert.equal(f.demo.label, "DEMO — Fictional music and listening history");
  assert.equal(f.demo.persona, "The Listener");
  assert.equal(f.demo.timeZone, "UTC");
  assert.equal(f.demo.locale, "en-GB");
  const asOf = utc(f.demo.asOf);

  shape(f.coverage, ["start", "end", "completeness", "gaps"]);
  const start = utc(f.coverage.start),
    end = utc(f.coverage.end);
  assert.ok(start <= end && end <= asOf);
  assert.equal(f.coverage.completeness, "partial");
  assert.ok(Array.isArray(f.coverage.gaps));
  let lastEnd = start;
  for (const gap of f.coverage.gaps) {
    shape(gap, ["start", "end"]);
    const a = utc(gap.start),
      b = utc(gap.end);
    assert.ok(a >= lastEnd && b > a && b <= end, "ordered nonoverlapping coverage gaps");
    lastEnd = b;
  }

  unique(f.artwork, "key");
  for (const art of f.artwork) {
    shape(art, ["key", "provenance", "brief"]);
    id(art.key);
    text(art.brief);
    assert.equal(art.provenance, "synthetic-planned");
  }
  const artKeys = new Set(f.artwork.map((a) => a.key));
  unique(f.tracks, "id");
  for (const track of f.tracks) {
    shape(track, ["id", "title", "artist", "album", "durationMs", "artworkKey"]);
    id(track.id);
    text(track.title);
    text(track.artist);
    text(track.album);
    assert.ok(Number.isSafeInteger(track.durationMs) && track.durationMs > 0);
    assert.ok(track.artworkKey === null || artKeys.has(track.artworkKey));
  }
  const tracks = new Map(f.tracks.map((t) => [t.id, t]));
  const knownTrack = (trackId) => assert.ok(tracks.has(trackId), "known track reference");

  unique(f.plays, "id");
  for (const play of f.plays) {
    shape(play, ["id", "trackId", "playedAt"]);
    id(play.id);
    knownTrack(play.trackId);
    const time = utc(play.playedAt);
    assert.ok(time >= start && time <= end, "event inside known coverage");
    assert.ok(
      !f.coverage.gaps.some((g) => time >= utc(g.start) && time < utc(g.end)),
      "no event inside declared gap",
    );
  }
  unique(f.saved, "trackId");
  for (const saved of f.saved) {
    shape(saved, ["trackId", "savedAt"]);
    knownTrack(saved.trackId);
    assert.ok(utc(saved.savedAt) <= asOf);
  }
  unique(f.notes, "id");
  for (const note of f.notes) {
    shape(note, ["id", "trackId", "text", "writtenAt", "provenance"]);
    id(note.id);
    knownTrack(note.trackId);
    text(note.text);
    assert.ok(note.text.length <= 280);
    assert.ok(utc(note.writtenAt) <= asOf);
    assert.equal(note.provenance, "fictional");
  }
  unique(f.scenarios, "id");
  assert.deepEqual(
    f.scenarios.map((s) => s.state).sort(),
    [...STATES].sort(),
    "one example of every state",
  );
  for (const scenario of f.scenarios) {
    shape(scenario, ["id", "state", "trackId", "observedAt", "progressMs"]);
    id(scenario.id);
    if (["playing", "paused", "stale"].includes(scenario.state)) {
      knownTrack(scenario.trackId);
      const age = asOf - utc(scenario.observedAt);
      assert.ok(age >= 0);
      assert.ok(
        scenario.state === "stale" ? age >= 30_000 : age < 30_000,
        "honest freshness state",
      );
      assert.ok(Number.isSafeInteger(scenario.progressMs));
      assert.ok(
        scenario.progressMs >= 0 &&
          scenario.progressMs <= tracks.get(scenario.trackId).durationMs,
      );
    } else {
      assert.equal(scenario.trackId, null);
      assert.equal(scenario.observedAt, null);
      assert.equal(scenario.progressMs, null);
    }
  }
  shape(f.expected, ["recentPlayIds", "onRepeat", "returned", "emptyYear"]);
  assert.deepEqual(
    f.expected.recentPlayIds,
    recentPlays(f.plays).map((p) => p.id),
  );
  assert.deepEqual(f.expected.onRepeat, repeatCounts(f.plays, f.demo.asOf));
  shape(f.expected.returned, ["trackId", "previousPlayId", "gapDays"]);
  const now = f.scenarios.find((s) => s.state === "playing");
  const prior = recentPlays(
    f.plays.filter(
      (p) => p.trackId === now.trackId && utc(p.playedAt) < utc(now.observedAt),
    ),
  )[0];
  assert.ok(prior, "return requires an earlier recorded event");
  const gapDays = Math.floor((utc(now.observedAt) - utc(prior.playedAt)) / DAY);
  assert.ok(gapDays >= 90);
  assert.deepEqual(f.expected.returned, {
    trackId: now.trackId,
    previousPlayId: prior.id,
    gapDays,
  });
  assert.ok(Number.isInteger(f.expected.emptyYear));
  assert.ok(
    f.expected.emptyYear >= new Date(start).getUTCFullYear() &&
      f.expected.emptyYear <= new Date(asOf).getUTCFullYear(),
  );
  assert.ok(
    !f.plays.some((p) => new Date(p.playedAt).getUTCFullYear() === f.expected.emptyYear),
  );
  assert.ok(
    !/https?:\/\/|spotify:|access_token|refresh_token/i.test(JSON.stringify(f)),
    "offline, credential-free fixture",
  );
}
