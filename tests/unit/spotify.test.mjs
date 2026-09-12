import test from "node:test";
import assert from "node:assert/strict";
import {
  LocalPilot,
  SCOPE,
  REDIRECT,
  ORIGIN,
  challenge,
  configured,
  allowedRequest,
} from "../../src/lib/spotify/pilot.ts";
import {
  projectPlayback,
  retryDelay,
  estimateProgress,
} from "../../src/lib/spotify/presence.ts";
const sample = () => ({
  currently_playing_type: "track",
  is_playing: true,
  progress_ms: 12000,
  timestamp: 999,
  device: { id: "private-device" },
  item: {
    id: "a".repeat(22),
    type: "track",
    name: "Test recording",
    duration_ms: 200000,
    artists: [{ name: "Test artist", secret: "private" }],
    album: { name: "Test album", images: [{ url: "https://i.scdn.co/image/abc123" }] },
    secret: "private",
  },
  token: "private",
});
const token = () =>
  Response.json({
    access_token: "synthetic-test-token",
    token_type: "Bearer",
    scope: SCOPE,
    expires_in: 3600,
    refresh_token: "discard-this-synthetic-value",
  });
async function setup(playback, getNow = () => 100000) {
  let calls = 0;
  const requests = [];
  const pilot = new LocalPilot(async (url, options) => {
    requests.push({ url, options });
    if (url.includes("/api/token")) return token();
    calls++;
    return playback(url, options);
  }, getNow);
  const tx = pilot.begin("b".repeat(32));
  const params = new URL(tx.url).searchParams;
  const id = await pilot.complete(
    tx.id,
    params.get("state"),
    "synthetic-code",
    "b".repeat(32),
  );
  assert.ok(id);
  return { pilot, id, tx, params, requests, calls: () => calls };
}
test("PKCE uses the RFC S256 vector; random verifier and callback/scope are bound", async () => {
  assert.equal(
    challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
  const s = await setup(() => Response.json(sample()));
  assert.equal(s.params.get("redirect_uri"), REDIRECT);
  assert.equal(s.params.get("scope"), SCOPE);
  assert.equal(s.params.get("code_challenge_method"), "S256");
  const form = s.requests[0].options.body;
  assert.match(form.get("code_verifier"), /^[\w-]{43}$/);
  assert.equal(challenge(form.get("code_verifier")), s.params.get("code_challenge"));
  assert.equal(form.has("client_secret"), false);
  assert.notEqual(s.id, s.tx.id);
  s.pilot.disconnect(s.id);
});
test("configuration requires explicit local opt-in and a valid client id", () => {
  assert.equal(configured({}), false);
  assert.equal(
    configured({ PLAYHEAD_LOCAL_SPOTIFY: "1", SPOTIFY_CLIENT_ID: "invalid" }),
    false,
  );
  assert.equal(
    configured({ PLAYHEAD_LOCAL_SPOTIFY: "1", SPOTIFY_CLIENT_ID: "a".repeat(32) }),
    true,
  );
});
test("host/origin gate rejects foreign, missing POST origin and same-site cross-port access", () => {
  const req = (method, headers = {}, url = `${ORIGIN}/api/spotify/now`) =>
    new Request(url, { method, headers: { host: "127.0.0.1:3000", ...headers } });
  assert.equal(allowedRequest(req("POST")), false);
  assert.equal(
    allowedRequest(req("GET", {}, "http://localhost:3000/api/spotify/now")),
    true,
  );
  assert.equal(allowedRequest(req("GET", { host: "localhost:3000" })), false);
  assert.equal(allowedRequest(req("POST", { origin: ORIGIN })), true);
  assert.equal(allowedRequest(req("POST", { origin: "http://evil.test" })), false);
  assert.equal(allowedRequest(req("GET", { host: "evil.test" })), false);
  assert.equal(allowedRequest(req("GET", { origin: "http://127.0.0.1:4000" })), false);
  assert.equal(allowedRequest(req("GET", { "sec-fetch-site": "cross-site" })), false);
  assert.equal(allowedRequest(req("GET", { "sec-fetch-site": "same-site" })), false);
  assert.equal(
    allowedRequest(req("GET", { "sec-fetch-site": "cross-site" }), true),
    true,
  );
  assert.equal(
    allowedRequest(req("GET", {}, "https://example.com/api/spotify/now")),
    false,
  );
});
test("invalid state/cookie/expired/replayed authorization never exchanges another token", async () => {
  let now = 0,
    calls = 0;
  const pilot = new LocalPilot(
    async () => {
      calls++;
      return token();
    },
    () => now,
  );
  const tx = pilot.begin("a".repeat(32)),
    state = new URL(tx.url).searchParams.get("state");
  assert.equal(await pilot.complete("wrong-cookie", state, "code", "a"), null);
  assert.equal(await pilot.complete(tx.id, "wrong-state", "code", "a"), null);
  assert.equal(await pilot.complete(tx.id, state, "code", "a"), null);
  assert.equal(calls, 0);
  const next = pilot.begin("a"),
    nextState = new URL(next.url).searchParams.get("state");
  now = 600000;
  assert.equal(await pilot.complete(next.id, nextState, "code", "a"), null);
  assert.equal(calls, 0);
  const last = pilot.begin("a"),
    lastState = new URL(last.url).searchParams.get("state");
  const id = await pilot.complete(last.id, lastState, "code", "a");
  assert.ok(id);
  assert.equal(await pilot.complete(last.id, lastState, "code", "a"), null);
  assert.equal(calls, 1);
  pilot.disconnect(id);
});
test("incomplete permissions, malformed token, exchange failure and cancellation fail closed", async () => {
  for (const response of [
    () =>
      Response.json({
        access_token: "test",
        token_type: "Bearer",
        scope: "user-modify-playback-state",
        expires_in: 3600,
      }),
    () => Response.json({}),
    () => new Response(null, { status: 400 }),
    () => {
      throw new Error("synthetic network failure");
    },
  ]) {
    const pilot = new LocalPilot(response);
    const tx = pilot.begin("a");
    assert.equal(
      await pilot.complete(tx.id, new URL(tx.url).searchParams.get("state"), "code", "a"),
      null,
    );
  }
  let finish;
  const pilot = new LocalPilot(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const tx = pilot.begin("a");
  const pending = pilot.complete(
    tx.id,
    new URL(tx.url).searchParams.get("state"),
    "code",
    "a",
  );
  pilot.cancelTransaction(tx.id);
  finish(token());
  assert.equal(await pending, null);
});
test("projection uses an explicit allowlist, verified URL and observation clock", () => {
  const dto = projectPlayback(sample(), 1234);
  assert.deepEqual(Object.keys(dto).sort(), [
    "observedAt",
    "progressMs",
    "retryAfterMs",
    "state",
    "track",
  ]);
  assert.deepEqual(Object.keys(dto.track).sort(), [
    "album",
    "artist",
    "artwork",
    "durationMs",
    "title",
    "url",
  ]);
  assert.equal(dto.observedAt, 1234);
  assert.equal(dto.state, "playing");
  assert.equal(dto.track.url, `https://open.spotify.com/track/${"a".repeat(22)}`);
  assert.doesNotMatch(
    JSON.stringify(dto),
    /private|device|token|timestamp|refresh|secret/,
  );
});
test("private, local, episode, null and malformed playback clear the full projection", () => {
  const inputs = [
    null,
    {},
    { ...sample(), item: null },
    { ...sample(), currently_playing_type: "episode" },
    { ...sample(), device: { is_private_session: true } },
    { ...sample(), item: { ...sample().item, is_local: true } },
    { ...sample(), progress_ms: null },
    { ...sample(), is_playing: "true" },
    { ...sample(), item: { ...sample().item, duration_ms: NaN } },
  ];
  for (const input of inputs) {
    const dto = projectPlayback(input, 100);
    assert.equal(dto.track, null);
    assert.equal(dto.progressMs, null);
  }
});
test("unsafe artwork URLs are omitted and progress clamps without inventing a song", () => {
  const input = sample();
  input.item.album.images = [
    { url: "https://i.scdn.co.evil.test/image/abc" },
    { url: "http://127.0.0.1/private" },
  ];
  input.progress_ms = 300000;
  const dto = projectPlayback(input, 100);
  assert.equal(dto.track.artwork, null);
  assert.equal(dto.progressMs, 200000);
  assert.equal(estimateProgress(dto, 20000), 200000);
  assert.equal(estimateProgress(dto, 30000), null);
  dto.state = "paused";
  dto.progressMs = 1000;
  assert.equal(estimateProgress(dto, 60000), 1000);
  assert.equal(estimateProgress(dto, 90000), null);
});
test("concurrent readers share one upstream request; cache expires before next fetch", async () => {
  let now = 100000,
    finish;
  const s = await setup(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    () => now,
  );
  const one = s.pilot.presence(s.id),
    two = s.pilot.presence(s.id);
  assert.equal(s.calls(), 1);
  finish(Response.json(sample()));
  assert.deepEqual(await one, await two);
  await s.pilot.presence(s.id);
  assert.equal(s.calls(), 1);
  now += 15000;
  const next = s.pilot.presence(s.id);
  assert.equal(s.calls(), 2);
  finish(Response.json(sample()));
  await next;
  s.pilot.disconnect(s.id);
});
test("401 clears session; 204/403/500/network errors expose no old content", async () => {
  for (const [code, expected] of [
    [401, "disconnected"],
    [204, "empty"],
    [403, "restricted"],
    [500, "error"],
  ]) {
    const s = await setup(() => new Response(null, { status: code }));
    const result = await s.pilot.presence(s.id);
    assert.equal(result.state, expected);
    assert.equal(result.track, null);
    s.pilot.disconnect(s.id);
  }
  const s = await setup(() => {
    throw new Error("synthetic network failure");
  });
  assert.equal((await s.pilot.presence(s.id)).state, "error");
  s.pilot.disconnect(s.id);
});
test("Retry-After parses seconds/dates and quota survives reconnect attempts", async () => {
  assert.equal(retryDelay("120", 0), 120000);
  assert.equal(retryDelay("Thu, 01 Jan 1970 00:02:00 GMT", 0), 120000);
  assert.equal(retryDelay(null, 0), 60000);
  assert.equal(retryDelay("not-a-date", 0), 60000);
  let now = 100000;
  const s = await setup(
    () => new Response(null, { status: 429, headers: { "Retry-After": "120" } }),
    () => now,
  );
  assert.equal((await s.pilot.presence(s.id)).state, "rate-limited");
  now += 60000;
  assert.equal((await s.pilot.presence(s.id)).retryAfterMs, 60000);
  assert.equal(s.calls(), 1);
  const tx = s.pilot.begin("a"),
    next = await s.pilot.complete(
      tx.id,
      new URL(tx.url).searchParams.get("state"),
      "code",
      "a",
    );
  assert.equal((await s.pilot.presence(next)).state, "rate-limited");
  assert.equal(s.calls(), 1);
  s.pilot.disconnect(s.id);
  s.pilot.disconnect(next);
});
for (const action of ["quiet", "disconnect", "expire"]) {
  test(`${action} during fetch cannot republish the old record`, async () => {
    let finish,
      signal,
      now = 100000;
    const s = await setup(
      (url, options) => {
        signal = options.signal;
        return new Promise((resolve) => {
          finish = resolve;
        });
      },
      () => now,
    );
    const pending = s.pilot.presence(s.id);
    if (action === "quiet") s.pilot.setQuiet(s.id, true);
    else if (action === "disconnect") s.pilot.disconnect(s.id);
    else now += 3600000;
    finish(Response.json(sample()));
    const result = await pending;
    assert.equal(result.track, null);
    assert.equal(result.state, action === "quiet" ? "quiet" : "disconnected");
    assert.equal(signal.aborted, true);
    s.pilot.disconnect(s.id);
  });
}
test("quiet/resume preserves minimum polling interval and unknown sessions do no I/O", async () => {
  const s = await setup(() => Response.json(sample()));
  await s.pilot.presence(s.id);
  assert.equal(s.pilot.setQuiet(s.id, true).track, null);
  assert.equal((await s.pilot.presence(s.id)).state, "quiet");
  s.pilot.setQuiet(s.id, false);
  assert.equal((await s.pilot.presence(s.id)).track, null);
  assert.equal(s.calls(), 1);
  assert.equal((await s.pilot.presence("unknown")).state, "disconnected");
  assert.equal(s.calls(), 1);
  s.pilot.disconnect(s.id);
});
