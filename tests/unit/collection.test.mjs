import test from "node:test";
import assert from "node:assert/strict";
import { LocalPilot, SCOPE, COLLECTION_SCOPE } from "../../src/lib/spotify/pilot.ts";
import { projectCollection, validOffset } from "../../src/lib/spotify/collection.ts";

const start = Date.parse("2026-09-12T10:00:00Z");
const track = () => ({
  id: "a".repeat(22),
  type: "track",
  name: "Synthetic record",
  artists: [{ name: "Synthetic artist" }],
  album: { name: "Synthetic album", images: [{ url: "https://i.scdn.co/image/abc" }] },
  duration_ms: 200000,
  secret: "must-not-leak",
});
const item = () => ({
  track: track(),
  played_at: "2026-09-11T20:00:00Z",
  added_at: "2022-05-10T12:00:00Z",
  context: { secret: "must-not-leak" },
});
const data = (offset = 0) => ({ items: [item()], offset, total: 1 });
async function setup(handler, options = {}) {
  let now = start,
    calls = 0;
  const requested = options.basic ? SCOPE : COLLECTION_SCOPE;
  const pilot = new LocalPilot(
    async (url, init) => {
      if (url.includes("/api/token"))
        return Response.json({
          access_token: "synthetic",
          token_type: "Bearer",
          scope: options.returnScope ?? requested.split(" ").reverse().join(" "),
          expires_in: 3600,
        });
      calls++;
      return handler(url, init);
    },
    () => now,
  );
  const tx = pilot.begin("b".repeat(32), "", !options.basic);
  assert.equal(new URL(tx.url).searchParams.get("scope"), requested);
  const id = await pilot.complete(
    tx.id,
    new URL(tx.url).searchParams.get("state"),
    "synthetic",
    "b".repeat(32),
  );
  return {
    pilot,
    id,
    calls: () => calls,
    advance: (n) => {
      now += n;
    },
  };
}
test("optional collection consent is bound to transaction; scope ordering is immaterial", async () => {
  const s = await setup(() => Response.json(data()));
  assert.ok(s.id);
  s.pilot.disconnect(s.id);
  for (const scope of [SCOPE, `${COLLECTION_SCOPE} user-modify-playback-state`]) {
    const denied = await setup(() => Response.json(data()), { returnScope: scope });
    assert.equal(denied.id, null);
  }
});
test("basic connection never requests a collection without additional consent", async () => {
  const s = await setup(
    () => {
      throw Error("must not fetch");
    },
    { basic: true },
  );
  assert.equal((await s.pilot.collection(s.id, "recent")).state, "scope-required");
  assert.equal(s.calls(), 0);
  s.pilot.disconnect(s.id);
});
test("collection projection drops private fields, bad dates, unavailable/local tracks and unsafe art", () => {
  const payload = {
    items: [
      item(),
      { ...item(), played_at: "2026-02-30T12:00:00Z" },
      { ...item(), track: { ...track(), is_local: true } },
      { ...item(), played_at: "2099-01-01T00:00:00Z" },
    ],
  };
  const p = projectCollection(payload, "recent", 0, start);
  assert.equal(p.items.length, 1);
  assert.deepEqual(Object.keys(p.items[0]).sort(), ["at", "track"]);
  assert.doesNotMatch(JSON.stringify(p), /secret|context|must-not-leak|added_at/);
  assert.equal(p.nextOffset, null);
  assert.equal(
    projectCollection({ items: Array(51).fill(item()) }, "recent", 0, start).state,
    "error",
  );
  const bad = item();
  bad.track.album.images[0].url = "https://foreign.test/image";
  assert.equal(
    projectCollection({ items: [bad] }, "recent", 0, start).items[0].track.artwork,
    null,
  );
});
test("vault pagination uses validated offsets, not provider next URLs or filtered row count", () => {
  for (const bad of ["-50", "1", "050", "5e1", "1000050", "50&url=x", "", "50.0"])
    assert.equal(validOffset(bad), null);
  assert.equal(validOffset("1000000"), 1000000);
  const payload = {
    items: Array.from({ length: 50 }, item),
    total: 101,
    offset: 0,
    next: "https://foreign.test/steal",
  };
  payload.items[0].track = null;
  const p = projectCollection(payload, "vault", 0, start);
  assert.equal(p.items.length, 49);
  assert.equal(p.nextOffset, 50);
  assert.equal(projectCollection(payload, "vault", 50, start).state, "error");
  assert.equal(
    projectCollection({ ...payload, total: "101" }, "vault", 0, start).state,
    "error",
  );
});
test("same collection requests coalesce and cached pages do not refetch; other pages are paced", async () => {
  let resolve;
  const s = await setup(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const a = s.pilot.collection(s.id, "recent"),
    b = s.pilot.collection(s.id, "recent");
  assert.equal((await s.pilot.collection(s.id, "vault")).state, "waiting");
  assert.equal(s.calls(), 1);
  resolve(Response.json(data()));
  assert.deepEqual(await a, await b);
  assert.equal((await s.pilot.collection(s.id, "recent")).state, "ready");
  assert.equal(s.calls(), 1);
  assert.equal((await s.pilot.collection(s.id, "vault")).state, "waiting");
  s.pilot.disconnect(s.id);
});
for (const action of ["quiet", "disconnect", "expire"])
  test(`collection response cannot republish after ${action}`, async () => {
    let resolve;
    const s = await setup(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    const pending = s.pilot.collection(s.id, "recent");
    if (action === "quiet") s.pilot.setQuiet(s.id, true);
    else if (action === "disconnect") s.pilot.disconnect(s.id);
    else s.advance(3600001);
    resolve(Response.json(data()));
    const p = await pending;
    assert.equal(p.state, action === "quiet" ? "quiet" : "disconnected");
    assert.equal(p.items.length, 0);
    s.pilot.disconnect(s.id);
  });
test("collection 429 pauses Now as well; 401 deletes the session", async () => {
  const s = await setup(
    () => new Response(null, { status: 429, headers: { "Retry-After": "90" } }),
  );
  assert.equal((await s.pilot.collection(s.id, "vault")).retryAfterMs, 90000);
  assert.equal((await s.pilot.presence(s.id)).state, "rate-limited");
  assert.equal(s.calls(), 1);
  s.pilot.disconnect(s.id);
  const denied = await setup(() => new Response(null, { status: 401 }));
  assert.equal(
    (await denied.pilot.collection(denied.id, "recent")).state,
    "disconnected",
  );
  assert.equal((await denied.pilot.presence(denied.id)).state, "disconnected");
});
test("process budget caps collection traversal and Now at 20 API starts per rolling minute", async () => {
  const s = await setup((url) =>
    Response.json({
      items: [],
      offset: Number(new URL(url).searchParams.get("offset")),
      total: 10000,
    }),
  );
  for (let i = 0; i < 20; i++) {
    await s.pilot.collection(s.id, "vault", i * 50);
    if (i < 19) s.advance(3000);
  }
  assert.equal(s.calls(), 20);
  assert.equal((await s.pilot.presence(s.id)).state, "rate-limited");
  assert.equal(s.calls(), 20);
  s.advance(3000);
  await s.pilot.collection(s.id, "vault", 1000);
  assert.equal(s.calls(), 21);
  s.pilot.disconnect(s.id);
});
