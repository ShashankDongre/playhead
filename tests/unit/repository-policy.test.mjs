import assert from "node:assert/strict";
import test from "node:test";
import { forbiddenTrackedPaths } from "../../scripts/repository-policy.mjs";

for (const path of [
  ".env",
  ".env.local",
  "app/.env.production",
  "app/.ENV.LOCAL",
  ".env.example.bak",
  "secrets/token.pem",
  "secrets/token.KEY",
  "secrets/token.p12",
  "secrets/token.pfx",
  "private-data/listening.json",
  "imports/listening.json",
  "exports/notes.json",
  "node_modules/package/index.js",
  ".next/server/app.html",
  ".vercel/project.json",
  "app\\.env.local",
]) {
  test(`rejects sensitive/generated path: ${path}`, () => {
    assert.deepEqual(forbiddenTrackedPaths([path]), [path]);
  });
}

test("allows source, explicit empty-value example, and documentation", () => {
  assert.deepEqual(
    forbiddenTrackedPaths([
      "README.md",
      ".env.example",
      "src/app/page.tsx",
      "package-lock.json",
      "src/lib/connectors/spotify/index.ts",
      "tests/fixtures/synthetic-listens.json",
      "docs/imports.md",
      ".github/workflows/ci.yml",
    ]),
    [],
  );
});

test("returns stable, unique findings without changing input", () => {
  const paths = ["z/.env", "README.md", "a/.env", "z/.env"];
  const original = [...paths];
  assert.deepEqual(forbiddenTrackedPaths(paths), ["a/.env", "z/.env"]);
  assert.deepEqual(paths, original);
});

test("accepts an empty collection", () => {
  assert.deepEqual(forbiddenTrackedPaths([]), []);
});

test("fails on malformed input", () => {
  for (const input of [null, ".env", {}, [42], [null]]) {
    assert.throws(() => forbiddenTrackedPaths(input), TypeError);
  }
});
