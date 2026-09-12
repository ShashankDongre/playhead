import "../contract/render-loader.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  drawerAt,
  dateMarkers,
  nearestPosition,
} from "../../src/lib/spotify/navigation.ts";
const { CollectionGallery } =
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
test("collection SSR caps visible set, exposes temporal semantics, and is repeatable", () => {
  const render = () =>
    renderToStaticMarkup(
      createElement(CollectionGallery, {
        items,
        kind: "vault",
        layout: "stack",
        offset: 50,
      }),
    );
  const html = render();
  assert.equal(html, render());
  assert.equal((html.match(/class="live-record"/g) || []).length, 20);
  assert.match(html, /DRAWER 2 · 1/);
  assert.match(html, /Explore saved records/);
  assert.match(html, /Vertical record position/);
  assert.match(html, /saved dates/);
  assert.match(html, /Artwork unavailable/);
  assert.doesNotMatch(html, /Fictional record 20<|<dialog|crxemulator/);
});
test("empty and single-record galleries have no invented timeline positions", () => {
  const empty = renderToStaticMarkup(
    createElement(CollectionGallery, {
      items: [],
      kind: "recent",
      layout: "shelf",
      offset: 0,
    }),
  );
  assert.doesNotMatch(empty, /type="range"/);
  const one = renderToStaticMarkup(
    createElement(CollectionGallery, {
      items: items.slice(0, 1),
      kind: "recent",
      layout: "shelf",
      offset: 0,
    }),
  );
  assert.match(one, /max="0" disabled=""/);
  assert.match(one, /played dates/);
  assert.doesNotMatch(one, /Vertical record position/);
});
