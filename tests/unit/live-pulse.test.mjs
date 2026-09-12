import "../contract/render-loader.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { remainingPlayback } from "../../src/lib/spotify/pulse.ts";
const { LivePulse } = await import("../../src/components/spotify/live-pulse.tsx");
const snapshot = {
  state: "playing",
  observedAt: 1000000,
  progressMs: 60000,
  retryAfterMs: 15000,
  track: {
    title: "Fictional song",
    artist: "Sample artist",
    album: "Sample album",
    durationMs: 180000,
    url: "https://open.spotify.com/track/AAAAAAAAAAAAAAAAAAAAAA",
    artwork: null,
  },
};

test("Pulse estimates remaining time from the same snapshot without inventing a next song", () => {
  assert.equal(remainingPlayback(snapshot, 0), 120000);
  assert.equal(remainingPlayback(snapshot, 10000), 110000);
  assert.equal(remainingPlayback(snapshot, -5), 120000);
  assert.equal(remainingPlayback({ ...snapshot, progressMs: 179000 }, 5000), 0);
  assert.equal(remainingPlayback(snapshot, 30000), null);
  assert.equal(remainingPlayback(snapshot, NaN), null);
});
test("Pulse freezes when paused and clears at expiry or in every non-playback state", () => {
  const paused = { ...snapshot, state: "paused" };
  assert.equal(remainingPlayback(paused, 20000), 120000);
  assert.equal(remainingPlayback(paused, 90000), null);
  for (const state of [
    "empty",
    "quiet",
    "disconnected",
    "unconfigured",
    "restricted",
    "rate-limited",
    "error",
    "unsupported",
  ]) {
    assert.equal(remainingPlayback({ ...snapshot, state }, 0), null);
  }
  assert.equal(remainingPlayback({ ...snapshot, track: null }, 0), null);
  assert.equal(remainingPlayback({ ...snapshot, progressMs: null }, 0), null);
});
test("Pulse render is repeatable, attributed and labels estimation without historical claims", () => {
  const render = (value = snapshot) =>
    renderToStaticMarkup(createElement(LivePulse, { snapshot: value }));
  assert.equal(render(), render());
  assert.match(render(), /Estimated 2:00 remaining in this track/);
  assert.match(render(), /Live playback pulse/);
  assert.match(render(), /data-active="true"/);
  assert.match(render(), /https:\/\/open.spotify.com\/track\//);
  assert.doesNotMatch(render(), /play count|first heard|BPM|unheard for|On repeat/);
  const quiet = render({ ...snapshot, state: "quiet" });
  assert.match(quiet, /Remaining time unavailable/);
  assert.doesNotMatch(quiet, /Sample artist|2:00/);
});
