import { readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { listManifests } from "./registry";
import type { GameManifest } from "./schema";

/**
 * Every top-level `manifests/*.ts` is a game and must be served by the registry. An unregistered manifest is
 * invisible to the catalog reflector, the desktop's dev manifest mode and the Test Bench, with no error anywhere.
 * `shared/` and `generated/` hold helpers, not games.
 */
const MANIFESTS_DIR = join(import.meta.dirname, "..", "manifests");

describe("registry coverage", () => {
  it("serves every manifests/*.ts file's manifest", async () => {
    const registered = new Set(listManifests());
    const files = readdirSync(MANIFESTS_DIR, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts"))
      .map((entry) => entry.name);
    const problems: string[] = [];
    for (const file of files) {
      const mod = (await import(pathToFileURL(join(MANIFESTS_DIR, file)).href)) as { default?: GameManifest };
      if (!mod.default || !registered.has(mod.default)) {
        problems.push(`manifests/${file} is not served by listManifests() (import it in src/registry.ts)`);
      }
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });
});
