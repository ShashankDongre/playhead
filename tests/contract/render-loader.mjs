/** Test-only TSX loader using the already pinned TypeScript compiler. */
import { registerHooks, createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
const require = createRequire(import.meta.url);
const imageUrl = pathToFileURL(require.resolve("next/image")).href;
const sourceRoot = new URL("../../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/image")
      return {
        url: "playhead-test:next-image",
        shortCircuit: true,
      };
    if (specifier.startsWith("@/") || specifier.startsWith("./")) {
      const base = specifier.startsWith("@/")
        ? new URL(specifier.slice(2), sourceRoot)
        : new URL(specifier, context.parentURL);
      for (const extension of [".ts", ".tsx"]) {
        const url = new URL(base.href + extension);
        if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    // Match the bundler's CJS default interop; render the real Next Image component.
    if (url === "playhead-test:next-image")
      return {
        format: "module",
        shortCircuit: true,
        source: `import module from ${JSON.stringify(imageUrl)}; export default module.default;`,
      };
    if (url.endsWith(".tsx") && url.startsWith(sourceRoot.href)) {
      const source = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), {
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText;
      return { format: "module", source, shortCircuit: true };
    }
    return next(url, context);
  },
});
