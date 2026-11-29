/**
 * Manifest leak guard — asserts the packaged desktop main bundle does NOT contain the
 * @hms/game-manifest registry (command sets, descriptions, design notes — including unreleased
 * games). The registry once shipped in production via the package's barrel index: engine handlers
 * import parse helpers from src/index.ts, which re-exports ./registry, and without
 * `"sideEffects": false` on the package the bundler couldn't tree-shake the 34 manifest modules
 * (PR #858). This guard makes that no-leak property regression-proof.
 *
 * Run AFTER `electron-vite build` (needs apps/desktop/out/main to exist):
 *   cd apps/desktop && bun run build && bun scripts/assert-no-manifest-leak.ts
 *
 * Design (PR #862 review hardening):
 * - Markers derive from the live registry per manifest (slug + command codes + longer command
 *   descriptions), so every manifest is covered and nothing hardcoded can rot. Derivation FAILS
 *   if any manifest yields fewer than two markers — a coverage hole is an error, not a pass.
 * - A manifest counts as leaked only when TWO OR MORE of its markers appear: some slugs
 *   legitimately live in the main bundle (e.g. the shared runtime-id label map in
 *   game-connection-types.ts), so a single hit is expected noise, while a bundled manifest
 *   object hits on slug, codes, and descriptions at once.
 * - esbuild emits non-ASCII string content as \uXXXX escapes, so every marker is matched in both
 *   raw and escaped form (an em-dash in a description otherwise never matches).
 * - Markers match as whole tokens, not substrings, so a common-word command code (roblox-parkour's
 *   `troll`) doesn't false-positive inside an unrelated identifier like `AbortController`.
 * - Positive controls (parse helpers the main process legitimately imports from engine-config)
 *   prove we grepped the real bundle rather than vacuously passing. If main-process minification
 *   is ever enabled these identifiers mangle and the guard fails LOUDLY — update the controls to
 *   string literals from the same module in that case; never delete them.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { listManifests } from "../../../packages/game-manifest/src/index";

const OUT_MAIN = resolve(import.meta.dir, "../out/main");
const POSITIVE_CONTROLS = ["parseHmsRemoteEngineConfig", "parseHmsInternalEngineConfig"];

function fail(message: string): never {
  console.error(`manifest-leak-guard: ${message}`);
  process.exit(1);
}

function bundleFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .map((f) => join(dir, f))
    .filter((p) => statSync(p).isFile() && p.endsWith(".js"));
}

let bundle: string;
try {
  bundle = bundleFiles(OUT_MAIN)
    .map((p) => readFileSync(p, "utf8"))
    .join("\n");
} catch {
  fail(`${OUT_MAIN} not found or unreadable — run \`bun run build\` first.`);
}

if (!POSITIVE_CONTROLS.some((c) => bundle.includes(c))) {
  fail(
    `none of the positive controls (${POSITIVE_CONTROLS.join(", ")}) are in the main bundle. Either the bundle layout changed, main-process minification was enabled, or the engine-config imports were refactored — update POSITIVE_CONTROLS in this script so the leak assertions are checked against the right content.`,
  );
}

/** esbuild's default charset escapes non-ASCII string content to \uXXXX in the emitted bundle. */
const escapeNonAscii = (s: string): string =>
  s.replace(/[\u0080-\uffff]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`);
/**
 * Markers must appear as whole tokens: short command codes are ordinary words ("troll" sits inside
 * "AbortController"), but a bundled manifest emits each code/slug/description as its own string literal,
 * so a word-character or hyphen on either side means the hit is just part of an unrelated identifier.
 */
const asToken = (s: string): RegExp => new RegExp(`(?<![\\w$-])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w$-])`);
const inBundle = (marker: string): boolean =>
  asToken(marker).test(bundle) || asToken(escapeNonAscii(marker)).test(bundle);

const leaked: string[] = [];
let totalMarkers = 0;
for (const m of listManifests()) {
  const markers = [
    ...new Set([
      m.slug,
      ...m.commands.map((c) => c.code).slice(0, 3),
      ...m.commands
        .map((c) => c.description)
        .filter((d): d is string => typeof d === "string" && d.length >= 15)
        .slice(0, 2),
    ]),
  ];
  if (markers.length < 2) {
    fail(
      `manifest "${m.slug}" yields only ${markers.length} marker(s) — not enough to distinguish a leak from legitimate app strings. Extend the marker derivation in this script (e.g. add command names) so every manifest stays covered.`,
    );
  }
  totalMarkers += markers.length;
  const hits = markers.filter(inBundle);
  if (hits.length >= 2) leaked.push(`${m.slug} (${hits.length}/${markers.length} markers)`);
}

if (leaked.length > 0) {
  fail(
    `FAILED — manifest content found in the packaged main bundle: ${leaked.join(", ")}. The @hms/game-manifest registry is being bundled into shipped builds again. Most likely cause: a side-effectful module was added to packages/game-manifest (breaking "sideEffects": false) or a runtime import of listManifests/getManifest crept into non-dev main-process code.`,
  );
}

console.log(
  `manifest-leak-guard: OK — ${totalMarkers} markers across ${listManifests().length} manifests (every manifest covered), none leaked into out/main.`,
);
