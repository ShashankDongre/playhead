/** Boot the production build and exercise HTTP guards. No external requests/consent. */
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { get } from "node:http";
const origin = "http://127.0.0.1:3000";
const request = (path, options) =>
  fetch(`${origin}${path}`, { redirect: "manual", ...options });
async function run(enabled) {
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3000",
    ],
    {
      env: {
        ...process.env,
        PLAYHEAD_LOCAL_SPOTIFY: enabled ? "1" : "0",
        SPOTIFY_CLIENT_ID: "a".repeat(32),
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  const exited = once(server, "exit");
  server.stdout.on("data", (data) => {
    output += data;
  });
  server.stderr.on("data", (data) => {
    output += data;
  });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Local server startup timed out")),
        15000,
      );
      const ready = (data) => {
        if (data.toString().includes("Ready")) {
          clearTimeout(timer);
          resolve();
        }
      };
      server.stdout.on("data", ready);
      server.once("exit", () => {
        clearTimeout(timer);
        reject(new Error("Local server exited before ready (is port 3000 in use?)"));
      });
    });
    for (const path of ["/", "/live"]) {
      const response = await request(path);
      assert.equal(response.status, 200);
      assert.match(await response.text(), /PLAYHEAD/);
      if (path === "/live")
        // A native same-origin form needs its real Origin, not the null Origin
        // produced by no-referrer. This checks the served policy, not a browser.
        assert.equal(response.headers.get("referrer-policy"), "same-origin");
    }
    let response = await request("/api/spotify/now");
    assert.equal(response.status, enabled ? 200 : 503);
    assert.equal(
      (await response.json()).state,
      enabled ? "disconnected" : "unconfigured",
    );
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    for (const headers of [{}, { Origin: "null" }, { Origin: "https://foreign.test" }]) {
      response = await request("/api/spotify/connect", { method: "POST", headers });
      assert.equal(response.status, 403);
    }
    // Node fetch replaces Host; use raw HTTP to actually send the hostile header.
    const hostileStatus = await new Promise((resolve, reject) => {
      get(
        `${origin}/api/spotify/now`,
        { headers: { Host: "foreign.test" } },
        (response) => {
          response.resume();
          resolve(response.statusCode);
        },
      ).on("error", reject);
    });
    assert.equal(hostileStatus, 403);
    response = await request("/api/spotify/disconnect", {
      method: "POST",
      headers: { Origin: origin },
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).state, "disconnected");
    assert.match(response.headers.get("set-cookie"), /HttpOnly/);
    assert.match(response.headers.get("set-cookie"), /SameSite=lax/i);
    if (enabled) {
      response = await request("/api/spotify/connect", {
        method: "POST",
        headers: { Origin: origin },
      });
      assert.equal(response.status, 303);
      assert.equal(response.headers.get("referrer-policy"), "no-referrer");
      const auth = new URL(response.headers.get("location"));
      assert.equal(auth.origin, "https://accounts.spotify.com");
      assert.equal(
        auth.searchParams.get("redirect_uri"),
        `${origin}/api/spotify/callback`,
      );
      assert.equal(auth.searchParams.get("scope"), "user-read-currently-playing");
      assert.equal(auth.searchParams.get("code_challenge_method"), "S256");
      const cookie = response.headers
        .getSetCookie()
        .find((c) => c.startsWith("ph_oauth="))
        .split(";")[0];
      response = await request(
        "/api/spotify/callback?state=invalid&code=synthetic-invalid-code",
        { headers: { Cookie: cookie } },
      );
      assert.equal(response.status, 303);
      assert.equal(response.headers.get("referrer-policy"), "no-referrer");
      assert.equal(response.headers.get("location"), `${origin}/live?connection=failed`);
      assert.ok(
        response.headers.getSetCookie().every((c) => !c.startsWith("ph_session=")),
      );
      response = await request("/api/spotify/quiet", {
        method: "POST",
        headers: { Origin: origin },
      });
      assert.equal((await response.json()).state, "disconnected");
      for (const kind of ["recent", "vault"]) {
        response = await request(`/api/spotify/${kind}`);
        assert.equal(response.status, 200);
        assert.deepEqual((await response.json()).items, []);
        assert.equal(response.headers.get("referrer-policy"), "no-referrer");
        response = await request(`/api/spotify/${kind}`, {
          headers: { "Sec-Fetch-Site": "cross-site" },
        });
        assert.equal(response.status, 403);
      }
      for (const query of [
        "offset=-1",
        "offset=50&offset=100",
        "offset=1",
        "offset=1000050",
      ]) {
        response = await request(`/api/spotify/vault?${query}`);
        assert.equal(response.status, 400);
      }
      response = await request("/api/spotify/connect", {
        method: "POST",
        headers: { Origin: origin },
        body: new URLSearchParams({ collection: "1" }),
      });
      assert.equal(response.status, 303);
      assert.deepEqual(
        new URL(response.headers.get("location")).searchParams
          .get("scope")
          .split(" ")
          .sort(),
        ["user-library-read", "user-read-currently-playing", "user-read-recently-played"],
      );
      response = await request("/api/spotify/unknown");
      assert.equal(response.status, 404);
    }
    console.log(
      `PASS HTTP: ${enabled ? "enabled synthetic configuration; PKCE redirect, callback rejection, missing-session guards" : "disabled configuration; P0/live pages, origin/host rejection, no-store and cookie attributes"}`,
    );
  } finally {
    server.kill();
    await exited;
    // Production must not echo callback queries (all data above is synthetic).
    assert.doesNotMatch(output, /synthetic-invalid-code/);
  }
}
await run(false);
await run(true);
