import "../contract/render-loader.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const { RecordRoom } = await import("../../src/components/playhead/record-room.tsx");
const fixture = JSON.parse(
  readFileSync(new URL("../../contracts/p0/fixture-v0.1.json", import.meta.url)),
);
const render = (pack) => renderToStaticMarkup(createElement(RecordRoom, { pack }));

test("server render is repeatable, fictional, and opens Now and contains separate Journey and Vault surfaces", () => {
  const html = render(fixture);
  assert.equal(html, render(fixture));
  assert.match(html, /DEMO — Fictional music and listening history/);
  assert.match(html, /The Listener/);
  assert.equal((html.match(/class="stack-card"/g) || []).length, 16);
  assert.equal((html.match(/class="vault-record"/g) || []).length, 7);
  assert.match(html, /aria-label="Explore month"/);
  assert.match(html, /type="range"/);
  assert.match(html, /aria-label="Explore exact date"/);
  assert.match(html, /id="now" class="now-panel"/);
  assert.match(html, /id="journey" class="browse-panel" hidden=""/);
  assert.match(html, /id="vault" class="browse-panel" hidden=""/);
  assert.match(html, /aria-current="page">Now/);
  assert.match(html, /aria-label="Jump to recorded year"/);
  assert.match(html, />2022<\/button>/);
  assert.doesNotMatch(html, /<details class="journey-filters"/);
  assert.doesNotMatch(html, /<audio|<video|<iframe|href="https?:|src="https?:/);
});
for (const state of [
  "playing",
  "paused",
  "stale",
  "quiet",
  "empty",
  "loading",
  "error",
]) {
  test(`server presentation of ${state} uses an entire snapshot`, () => {
    const pack = structuredClone(fixture);
    const scenario = {
      ...fixture.scenarios.find((s) => s.state === state),
      id: "demo-playing",
    };
    pack.scenarios = [scenario];
    const html = render(pack);
    const hero = html.split('class="presence-hero"')[1].split("</section>")[0];
    const dock = html.split('class="presence-dock"')[1].split("</footer>")[0];
    assert.match(dock, new RegExp(`data-state="${state}"`));
    assert.match(hero, new RegExp(`data-state="${state}"`));
    if (["quiet", "empty", "loading", "error"].includes(state)) {
      assert.doesNotMatch(
        hero,
        /Glass Harbour|Paper Satellites|art-01|progress-track|<time/,
      );
      assert.match(hero, /neutral-cover/);
      assert.doesNotMatch(
        dock,
        /Glass Harbour|Paper Satellites|art-01|progress-track|<time/,
      );
    } else {
      assert.match(dock, /progress-track/);
      assert.match(
        hero,
        new RegExp(fixture.tracks.find((t) => t.id === scenario.trackId).title),
      );
    }
    if (state === "stale") assert.match(hero, /not live/);
    if (state === "error") assert.match(hero, /Retry demo/);
    if (state === "playing" || state === "paused")
      assert.match(hero, /Open listening view/);
    else assert.doesNotMatch(hero, /Open listening view/);
  });
}
test("every planned cover resolves to local original SVG with no external content", () => {
  for (const art of fixture.artwork) {
    const svg = readFileSync(
      new URL(`../../public/artwork/${art.key}.svg`, import.meta.url),
      "utf8",
    );
    assert.match(svg, /viewBox="0 0 600 600"/);
    assert.doesNotMatch(svg, /<script|<image|<foreignObject|href=|url\(/);
  }
});
