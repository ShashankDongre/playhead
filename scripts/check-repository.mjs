import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { forbiddenTrackedPaths } from "./repository-policy.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" })
  .split("\0")
  .filter(Boolean);

if (!tracked.length) {
  throw new Error("No tracked files: stage intended files before checking");
}

const rejected = forbiddenTrackedPaths(tracked);
if (rejected.length) {
  console.error("Forbidden tracked paths:", rejected);
  process.exitCode = 1;
} else {
  console.log(
    `Repository path guard passed (${tracked.length} files; not a secret scan).`,
  );
}
