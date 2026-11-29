/**
 * Fails when a module file `<x>.ts` and a folder `<x>/` are siblings anywhere in this package.
 *
 * Bun resolves the extensionless specifier `./<x>` to the file, but Node ESM under `tsx` (the
 * loader the maintenance worker uses on the built dist) tries the directory first and looks for
 * `<x>/index.*`. That is how `manifests/im-a-wizard-but-i-dig.ts` + `manifests/im-a-wizard-but-i-dig/`
 * broke the Steam update poller for two days without failing CI (#1831). Put a manifest's parts in
 * `<x>.parts/` instead.
 *
 * Runs as part of this package's `typecheck` script, so `bun run check` and the pre-commit hook run it.
 */
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";

const PACKAGE_ROOT = join(import.meta.dir, "..");
const SKIP = new Set(["node_modules", "dist"]);

function findShadowedModules(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const folders = new Set(entries.filter((e) => e.isDirectory()).map((e) => e.name));
  const clashes: string[] = [];
  for (const entry of entries) {
    if (entry.isFile() && /\.(ts|js)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) {
      const stem = entry.name.replace(/\.(ts|js)$/, "");
      if (folders.has(stem)) clashes.push(relative(PACKAGE_ROOT, join(dir, stem)).replaceAll("\\", "/"));
    }
  }
  for (const folder of folders) {
    if (!SKIP.has(folder) && !folder.startsWith(".")) clashes.push(...findShadowedModules(join(dir, folder)));
  }
  return clashes;
}

const clashes = findShadowedModules(PACKAGE_ROOT);
if (clashes.length > 0) {
  console.error("@hms/game-manifest: a module file and a folder share a name, so Node ESM resolves to the folder:");
  for (const clash of clashes) console.error(`  ${clash}.ts  vs  ${clash}/`);
  console.error("Rename the folder (convention: <name>.parts/) and update the imports. See #1831.");
  process.exit(1);
}
console.log("@hms/game-manifest: no file/folder name clashes");
