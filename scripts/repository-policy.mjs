/** A narrow path guard, not a content-level secret scanner or privacy proof. */
export function forbiddenTrackedPaths(paths) {
  if (!Array.isArray(paths) || paths.some((path) => typeof path !== "string")) {
    throw new TypeError("Expected an array of repository-relative paths");
  }

  return [...new Set(paths)]
    .filter((path) => {
      const segments = path.replaceAll("\\", "/").toLowerCase().split("/");
      const file = segments.at(-1);
      return (
        (file.startsWith(".env") && file !== ".env.example") ||
        /\.(pem|key|p12|pfx)$/.test(file) ||
        segments.some((segment) =>
          [
            "node_modules",
            ".next",
            ".vercel",
            "private-data",
            "imports",
            "exports",
          ].includes(segment),
        )
      );
    })
    .sort();
}
