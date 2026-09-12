import "../contract/render-loader.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  drawerAt,
  dateMarkers,
  nearestPosition,
  timeWindow,
  nearestTime,
} from "../../src/lib/spotify/navigation.ts";
const { JourneyGallery } =
  await import("../../src/components/spotify/collection-gallery.tsx");

test("drawer boundaries cover every entry once, including the short last drawer", () => {
  for (const size of [0, 1, 19, 20, 21, 40, 50]) {
    const visited = new Set();
    for (let index = 0; index < size; index++) {
      const { start, end, index: selected } = drawerAt(size, index);
      assert.equal(selected, index);
      assert.ok(end - start <= 20 && start <= index && index < end);
      visited.add(selected);
    }
    assert.equal(visited.size, size);
  }
  assert.deepEqual(drawerAt(50, 49), { index: 49, start: 40, end: 50 });
  assert.equal(drawerAt(50, 100).index, 49);
  assert.equal(drawerAt(50, -1).index, 0);
  assert.equal(drawerAt(50, NaN).index, 0);
  assert.deepEqual(drawerAt(0, 8), { index: 0, start: 0, end: 0 });
});
test("date jumps preserve source order, repeated timestamps and UTC year boundaries", () => {
  const items = [
    "2026-01-01T00:01:00Z",
    "2026-01-01T00:01:00Z",
    "2025-12-31T23:59:00Z",
  ].map((at) => ({ at }));
  assert.deepEqual(dateMarkers(items), [
    { day: "2026-01-01", index: 0 },
    { day: "2025-12-31", index: 2 },
  ]);
  assert.deepEqual(dateMarkers([]), []);
});
test("scroll selection uses measured coordinates and stable tie order", () => {
  assert.equal(nearestPosition([-200, 18, 540], 18), 1);
  assert.equal(nearestPosition([-200, 18, 540], 600), 2);
  assert.equal(nearestPosition([0, 100], 50), 0);
  assert.equal(nearestPosition([40], 0), 0);
});
const { VaultGallery } = await import("../../src/components/spotify/vault-gallery.tsx");

const items = Array.from({ length: 50 }, (_, index) => ({
  at: "2024-06-03T10:00:00Z",
  track: {
    title: `Fictional record ${index}`,
    artist: "Sample artist",
    album: "Sample collection",
    artwork: null,
    url: "https://open.spotify.com/track/AAAAAAAAAAAAAAAAAAAAAA",
    durationMs: 180000,
  },
}));
test("Vault is a saved cover wall, without Journey chronology or layout controls", () => {
  const render = () => renderToStaticMarkup(createElement(VaultGallery, { items }));
  const html = render();
  assert.equal(html, render());
  assert.equal((html.match(/class="vault-record vault-group"/g) || []).length, 1);
  assert.match(html, /Saved record collection/);
  assert.match(html, /Browse saved songs: Sample artist/);
  assert.match(html, /Browse saved collection/);
  assert.match(html, /All songs/);
  assert.match(html, /Albums/);
  assert.match(html, /1–1 of 1 artists/);
  assert.match(html, /From this loaded page · 50 saved songs/);
  assert.doesNotMatch(
    html,
    /type="range"|Listening chronology|PLAYED|DRAWER|Fictional record 20</,
  );
});
test("Journey exposes January and time milestones, only one time axis per layout", () => {
  const january = items.slice(0, 3).map((item, index) => ({
    ...item,
    at: ["2026-01-01T00:01:00Z", "2026-01-01T00:00:00Z", "2025-12-31T23:59:00Z"][index],
  }));
  for (const layout of ["stack", "shelf"]) {
    const render = () =>
      renderToStaticMarkup(createElement(JourneyGallery, { items: january, layout }));
    const html = render();
    assert.equal(html, render());
    assert.match(html, /January 2026/);
    assert.equal((html.match(/type="range"/g) || []).length, 1);
    assert.match(html, /1767225540000/);
    assert.match(html, /1767225660000/);
    assert.equal(html.includes("Listening chronology"), layout === "stack");
    assert.doesNotMatch(
      html,
      /saved dates|Record position|DRAWER|Saved record collection/,
    );
  }
});
test("time selection uses actual dates and keeps gaps, ties and same-time events stable", () => {
  const entries = [
    "2026-01-01T00:01:00Z",
    "2026-01-01T00:01:00Z",
    "2025-12-01T12:00:00Z",
  ].map((at) => ({ at }));
  const window = timeWindow(entries);
  assert.equal(window.start, Date.parse(entries[2].at));
  assert.equal(window.end, Date.parse(entries[0].at));
  assert.equal(nearestTime(entries, window.start), 2);
  assert.equal(nearestTime(entries, window.end), 0);
  assert.equal(nearestTime(entries, window.start - 1000), 2);
  assert.equal(nearestTime(entries, (window.start + window.end) / 2), 0);
  assert.deepEqual(timeWindow([]), { start: 0, end: 0 });
});
test("empty and same-time windows do not invent a time range", () => {
  const empty = renderToStaticMarkup(
    createElement(JourneyGallery, { items: [], layout: "shelf" }),
  );
  assert.doesNotMatch(empty, /type="range"/);
  for (const count of [1, 3]) {
    const html = renderToStaticMarkup(
      createElement(JourneyGallery, { items: items.slice(0, count), layout: "shelf" }),
    );
    assert.match(html, /disabled=""/);
    assert.match(html, /June 2024/);
    assert.equal((html.match(/class="live-record"/g) || []).length, count);
    assert.doesNotMatch(html, /Vertical listening/);
  }
});

test("Vault groups exact credits without splitting names or merging unrelated album titles", async () => {
  const { groupSaved } = await import("../../src/lib/spotify/vault.ts");
  const saved = [
    ["Artist, With Comma", "Shared title"],
    ["Another artist", "Shared title"],
    ["Artist, With Comma", "Different album"],
    ["Artist, With Comma", "Shared title"],
  ].map(([artist, album], index) => ({
    ...items[index],
    track: { ...items[index].track, artist, album },
  }));
  const before = JSON.stringify(saved);
  const artists = groupSaved(saved, "artists");
  assert.equal(artists.length, 2);
  assert.deepEqual(artists[0].items, [saved[0], saved[2], saved[3]]);
  const albums = groupSaved(saved, "albums");
  assert.equal(albums.length, 3);
  assert.notEqual(albums[0].key, albums[1].key);
  assert.deepEqual(albums[0].items, [saved[0], saved[3]]);
  assert.equal(albums.flatMap((group) => group.items).length, saved.length);
  assert.equal(albums[0].items[1], saved[3]);
  assert.deepEqual(groupSaved([], "artists"), []);
  assert.equal(JSON.stringify(saved), before);
});
