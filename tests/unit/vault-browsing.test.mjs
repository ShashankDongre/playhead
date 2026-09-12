import "../contract/render-loader.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  sortSaved,
  sortGroups,
  groupSaved,
  toggleRepeat,
  repeatPicks,
} from "../../src/lib/spotify/vault.ts";
const { RoomAbout } = await import("../../src/components/spotify/room-about.tsx");

const item = (title, artist, album, at, url = title) => ({
  at,
  track: { title, artist, album, url, artwork: null, durationMs: 100000 },
});
const saved = [
  item("Z", "Zulu", "Same album", "2024-01-01T00:00:00Z"),
  item("B", "Alpha", "Same album", "2026-01-01T00:00:00Z"),
  item("A", "Alpha", "Earlier album", "2025-01-01T00:00:00Z"),
];

test("saved-date, artist and album sorts preserve records, tie order and input", () => {
  const before = JSON.stringify(saved);
  assert.deepEqual(
    sortSaved(saved, "saved").map((x) => x.track.title),
    ["B", "A", "Z"],
  );
  assert.deepEqual(
    sortSaved(saved, "artist").map((x) => x.track.title),
    ["A", "B", "Z"],
  );
  assert.deepEqual(
    sortSaved(saved, "album").map((x) => x.track.title),
    ["A", "B", "Z"],
  );
  const tied = [saved[0], { ...saved[0], track: { ...saved[0].track, url: "other" } }];
  for (const order of ["saved", "artist", "album"]) {
    assert.deepEqual(sortSaved(tied, order), tied);
    assert.deepEqual(sortSaved([], order), []);
  }
  assert.equal(JSON.stringify(saved), before);
});

test("artist and album indexes sort A–Z without coalescing different credits", () => {
  assert.deepEqual(
    sortGroups(groupSaved(saved, "artists")).map((x) => x.title),
    ["Alpha", "Zulu"],
  );
  const groups = groupSaved(saved, "albums");
  const sorted = sortGroups(groups);
  assert.deepEqual(
    sorted.map((x) => [x.title, x.subtitle]),
    [
      ["Earlier album", "Alpha"],
      ["Same album", "Alpha"],
      ["Same album", "Zulu"],
    ],
  );
  assert.equal(groups[0].subtitle, "Zulu");
});

test("On repeat is explicit curation, not a count or inference from duplicated observations", () => {
  const empty = new Set();
  assert.deepEqual(repeatPicks([...saved, saved[0]], empty), []);
  const picked = toggleRepeat(empty, "B");
  assert.equal(empty.size, 0);
  assert.deepEqual(repeatPicks(saved, picked), [saved[1]]);
  const removed = toggleRepeat(picked, "B");
  assert.deepEqual(repeatPicks(saved, removed), []);
  assert.equal(picked.has("B"), true);
  assert.deepEqual(repeatPicks([], picked), []);
  assert.deepEqual(repeatPicks(saved, new Set(["not-in-loaded-page"])), []);
});

test("About leads with product, keeps setup in disclosures and states temporary curation", () => {
  const render = () =>
    renderToStaticMarkup(createElement(RoomAbout, { hidden: false, state: "playing" }));
  const html = render();
  assert.equal(render(), html);
  assert.match(html, /Spotify connected/);
  assert.match(html, /Picked|mark yourself/);
  assert.match(html, /Nothing is published for visitors/);
  assert.match(html, /<details><summary>Connection setup<\/summary>/);
  assert.equal((html.match(/<details>/g) || []).length, 3);
  assert.ok(html.indexOf("THE IDEA BEHIND PLAYHEAD") < html.indexOf("Connection setup"));
  assert.doesNotMatch(html, /<details open/);
});

test("About does not claim a healthy connection for failed or absent states", () => {
  for (const state of [
    "loading",
    "disconnected",
    "unconfigured",
    "restricted",
    "error",
    "rate-limited",
  ]) {
    const html = renderToStaticMarkup(createElement(RoomAbout, { hidden: true, state }));
    assert.doesNotMatch(html, /Spotify connected/);
    assert.match(html, /hidden=""/);
  }
});
