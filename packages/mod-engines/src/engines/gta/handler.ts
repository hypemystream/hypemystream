import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import * as fs from "node:fs";
import * as path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  type GtaEngineConfig,
  type GtaSanAndreasDeEngineConfig,
  type GtaSanAndreasDeNativeEngineConfig,
  type GtaVEdition,
  type GtaVEngineConfig,
  type SharedRuntimeId,
  gtaVEditionOf,
  parseGtaEngineConfig,
} from "@hms/game-manifest";
import AdmZip from "adm-zip";
import {
  epicLaunchUrl,
  findEpicAppByInstallPath,
  findEpicGameInstallPathByAppName,
  listEpicInstalledApps,
} from "../../epic/library";
import { type ChaosModPin, chaosModDownload } from "../../gta/chaosmod-source";
import { fetchLatestShv } from "../../gta/shv-source";
import { getEngineHost } from "../../host";
import { log } from "../../log";
import { downloadFile, resolveModDownloadUrl } from "../../mod-installer";
import type { ConflictRecoveryResult, Game, InstallConflict } from "../../shared/game-types";
import { findSteamGameInstallPath } from "../../steam/library-folders";
import { pathExists } from "../../store-names";
import { assertNoStoreAntiCheatConflict } from "../anti-cheat-guard";
import { ensureUserWritableInstallPath } from "../ensure-user-writable";
import {
  type FootprintFile,
  beginInstall,
  buildFootprintFilesAsync,
  clearFootprint,
  clearInstall,
  clearRuntimeOwner,
  completeInstall,
  computeInheritableRels,
  gameIdsOnPath,
  getFootprint,
  getRuntimeOwner,
  hashFileAsync,
  hashSourceUrl,
  reapSupersededFilesAsync,
  removeOwnedFilesAsync,
  setInstall,
  setRuntimeOwner,
} from "../install-state";
import { CONFLICT_BACKUP_DIR, installModArchiveHashed, quarantineConflict } from "../root-archive-install";
import type {
  EngineDescriptor,
  EngineHandler,
  EngineInstallation,
  InstallResult,
  InstallState,
  InstallStore,
  RemoveResult,
  RuntimeResult,
  SimpleResult,
} from "../types";
import {
  GTA_V_EDITION_EXE,
  GTA_V_EDITION_LABEL,
  findRockstarGtaInstallPath,
  gtaVEditionOfInstallPathAsync,
  isGtaVEditionInstallPath,
  rockstarGtaVEditionOptions,
} from "./rockstar";

/**
 * GTA handler (MOD-NORMALIZATION.md §2,§3). Archetype: INTERLEAVED — mod files mix into each title's
 * install. GTA V uses ScriptHookV plus an optional pinned ChaosMod V prerequisite; San Andreas DE
 * uses pinned CLEO Redux + Ultimate ASI Loader and an exact HMS payload; the San Andreas native profile
 * (Mt Chiliad) carries its own proxy loader inside its footprint and has NO shared runtime. Mod + runtimes
 * are hash-gated against footprints captured at install, so we never delete a tool the streamer
 * brought, a third-party plugin, or a file they edited.
 *
 * GTA V Legacy and Enhanced are separate catalog entries (`engineConfig.edition`): each detects,
 * validates and installs only into its own edition's folders, with that edition's ASI loader
 * (`GTA_ASI_LOADER`) beside the one ScriptHookV.dll both share. Ledgers are per install path, so the
 * two editions never share footprints or runtime ownership.
 *
 * `scripthookv` remains the descriptor default for existing GTA V rows; `sharedRuntimeFor` selects
 * `cleo-redux` for the San Andreas profile. Runtime footprints use synthetic keys so the exact files
 * written by HMS can be removed independently from the per-game mod.
 */
const SCRIPTHOOKV_RUNTIME: SharedRuntimeId = "scripthookv";
const CLEO_REDUX_RUNTIME: SharedRuntimeId = "cleo-redux";
/** Persisted fingerprint sentinel while a hash-gated SHV uninstall has locked files left to retry. */
const SCRIPTHOOKV_CLEANUP_PENDING_FINGERPRINT = "hms:cleanup-pending";
/**
 * Open ledger key for ScriptHookVDotNet. We no longer install SHVDN (no SKU needs .NET scripting),
 * but pre-split installs may still carry an owned `shvdn` ledger entry + files — `uninstall` keeps a
 * transitional hash-gated cleanup for those. Remove this key with that cleanup in Phase 4.
 */
const SHVDN_RUNTIME = "shvdn";
/**
 * Ledger key for a manifest-pinned stock ChaosMod V install (`engine_config.runtimes.chaosModV`,
 * Chaos Mode SKU). Installed by us only when ChaosMod is absent — a streamer's own install is never
 * recorded or overwritten.
 */
const CHAOSMOD_RUNTIME = "chaosmodv";

const CHAOSMOD_ACQUIRE_ATTEMPTS = 3;
const CHAOSMOD_RETRY_DELAYS_MS = [1_000, 3_000];

const CLEO_REDUX_LICENSE = `CLEO Redux Freeware License Agreement
-------------------------------------------------------------------------------

By installing, copying, or otherwise using CLEO Redux, you agree to be bounded by the terms of this License Agreement. If you do not agree to the terms of this License Agreement, do not install or use CLEO Redux.

1. This software is provided on an "AS IS" basis, without warranty of any kind, either expressed or implied, including, but not limited to, the implied warranties of merchantability and fitness for a particular purpose. In no event shall any copyright holder/author/developer be liable to you for damages, including any general, special, incidental or consequential damages arising out of the use or inability to use the software including but not limited to loss of data, failure of the software to operate with any other programs or software, even if copyright holder/author/developer has been advised of the possibility of such damages.

2. You may not rent, lease, lend or sell CLEO Redux in any way.

3. You may distribute CLEO Redux or make it available for distribution over the Internet or any other distributable medium only with this License Agreement included.

4. You can not change the terms of this License Agreement.

By installing and/or using CLEO Redux you are automatically agreeing to and show that you have read and understood the terms and conditions contained within this License Agreement. This License Agreement is then effective while you install, use and continue to make use of CLEO Redux. If you do not agree with this license agreement you must not install or use CLEO Redux - this license agreement will then not apply to you. This license agreement is subject to change without notice.

If you have any questions regarding this License Agreement, please contact opinion@cleo.li

-------------------------------------------------------------------------------
Copyright (c) 2021-2026, Seemann
All rights reserved.
https://re.cleo.li
`;

const ULTIMATE_ASI_LOADER_LICENSE = `MIT License

Copyright (c) 2023 ThirteenAG

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
`;

/** Synthetic footprint keys so runtime file lists live in the same hash-gated machinery as the mod. */
function runtimeFootprintKey(runtimeId: string): string {
  return `__runtime__:${runtimeId}`;
}

function cfgOf(game: Game): GtaEngineConfig {
  let cfg = parseGtaEngineConfig(game.engineConfig);
  if (!cfg && game.engineConfig && typeof game.engineConfig === "object" && "stores" in game.engineConfig) {
    // Forward-compat: the catalog is served to EVERY installed client, so a `stores` shape this
    // build's bundled schema doesn't know (a future store, a future overlay field) must degrade to
    // "undeclared" — non-Steam copies blocked by the anti-cheat gate — never invalidate the whole
    // config and brick the game's Steam copies too (see storeOverlaySchema's wire-format freeze).
    const { stores: _ignored, ...rest } = game.engineConfig as Record<string, unknown>;
    cfg = parseGtaEngineConfig(rest);
  }
  if (!cfg) throw new Error(`Game ${game.id} has no valid 'gta' engine_config`);
  return cfg;
}

/** San Andreas DE on the shared CLEO Redux + Ultimate ASI Loader runtime (Chaos Mode). */
function isSanAndreasConfig(cfg: GtaEngineConfig): cfg is GtaSanAndreasDeEngineConfig {
  return cfg.profile === "san-andreas-de";
}

/** San Andreas DE on HMS's own proxy loader (Mt Chiliad): no shared runtime, two-file footprint. */
function isSanAndreasNativeConfig(cfg: GtaEngineConfig): cfg is GtaSanAndreasDeNativeEngineConfig {
  return cfg.profile === "san-andreas-de-native";
}

/** Either San Andreas DE profile — same store identities, install folder, detection and launch. */
function isSanAndreasFamilyConfig(
  cfg: GtaEngineConfig,
): cfg is GtaSanAndreasDeEngineConfig | GtaSanAndreasDeNativeEngineConfig {
  return isSanAndreasConfig(cfg) || isSanAndreasNativeConfig(cfg);
}

function isGtaVConfig(cfg: GtaEngineConfig): cfg is GtaVEngineConfig {
  return !isSanAndreasFamilyConfig(cfg);
}

// GTA V Legacy and Enhanced are separate catalog entries (`engineConfig.edition`, default legacy).
// One ScriptHookV.dll serves both, but each edition loads ASIs through a different proxy DLL, so a
// SKU detects, validates, launches and installs into ITS edition only — never the other one.
function editionOf(cfg: GtaVEngineConfig): GtaVEdition {
  return gtaVEditionOf(cfg);
}

/** The Steam app this SKU detects and launches: its edition's id for GTA V, the title id otherwise. */
function steamAppIdFor(cfg: GtaEngineConfig): string {
  return isSanAndreasFamilyConfig(cfg) ? cfg.steamAppId : cfg.steamAppIds[editionOf(cfg)];
}

function wrongEditionMessage(edition: GtaVEdition): string {
  const other: GtaVEdition = edition === "legacy" ? "enhanced" : "legacy";
  return `Select the GTA V ${GTA_V_EDITION_LABEL[edition]} folder containing ${GTA_V_EDITION_EXE[edition]}. GTA V ${GTA_V_EDITION_LABEL[other]} has its own entry in the game library.`;
}

function sameInstallPath(left: string, right: string): boolean {
  const normalize = (value: string) =>
    path
      .resolve(value)
      .replace(/[\\/]+$/, "")
      .toLowerCase();
  return normalize(left) === normalize(right);
}

// ── on-disk presence checks ───────────────────────────────────────────────────

/**
 * The ASI loader each edition's ScriptHookV archive ships: Legacy loads ASIs through `dinput8.dll`,
 * Enhanced through `xinput1_4.dll` (it writes "GTA V ENHANCED ASI LOADER" to asiloader.log). On an
 * Enhanced install a stray `dinput8.dll` is never loaded, so it is neither required nor a conflict.
 */
const GTA_ASI_LOADER: Readonly<Record<GtaVEdition, string>> = {
  legacy: "dinput8.dll",
  enhanced: "xinput1_4.dll",
};

/** ScriptHookV.dll plus the edition's loader — what "GTA Runtime present" means for that edition. */
function gtaRuntimeRequiredFiles(edition: GtaVEdition): readonly [string, string] {
  return ["ScriptHookV.dll", GTA_ASI_LOADER[edition]];
}

/**
 * dev-c's `bin/args.txt` (`-nobattleye -noBE`), which its HOW_TO_INSTALL tells users to copy for both
 * editions. Optional: written only when absent (or when it is still our own byte-identical copy), never
 * over a streamer's own args.txt, and never part of the presence/fingerprint checks.
 */
const GTA_RUNTIME_OPTIONAL_FILES = ["args.txt"] as const;

function hasScriptHookV(dir: string, edition: GtaVEdition = "legacy"): boolean {
  return gtaRuntimeRequiredFiles(edition).every((rel) => fs.existsSync(path.join(dir, rel)));
}

function hasAnyGtaRuntimeFile(dir: string, edition: GtaVEdition): boolean {
  return gtaRuntimeRequiredFiles(edition).some((rel) => fs.existsSync(path.join(dir, rel)));
}

function sanAndreasRuntimeRels(cfg: GtaSanAndreasDeEngineConfig): {
  loader: string;
  cleo: string;
  iniFiles: string;
  input: string;
  cleoLicense: string;
  loaderLicense: string;
  textMarker: string;
} {
  const at = (rel: string) => `${cfg.binariesPath}/${rel}`;
  return {
    loader: at("version.dll"),
    cleo: at("cleo_redux64.asi"),
    iniFiles: at("CLEO/CLEO_PLUGINS/IniFiles64.cleo"),
    input: at("CLEO/CLEO_PLUGINS/Input64.cleo"),
    cleoLicense: at("CLEO/CLEO_REDUX_LICENSE.txt"),
    loaderLicense: at("CLEO/ULTIMATE_ASI_LOADER_LICENSE.txt"),
    textMarker: at("CLEO/CLEO_TEXT/.hypemystream-runtime"),
  };
}

function sanAndreasRuntimeRequiredRels(cfg: GtaSanAndreasDeEngineConfig): string[] {
  const rels = sanAndreasRuntimeRels(cfg);
  return [rels.loader, rels.cleo, rels.iniFiles, rels.input];
}

function hasSanAndreasRuntime(dir: string, cfg: GtaSanAndreasDeEngineConfig): boolean {
  return sanAndreasRuntimeRequiredRels(cfg).every((rel) => fs.existsSync(path.join(dir, ...rel.split("/"))));
}

function hasMod(dir: string, cfg: GtaEngineConfig): boolean {
  // San Andreas needs its native bridge, JS dispatcher, and CLEO metadata together (or, natively, the
  // proxy loader and the mod). Treating only the bridge as installed would leave the UI green while
  // commands sit forever with no dispatcher.
  const required = isSanAndreasFamilyConfig(cfg) ? cfg.modFiles : [cfg.modPlugin];
  return required.every((rel) => fs.existsSync(path.join(dir, ...rel.split("/"))));
}

function hasChaosMod(dir: string): boolean {
  return fs.existsSync(path.join(dir, "ChaosMod.asi"));
}

// Async twins of the presence checks above for detect/inspect, which run on every game-page open in
// the Electron main process; the sync forms stay for the (cold) install/uninstall paths.
async function allExist(dir: string, rels: readonly string[]): Promise<boolean> {
  const found = await Promise.all(rels.map((rel) => pathExists(path.join(dir, ...rel.split("/")))));
  return found.every(Boolean);
}

async function countExisting(dir: string, rels: readonly string[]): Promise<number> {
  const found = await Promise.all(rels.map((rel) => pathExists(path.join(dir, ...rel.split("/")))));
  return found.filter(Boolean).length;
}

function hasScriptHookVAsync(dir: string, edition: GtaVEdition): Promise<boolean> {
  return allExist(dir, gtaRuntimeRequiredFiles(edition));
}

function hasModAsync(dir: string, cfg: GtaEngineConfig): Promise<boolean> {
  return allExist(dir, isSanAndreasFamilyConfig(cfg) ? cfg.modFiles : [cfg.modPlugin]);
}

/** Content fingerprint of the installed ChaosMod V (hash of ChaosMod.asi), re-validated before decref. */
async function chaosModFingerprint(dir: string): Promise<string | null> {
  const asi = path.join(dir, "ChaosMod.asi");
  return (await pathExists(asi)) ? hashFileAsync(asi) : null;
}

type ChaosModState = {
  present: boolean;
  compatible: boolean;
  fingerprint: string | null;
};

/** Cold setup checks hash the ASI off the Electron main loop (install/uninstall hash in the worker too). */
async function inspectChaosMod(dir: string, pin?: ChaosModPin): Promise<ChaosModState> {
  const present = await pathExists(path.join(dir, "ChaosMod.asi"));
  if (!present) return { present: false, compatible: false, fingerprint: null };
  if (!pin?.sha256) return { present: true, compatible: true, fingerprint: null };
  const fingerprint = await hashFileAsync(path.join(dir, "ChaosMod.asi"));
  return {
    present: true,
    compatible: fingerprint?.toLowerCase() === pin.sha256.toLowerCase(),
    fingerprint,
  };
}

async function detectGtaConflicts(
  dir: string,
  cfg: GtaVEngineConfig,
  chaosMod: ChaosModState,
): Promise<InstallConflict[]> {
  const conflicts: InstallConflict[] = [];
  // Only the edition's own loader competes with dsound: Enhanced never loads dinput8.dll, so a stray
  // one there (e.g. copied from a Legacy guide) is harmless and deliberately not flagged.
  const loader = GTA_ASI_LOADER[editionOf(cfg)];
  const [loaderPresent, dsound, chaosModDir] = await Promise.all([
    pathExists(path.join(dir, loader)),
    pathExists(path.join(dir, "dsound.dll")),
    pathExists(path.join(dir, "chaosmod")),
  ]);
  if (loaderPresent && dsound) {
    conflicts.push({
      code: "gta-multiple-asi-loaders",
      severity: "blocking",
      title: "Multiple GTA ASI loaders detected",
      detail:
        "{loader} and dsound.dll can both load the same ASI plugins. Keeping two loaders active can duplicate or suppress mod scripts.",
      detailParams: { loader },
      // HMS installs ScriptHookV's edition loader. dsound is the competing proxy, so it is the
      // reversible file to quarantine while leaving the supported runtime intact.
      paths: ["dsound.dll"],
      recoverable: true,
    });
  }

  const pin = cfg.runtimes?.chaosModV;
  const installedHash = pin?.sha256 ? chaosMod.fingerprint : null;
  if (pin?.sha256 && installedHash && installedHash.toLowerCase() !== pin.sha256.toLowerCase()) {
    conflicts.push({
      code: "gta-incompatible-chaosmod",
      severity: "blocking",
      title: "Incompatible ChaosMod V detected",
      detail: "This game integration targets ChaosMod V {version}, but a different ChaosMod.asi build is installed.",
      detailParams: { version: pin.tag },
      paths: ["ChaosMod.asi", ...(chaosModDir ? ["chaosmod"] : [])],
      recoverable: true,
      recoveryNotice:
        "The previous ChaosMod settings will be backed up. The supported version will start with its default settings.",
    });
  }
  return conflicts;
}

/**
 * Whether the native profile's proxy loader on disk is someone else's: present, and not a file this
 * SKU's footprint recorded as written by us with the same bytes. `winmm.dll` is a common loader name
 * for other mods (and ASI loaders), so a copy we can't prove is ours is never overwritten or removed.
 */
async function foreignProxyDll(dir: string, gameId: string, cfg: GtaSanAndreasDeNativeEngineConfig): Promise<boolean> {
  const abs = path.join(dir, ...cfg.proxyDll.split("/"));
  if (!(await pathExists(abs))) return false;
  const footprint = getFootprint(dir, gameId);
  const recorded = footprint?.files.find((file) => file.rel.toLowerCase() === cfg.proxyDll.toLowerCase());
  if (!recorded || recorded.preexisted) return true;
  return (await hashFileAsync(abs)) !== recorded.sha256;
}

async function detectSanAndreasNativeConflicts(
  dir: string,
  gameId: string,
  cfg: GtaSanAndreasDeNativeEngineConfig,
): Promise<InstallConflict[]> {
  if (!(await foreignProxyDll(dir, gameId, cfg))) return [];
  return [
    {
      code: "gta-sa-foreign-proxy-dll",
      severity: "blocking",
      title: "Another mod loader is installed",
      detail:
        "{file} next to the game was not installed by HypeMyStream. It is probably another mod's loader, so it will not be overwritten.",
      detailParams: { file: cfg.proxyDll.split("/").pop() ?? cfg.proxyDll },
      paths: [cfg.proxyDll],
      recoverable: true,
      recoveryNotice: "The other loader will be moved to a backup folder inside the game directory.",
    },
  ];
}

/**
 * Download the pinned ChaosMod release with the same hardened path used for UE4SS. GitHub's release
 * CDN intermittently responds with 429 to Electron's Chromium network stack even when a plain Node
 * HTTPS client succeeds from the same machine, so GitHub assets deliberately avoid `net.fetch`.
 * Short retries cover genuine transient CDN throttling without leaving the setup window hanging.
 */
async function acquireChaosModZip(pin: ChaosModPin, gameId: string, tmpFile: string): Promise<string> {
  const { downloadUrl } = chaosModDownload(pin);
  let lastDetail = "";

  for (let attempt = 1; attempt <= CHAOSMOD_ACQUIRE_ATTEMPTS; attempt++) {
    try {
      await downloadFile(downloadUrl, tmpFile);
      if (attempt > 1) log("info", "ChaosMod V: download succeeded after retry", { gameId, attempt });
      return downloadUrl;
    } catch (err) {
      lastDetail = err instanceof Error ? err.message : String(err);
      const willRetry = attempt < CHAOSMOD_ACQUIRE_ATTEMPTS;
      log(willRetry ? "warn" : "error", "ChaosMod V: download failed", {
        gameId,
        attempt,
        maxAttempts: CHAOSMOD_ACQUIRE_ATTEMPTS,
        tag: pin.tag,
        url: downloadUrl,
        detail: lastDetail,
      });
      if (willRetry) await new Promise((resolve) => setTimeout(resolve, CHAOSMOD_RETRY_DELAYS_MS[attempt - 1]));
    }
  }

  throw new Error(`ChaosMod V download failed after ${CHAOSMOD_ACQUIRE_ATTEMPTS} attempts — ${lastDetail}. Try again.`);
}

/** Combined fingerprint of ScriptHookV + the edition's ASI loader, re-validated before decref. */
async function scriptHookVFingerprint(dir: string, edition: GtaVEdition): Promise<string | null> {
  const hashes = await Promise.all(gtaRuntimeRequiredFiles(edition).map((rel) => hashFileAsync(path.join(dir, rel))));
  return hashes.every((hash): hash is string => hash !== null) ? hashes.join(":") : null;
}

type GtaRuntimeHealth = {
  present: boolean;
  baselineRequired: boolean;
  needsRepair: boolean;
  releaseId: string | null;
};

/** Read-path health check: presence + hashes run async (hashes in the worker) off the main loop. */
async function inspectGtaRuntime(gtaPath: string, edition: GtaVEdition = "legacy"): Promise<GtaRuntimeHealth> {
  const required = gtaRuntimeRequiredFiles(edition);
  const owner = getRuntimeOwner(gtaPath, SCRIPTHOOKV_RUNTIME);
  const footprint = getFootprint(gtaPath, runtimeFootprintKey(SCRIPTHOOKV_RUNTIME));
  const presentCount = await countExisting(gtaPath, required);
  const anyPresent = presentCount > 0;
  const bothPresent = presentCount === required.length;
  const trackedFilesCurrent = await trackedFilesMatch(gtaPath, required, footprint);
  const hasRecordedRelease = typeof owner?.releaseId === "string" && owner.releaseId.length > 0;
  const recordedRuntimeDamaged = hasRecordedRelease && !trackedFilesCurrent;
  const partialRuntime = anyPresent && !bothPresent;

  return {
    present: bothPresent && (!hasRecordedRelease || trackedFilesCurrent),
    baselineRequired: anyPresent && (!hasRecordedRelease || partialRuntime || recordedRuntimeDamaged),
    needsRepair: partialRuntime || recordedRuntimeDamaged,
    releaseId: owner?.releaseId ?? null,
  };
}

async function sanAndreasRuntimeFingerprint(dir: string, cfg: GtaSanAndreasDeEngineConfig): Promise<string | null> {
  const hashes = await Promise.all(
    sanAndreasRuntimeRequiredRels(cfg).map((rel) => hashFileAsync(path.join(dir, ...rel.split("/")))),
  );
  return hashes.every((hash): hash is string => hash !== null) ? hashes.join(":") : null;
}

/**
 * Whether every required file has a footprint record whose hash still matches disk. Files without a
 * record short-circuit to false before any hashing (same answer as the old `every`, fewer hashes).
 */
async function trackedFilesMatch(
  gtaPath: string,
  requiredRels: readonly string[],
  footprint: ReturnType<typeof getFootprint>,
): Promise<boolean> {
  const recorded = requiredRels.map((requiredRel) =>
    footprint?.files.find((file) => file.rel.toLowerCase() === requiredRel.toLowerCase()),
  );
  if (recorded.some((file) => !file)) return false;
  const hashes = await Promise.all(
    requiredRels.map((requiredRel) => hashFileAsync(path.join(gtaPath, ...requiredRel.split("/")))),
  );
  return hashes.every((hash, index) => hash === recorded[index]!.sha256);
}

async function inspectSanAndreasRuntime(gtaPath: string, cfg: GtaSanAndreasDeEngineConfig): Promise<GtaRuntimeHealth> {
  const owner = getRuntimeOwner(gtaPath, CLEO_REDUX_RUNTIME);
  const footprint = getFootprint(gtaPath, runtimeFootprintKey(CLEO_REDUX_RUNTIME));
  const required = sanAndreasRuntimeRequiredRels(cfg);
  const presentCount = await countExisting(gtaPath, required);
  const complete = presentCount === required.length;
  const trackedFilesCurrent = await trackedFilesMatch(gtaPath, required, footprint);
  const managedRuntimeDamaged = owner?.managedByUs === true && !trackedFilesCurrent;
  return {
    // A complete streamer-managed CLEO stack is respected even when it is not byte-identical to
    // our pin. Once HMS owns any part, its footprint must still match before setup is considered healthy.
    present: complete && (!owner?.managedByUs || trackedFilesCurrent),
    baselineRequired: false,
    needsRepair: (presentCount > 0 && !complete) || managedRuntimeDamaged,
    releaseId: owner?.releaseId ?? null,
  };
}

// ── runtime install (ScriptHookV) ─────────────────────────────────────────────

/**
 * Install the ScriptHookV runtime for one GTA V edition from dev-c.com. The archive ships one
 * ScriptHookV.dll for both editions, both editions' ASI loaders (`dinput8.dll` Legacy,
 * `xinput1_4.dll` Enhanced), launcher args and an optional sample trainer under `bin/`. Select only
 * ScriptHookV.dll + THIS edition's loader (required) and args.txt (optional, never over a streamer's
 * own), write them with canonical names, and footprint exactly what we own. The other edition's
 * loader and the trainer are never written.
 */
async function installScriptHookV(gtaPath: string, edition: GtaVEdition = "legacy"): Promise<RuntimeResult> {
  const requiredFiles = gtaRuntimeRequiredFiles(edition);
  const selectedFiles: readonly string[] = [...requiredFiles, ...GTA_RUNTIME_OPTIONAL_FILES];
  const wasPresent = hasAnyGtaRuntimeFile(gtaPath, edition);
  const existingOwner = getRuntimeOwner(gtaPath, SCRIPTHOOKV_RUNTIME);
  const prior = getFootprint(gtaPath, runtimeFootprintKey(SCRIPTHOOKV_RUNTIME));
  const inherited = existingOwner?.managedByUs ? await computeInheritableRels(gtaPath, prior) : new Set<string>();
  const inheritedLower = new Set(Array.from(inherited, (rel) => rel.toLowerCase()));
  const canonicalInherited = new Set(selectedFiles.filter((rel) => inheritedLower.has(rel.toLowerCase())));

  const { version, downloadUrl } = await fetchLatestShv();
  const tmpFile = path.join(getEngineHost().tempDir(), `shv-${Date.now()}.zip`);
  // dev-c.com hotlink-protects /files/*.zip — a Referer of the SHV page makes it serve the archive.
  const dlRes = await getEngineHost().fetch(downloadUrl, {
    headers: { "User-Agent": "hms-desktop", Referer: "https://www.dev-c.com/gtav/scripthookv/" },
  });
  if (!dlRes.ok) throw new Error(`ScriptHookV download failed: HTTP ${dlRes.status}`);
  if (dlRes.body) {
    const nodeStream = Readable.fromWeb(dlRes.body as import("node:stream/web").ReadableStream);
    await pipeline(nodeStream, createWriteStream(tmpFile));
  } else {
    fs.writeFileSync(tmpFile, Buffer.from(await dlRes.arrayBuffer()));
  }

  const writtenRels: string[] = [];
  const preexistedRels = new Set<string>();
  try {
    // Selective extraction (declared files only, renamed to canonical case) — extract-zip can't
    // filter, so AdmZip stays; the archive read and the writes are async, and only the inflate of
    // the few small files runs on the main loop.
    const zip = new AdmZip(await fs.promises.readFile(tmpFile));
    const root = path.resolve(gtaPath);
    const entries = zip.getEntries().filter((entry) => !entry.isDirectory);
    const selectedEntries = new Map<string, (typeof entries)[number]>();
    for (const entry of entries) {
      const name = entry.entryName.replace(/\\/g, "/");
      if (!name.startsWith("bin/")) continue;
      const archiveRel = name.slice(4);
      const targetRel = selectedFiles.find((selectedRel) => selectedRel.toLowerCase() === archiveRel.toLowerCase());
      if (!targetRel) continue;
      if (selectedEntries.has(targetRel)) {
        throw new Error(`The official GTA Runtime archive contains duplicate ${targetRel}. Try again later.`);
      }
      selectedEntries.set(targetRel, entry);
    }

    const missingRequired = requiredFiles.filter((rel) => !selectedEntries.has(rel));
    if (missingRequired.length > 0) {
      throw new Error(`The official GTA Runtime archive is missing ${missingRequired.join(", ")}. Try again later.`);
    }

    for (const rel of selectedFiles) {
      const entry = selectedEntries.get(rel);
      if (!entry) continue; // required files guarded by missingRequired above; optional ones may be absent
      const abs = path.resolve(root, rel);
      const existed = fs.existsSync(abs);
      // Optional files (args.txt) never replace a streamer's own copy: only an absent file or one
      // still proven ours by the prior footprint is (re)written.
      if (existed && !requiredFiles.includes(rel) && !canonicalInherited.has(rel)) continue;
      if (existed) preexistedRels.add(rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      await fs.promises.writeFile(abs, entry.getData());
      writtenRels.push(rel);
    }
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      /* ignore */
    }
  }

  // Hash only after all writes and explicitly bust pre-extract cache entries. A retry/update must
  // not demote files already owned by this runtime merely because they existed before this write.
  const written = await buildFootprintFilesAsync(gtaPath, writtenRels, {
    preexistedRels,
    inheritedRels: canonicalInherited,
  });

  const wroteRequiredFiles = requiredFiles.every((requiredRel) =>
    written.some((file) => file.rel.toLowerCase() === requiredRel.toLowerCase()),
  );
  if (!wroteRequiredFiles || !hasScriptHookV(gtaPath, edition)) {
    throw new Error("The GTA Runtime update did not install both required files. Close GTA and try again.");
  }

  // Remove optional files written by older copy-all-bin installers only when the prior footprint
  // still proves they were ours. Locked deletions carry over for a later retry instead of failing
  // this runtime update; pre-existing or streamer-modified files are always preserved.
  const { carryover } = await reapSupersededFilesAsync(gtaPath, prior, written);

  // Journal the runtime footprint (hash-gated removal source) under its synthetic key.
  completeInstall(gtaPath, runtimeFootprintKey(SCRIPTHOOKV_RUNTIME), written.concat(carryover), SCRIPTHOOKV_RUNTIME);

  const managedByUs = existingOwner ? existingOwner.managedByUs : !wasPresent;
  setRuntimeOwner(gtaPath, SCRIPTHOOKV_RUNTIME, {
    managedByUs,
    fingerprint: (await scriptHookVFingerprint(gtaPath, edition)) ?? "",
    releaseId: version,
    sourceUrl: downloadUrl,
    installedAt: new Date().toISOString(),
  });
  return { success: true, runtime: SCRIPTHOOKV_RUNTIME, managedByUs };
}

function sha256Bytes(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function requiredArchiveEntry(zip: AdmZip, entryName: string, runtimeLabel: string): Buffer {
  const normalizedEntryName = entryName.replaceAll("\\", "/").toLowerCase();
  const matches = zip
    .getEntries()
    .filter(
      (entry) => !entry.isDirectory && entry.entryName.replaceAll("\\", "/").toLowerCase() === normalizedEntryName,
    );
  if (matches.length !== 1) {
    throw new Error(
      matches.length === 0
        ? `${runtimeLabel} archive is missing ${entryName}.`
        : `${runtimeLabel} archive contains duplicate ${entryName} entries.`,
    );
  }
  return matches[0]!.getData();
}

/**
 * Install the pinned San Andreas DE loader stack. Only the required runtime binaries are selected
 * from the official archives: Ultimate ASI Loader's dinput8.dll is deliberately written as
 * version.dll, CLEO Redux loads beside it, IniFiles persists survival settings, and Input provides
 * the keyboard polling used by the in-game F6 menu. Existing foreign files are never overwritten or claimed.
 */
async function installSanAndreasRuntime(gtaPath: string, cfg: GtaSanAndreasDeEngineConfig): Promise<RuntimeResult> {
  const existingOwner = getRuntimeOwner(gtaPath, CLEO_REDUX_RUNTIME);
  if (hasSanAndreasRuntime(gtaPath, cfg) && !existingOwner?.managedByUs) {
    return { success: true, runtime: CLEO_REDUX_RUNTIME, managedByUs: false };
  }

  const prior = getFootprint(gtaPath, runtimeFootprintKey(CLEO_REDUX_RUNTIME));
  const inherited = existingOwner?.managedByUs ? await computeInheritableRels(gtaPath, prior) : new Set<string>();
  const inheritedLower = new Set(Array.from(inherited, (rel) => rel.toLowerCase()));
  const cleoZipPath = path.join(getEngineHost().tempDir(), `cleo-redux-${Date.now()}.zip`);
  const loaderZipPath = path.join(getEngineHost().tempDir(), `ultimate-asi-loader-${Date.now()}.zip`);
  let cleoBinary: Buffer;
  let iniFilesBinary: Buffer;
  let inputBinary: Buffer;
  let loaderBinary: Buffer;

  try {
    await downloadFile(cfg.runtimes.cleoRedux.url, cleoZipPath);
    await downloadFile(cfg.runtimes.ultimateAsiLoader.url, loaderZipPath);
    const [cleoArchive, loaderArchive] = await Promise.all([
      fs.promises.readFile(cleoZipPath),
      fs.promises.readFile(loaderZipPath),
    ]);
    const cleoArchiveHash = sha256Bytes(cleoArchive);
    const loaderArchiveHash = sha256Bytes(loaderArchive);
    if (cleoArchiveHash.toLowerCase() !== cfg.runtimes.cleoRedux.sha256.toLowerCase()) {
      throw new Error(
        `CLEO Redux ${cfg.runtimes.cleoRedux.version} archive failed SHA-256 verification (expected ${cfg.runtimes.cleoRedux.sha256}, got ${cleoArchiveHash}).`,
      );
    }
    if (loaderArchiveHash.toLowerCase() !== cfg.runtimes.ultimateAsiLoader.sha256.toLowerCase()) {
      throw new Error(
        `Ultimate ASI Loader ${cfg.runtimes.ultimateAsiLoader.version} archive failed SHA-256 verification (expected ${cfg.runtimes.ultimateAsiLoader.sha256}, got ${loaderArchiveHash}).`,
      );
    }

    const cleoZip = new AdmZip(cleoArchive);
    cleoBinary = requiredArchiveEntry(cleoZip, "cleo_redux64.asi", "CLEO Redux");
    iniFilesBinary = requiredArchiveEntry(cleoZip, "CLEO/CLEO_PLUGINS/IniFiles64.cleo", "CLEO Redux");
    inputBinary = requiredArchiveEntry(cleoZip, "CLEO/CLEO_PLUGINS/Input64.cleo", "CLEO Redux");
    loaderBinary = requiredArchiveEntry(new AdmZip(loaderArchive), "dinput8.dll", "Ultimate ASI Loader");
    const cleoRuntimeHash = sha256Bytes(cleoBinary);
    const iniFilesHash = sha256Bytes(iniFilesBinary);
    const inputHash = sha256Bytes(inputBinary);
    const loaderBinaryHash = sha256Bytes(loaderBinary);
    if (cleoRuntimeHash.toLowerCase() !== cfg.runtimes.cleoRedux.runtimeSha256.toLowerCase()) {
      throw new Error(
        `CLEO Redux runtime failed SHA-256 verification (expected ${cfg.runtimes.cleoRedux.runtimeSha256}, got ${cleoRuntimeHash}).`,
      );
    }
    if (iniFilesHash.toLowerCase() !== cfg.runtimes.cleoRedux.iniFilesSha256.toLowerCase()) {
      throw new Error(
        `CLEO Redux IniFiles plugin failed SHA-256 verification (expected ${cfg.runtimes.cleoRedux.iniFilesSha256}, got ${iniFilesHash}).`,
      );
    }
    if (inputHash.toLowerCase() !== cfg.runtimes.cleoRedux.inputSha256.toLowerCase()) {
      throw new Error(
        `CLEO Redux Input plugin failed SHA-256 verification (expected ${cfg.runtimes.cleoRedux.inputSha256}, got ${inputHash}).`,
      );
    }
    if (loaderBinaryHash.toLowerCase() !== cfg.runtimes.ultimateAsiLoader.loaderSha256.toLowerCase()) {
      throw new Error(
        `Ultimate ASI Loader binary failed SHA-256 verification (expected ${cfg.runtimes.ultimateAsiLoader.loaderSha256}, got ${loaderBinaryHash}).`,
      );
    }
  } finally {
    for (const tmpFile of [cleoZipPath, loaderZipPath]) {
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        /* ignore cleanup failure */
      }
    }
  }

  const rels = sanAndreasRuntimeRels(cfg);
  const payloads = new Map<string, Buffer>([
    [rels.loader, loaderBinary!],
    [rels.cleo, cleoBinary!],
    [rels.iniFiles, iniFilesBinary!],
    [rels.input, inputBinary!],
    [rels.cleoLicense, Buffer.from(CLEO_REDUX_LICENSE, "utf8")],
    [rels.loaderLicense, Buffer.from(ULTIMATE_ASI_LOADER_LICENSE, "utf8")],
    [
      rels.textMarker,
      Buffer.from(
        `Managed by HypeMyStream; keeps CLEO_TEXT available for CLEO Redux ${cfg.runtimes.cleoRedux.version}.\n`,
        "utf8",
      ),
    ],
  ]);
  const preexistedRels = new Set<string>();
  let wroteAny = false;
  for (const [rel, data] of payloads) {
    const abs = path.join(gtaPath, ...rel.split("/"));
    const existed = fs.existsSync(abs);
    const wasOurs = inheritedLower.has(rel.toLowerCase());
    if (existed && !wasOurs) {
      preexistedRels.add(rel);
      continue;
    }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    await fs.promises.writeFile(abs, data);
    wroteAny = true;
  }

  if (!hasSanAndreasRuntime(gtaPath, cfg)) {
    throw new Error("The San Andreas runtime is incomplete. Remove the conflicting loader files or restore them.");
  }

  const files = await buildFootprintFilesAsync(gtaPath, payloads.keys(), { preexistedRels, inheritedRels: inherited });
  const { carryover } = await reapSupersededFilesAsync(gtaPath, prior, files);
  completeInstall(gtaPath, runtimeFootprintKey(CLEO_REDUX_RUNTIME), files.concat(carryover), CLEO_REDUX_RUNTIME);
  const managedByUs = existingOwner?.managedByUs === true || wroteAny;
  setRuntimeOwner(gtaPath, CLEO_REDUX_RUNTIME, {
    managedByUs,
    fingerprint: (await sanAndreasRuntimeFingerprint(gtaPath, cfg)) ?? "",
    releaseId: `${cfg.runtimes.cleoRedux.version}+ual-${cfg.runtimes.ultimateAsiLoader.version}`,
    sourceUrl: cfg.runtimes.cleoRedux.url,
    installedAt: new Date().toISOString(),
  });
  return { success: true, runtime: CLEO_REDUX_RUNTIME, managedByUs };
}

/**
 * Ensure the manifest-pinned stock ChaosMod V release is present (Chaos Mode SKU prerequisite,
 * `engine_config.runtimes.chaosModV`). Unlike ScriptHookV we NEVER overwrite an existing install:
 * the streamer may run their own (possibly newer) ChaosMod — the bridge signature-scans it and
 * reports degraded on mismatch, which beats clobbering their files. Only a missing ChaosMod is
 * downloaded (pinned tag, deterministic URL), extracted into the GTA root as the canonical layout
 * (root `ChaosMod.asi` + the `chaosmod/` config dir; the zip's top-level README.txt is skipped — a
 * generic name we must not claim in the game root), hash-footprinted under its synthetic runtime
 * key, and ledger-owned for hash-gated removal on uninstall.
 */
async function installChaosMod(
  gtaPath: string,
  pin: ChaosModPin,
  gameId: string,
): Promise<{ success: true; managedByUs: boolean; preexisting: boolean }> {
  const owner = getRuntimeOwner(gtaPath, CHAOSMOD_RUNTIME);
  if (hasChaosMod(gtaPath)) {
    // Already ours (re-ensure is a no-op) or the streamer's own (respected — nothing recorded).
    return { success: true, managedByUs: owner?.managedByUs ?? false, preexisting: !owner?.managedByUs };
  }

  const tmpFile = path.join(getEngineHost().tempDir(), `chaosmod-${Date.now()}.zip`);
  await acquireChaosModZip(pin, gameId, tmpFile);

  const written: FootprintFile[] = [];
  try {
    // Filtered extraction (README.txt skipped, zip-slip guard per entry) — extract-zip can't filter,
    // so AdmZip stays; the archive read, writes and hashes are async.
    const zip = new AdmZip(await fs.promises.readFile(tmpFile));
    if (pin.sha256) {
      const asiEntry = zip.getEntry("ChaosMod.asi");
      const actualHash = asiEntry ? createHash("sha256").update(asiEntry.getData()).digest("hex") : null;
      if (actualHash?.toLowerCase() !== pin.sha256.toLowerCase()) {
        throw new Error(
          `ChaosMod V ${pin.tag} failed compatibility verification (expected ${pin.sha256}, got ${actualHash ?? "missing ChaosMod.asi"})`,
        );
      }
    }
    const root = path.resolve(gtaPath);
    for (const entry of zip.getEntries()) {
      if (entry.isDirectory) continue;
      const rel = entry.entryName.replace(/\\/g, "/");
      if (rel !== "ChaosMod.asi" && !rel.startsWith("chaosmod/")) continue;
      const abs = path.resolve(root, rel);
      // Zip-slip guard: `chaosmod/../../evil` passes the prefix filter above — it must never
      // resolve outside the GTA install root.
      if (abs !== root && !abs.startsWith(root + path.sep)) continue;
      const preexisted = fs.existsSync(abs);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      await fs.promises.writeFile(abs, entry.getData());
      const sha256 = await hashFileAsync(abs);
      if (sha256 !== null) written.push({ rel, sha256, preexisted });
    }
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      /* ignore */
    }
  }

  completeInstall(gtaPath, runtimeFootprintKey(CHAOSMOD_RUNTIME), written, CHAOSMOD_RUNTIME);
  setRuntimeOwner(gtaPath, CHAOSMOD_RUNTIME, {
    managedByUs: true,
    fingerprint: (await chaosModFingerprint(gtaPath)) ?? "",
  });
  return { success: true, managedByUs: true, preexisting: false };
}

/**
 * ChaosMod V's own opt-out for individual hooks: when `chaosmod/.blacklistedhooks` exists (the
 * `blacklistedhooks` feature flag), `Memory::Init` — run from ChaosMod.asi's DllMain, before any HMS
 * ASI loads — reads one hook name per line and skips those hooks. It trims spaces and NULs but not
 * `\r`, so the file must be LF-only.
 */
const CHAOSMOD_HOOK_BLACKLIST_REL = "chaosmod/.blacklistedhooks";

/**
 * Hooks we skip on GTA V Enhanced. `IDXGISwapChain::Present`: ChaosMod 2.2.1 reads the game's swap-chain
 * global and dereferences it with no null check; when that global is still null the game crashes on
 * load (ChaosMod.asi+0x1af741, support ticket #366). On Enhanced the hook's only consumer is ShaderHook,
 * which ChaosMod has not ported to Enhanced (it always logs "ShaderHook hook failed!"), so skipping it
 * removes no effect. Legacy keeps it — there it drives the working shader effects.
 */
const CHAOSMOD_ENHANCED_SKIPPED_HOOKS = ["IDXGISwapChain::Present"] as const;

function chaosModHookBlacklistApplies(cfg: GtaEngineConfig): cfg is GtaVEngineConfig {
  return isGtaVConfig(cfg) && editionOf(cfg) === "enhanced" && Boolean(cfg.runtimes?.chaosModV);
}

function parseHookBlacklist(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.replace(/\r$/, "").trim())
    .filter((line) => line.length > 0);
}

async function readHookBlacklist(file: string): Promise<string | null> {
  try {
    return await fs.promises.readFile(file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

/**
 * Make sure ChaosMod skips the Enhanced-unsafe hooks. Merges into a streamer's existing blacklist (their
 * lines are kept) and normalizes it to LF so ChaosMod can match every line. No-op without ChaosMod.asi.
 */
async function ensureChaosModHookBlacklist(gtaPath: string): Promise<void> {
  if (!(await pathExists(path.join(gtaPath, "ChaosMod.asi")))) return;
  const file = path.join(gtaPath, CHAOSMOD_HOOK_BLACKLIST_REL);
  const current = await readHookBlacklist(file);
  const lines = parseHookBlacklist(current ?? "");
  for (const hook of CHAOSMOD_ENHANCED_SKIPPED_HOOKS) if (!lines.includes(hook)) lines.push(hook);
  const next = `${lines.join("\n")}\n`;
  if (current === next) return;
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  await fs.promises.writeFile(file, next, "utf8");
}

/** Take our hook names back out once ChaosMod is gone; delete the file if nothing else is left in it. */
async function releaseChaosModHookBlacklist(gtaPath: string): Promise<void> {
  if (await pathExists(path.join(gtaPath, "ChaosMod.asi"))) return;
  const file = path.join(gtaPath, CHAOSMOD_HOOK_BLACKLIST_REL);
  const current = await readHookBlacklist(file);
  if (current === null) return;
  const skipped = new Set<string>(CHAOSMOD_ENHANCED_SKIPPED_HOOKS);
  const remaining = parseHookBlacklist(current).filter((line) => !skipped.has(line));
  if (remaining.length === 0) {
    await fs.promises.unlink(file);
    // Leave the folder alone unless it is now empty (it may hold the streamer's ChaosMod settings).
    await fs.promises.rmdir(path.dirname(file)).catch(() => undefined);
  } else {
    await fs.promises.writeFile(file, `${remaining.join("\n")}\n`, "utf8");
  }
}

/**
 * Decref + hash-gated removal of one runtime's footprint: remove the files we recorded (only those
 * still byte-identical to what we wrote, and only when WE own the runtime), then drop the ledger
 * entry. A footprint mismatch / foreign ownership leaves everything in place.
 */
async function removeRuntime(gtaPath: string, runtimeId: string): Promise<{ removed: string[]; failed: string[] }> {
  const owner = getRuntimeOwner(gtaPath, runtimeId);
  if (!owner?.managedByUs) return { removed: [], failed: [] };
  const footprint = getFootprint(gtaPath, runtimeFootprintKey(runtimeId));
  const res: { removed: string[]; failed: string[] } = footprint
    ? await removeOwnedFilesAsync(gtaPath, footprint).then((r) => ({ removed: r.removed, failed: r.failed }))
    : { removed: [], failed: [] };
  if (footprint && res.failed.length > 0) {
    const failedRels = new Set(res.failed);
    completeInstall(
      gtaPath,
      runtimeFootprintKey(runtimeId),
      footprint.files.filter((file) => failedRels.has(file.rel)),
      footprint.runtime,
    );
    if (runtimeId === SCRIPTHOOKV_RUNTIME) {
      setRuntimeOwner(gtaPath, runtimeId, { ...owner, fingerprint: SCRIPTHOOKV_CLEANUP_PENDING_FINGERPRINT });
    }
  } else {
    clearFootprint(gtaPath, runtimeFootprintKey(runtimeId));
    clearRuntimeOwner(gtaPath, runtimeId);
  }
  return res;
}

/**
 * Normal decref requires the combined runtime fingerprint to match. After a partial removal, one
 * required DLL may already be gone so that fingerprint can no longer match; allow a retry only when
 * every required DLL still present is individually proven app-owned by the remaining footprint.
 */
async function canRemoveScriptHookV(gtaPath: string, edition: GtaVEdition): Promise<boolean> {
  const owner = getRuntimeOwner(gtaPath, SCRIPTHOOKV_RUNTIME);
  if (!owner?.managedByUs) return false;
  if ((await scriptHookVFingerprint(gtaPath, edition)) === owner.fingerprint) return true;
  if (owner.fingerprint !== SCRIPTHOOKV_CLEANUP_PENDING_FINGERPRINT) return false;

  const footprint = getFootprint(gtaPath, runtimeFootprintKey(SCRIPTHOOKV_RUNTIME));
  if (!footprint) return false;
  // Sequential with early exit, like the `every` it replaces.
  for (const requiredRel of gtaRuntimeRequiredFiles(edition)) {
    const abs = path.join(gtaPath, requiredRel);
    if (!fs.existsSync(abs)) continue;
    const recorded = footprint.files.find((file) => file.rel.toLowerCase() === requiredRel.toLowerCase());
    if (!recorded || recorded.preexisted || (await hashFileAsync(abs)) !== recorded.sha256) return false;
  }
  return true;
}

// ── handler ─────────────────────────────────────────────────────────────────

const descriptor: EngineDescriptor = {
  engine: "gta",
  // Each SKU's own `.asi` plugin hosts a localhost HTTP bridge, served at the root (no path prefix).
  transport: { kind: "localhost-http", pathPrefix: "" },
  sharedRuntime: SCRIPTHOOKV_RUNTIME,
};

export const gtaHandler: EngineHandler = {
  descriptor,

  validateInstallPath(installPath, game): string | null {
    const cfg = cfgOf(game);
    if (isSanAndreasFamilyConfig(cfg)) return null;
    const edition = editionOf(cfg);
    return isGtaVEditionInstallPath(installPath, edition) ? null : wrongEditionMessage(edition);
  },

  sharedRuntimeFor(game): SharedRuntimeId | null {
    const cfg = cfgOf(game);
    // The native San Andreas profile ships its proxy loader inside its own footprint: no shared
    // runtime, so no runtime gate, wizard step, or refcount.
    if (isSanAndreasNativeConfig(cfg)) return null;
    return isSanAndreasConfig(cfg) ? CLEO_REDUX_RUNTIME : SCRIPTHOOKV_RUNTIME;
  },

  async detect(game): Promise<EngineInstallation[]> {
    const cfg = cfgOf(game);
    const installs: EngineInstallation[] = [];

    if (isSanAndreasFamilyConfig(cfg)) {
      const addInstall = async (dir: string, label: string, source: InstallStore): Promise<void> => {
        if (installs.some((install) => sameInstallPath(install.path, dir))) return;
        if (isSanAndreasNativeConfig(cfg)) {
          const modPresent = await hasModAsync(dir, cfg);
          installs.push({
            gameId: game.id,
            path: dir,
            label,
            source,
            details: ["Definitive Edition", modPresent ? "HMS mod" : "no mod"],
          });
          return;
        }
        const [runtime, modPresent] = await Promise.all([inspectSanAndreasRuntime(dir, cfg), hasModAsync(dir, cfg)]);
        installs.push({
          gameId: game.id,
          path: dir,
          label,
          source,
          details: [
            "Definitive Edition",
            runtime.present ? "CLEO Redux" : runtime.needsRepair ? "CLEO runtime needs repair" : "CLEO runtime missing",
            modPresent ? "HMS mod" : "no mod",
          ],
        });
      };

      // Prefer ownership-specific launchers when more than one launcher happens to index the same
      // directory. AppName is Epic's stable catalog key; the public product name can change.
      // The three launcher lookups are independent, so run them concurrently; adding in this fixed
      // order keeps the Steam → Epic → Rockstar preference for a folder several launchers index.
      const [steamDir, epicDir, rockstarDir] = await Promise.all([
        findSteamGameInstallPath(cfg.steamAppId),
        findEpicGameInstallPathByAppName(cfg.epicAppName),
        findRockstarGtaInstallPath({ markerPaths: [cfg.launcherExe, `${cfg.binariesPath}/SanAndreas.exe`] }),
      ]);
      if (steamDir && (await pathExists(steamDir))) await addInstall(steamDir, "Steam", "steam");
      if (epicDir && (await pathExists(epicDir))) await addInstall(epicDir, "Epic Games", "epic");
      if (rockstarDir && (await pathExists(rockstarDir))) await addInstall(rockstarDir, "Rockstar Games", "rockstar");
      return installs;
    }

    // Detect this SKU's GTA V edition through Steam (the edition's own app id), Epic (one generic
    // listing, classified by executable), and Rockstar Games Launcher (registry/settings/folder scan
    // with the edition's marker exe + guard). The other edition's copies are never offered. Steam wins
    // when multiple launchers point at the same physical folder.
    const edition = editionOf(cfg);
    const isEdition = async (dir: string) => (await gtaVEditionOfInstallPathAsync(dir)) === edition;
    const addInstall = async (dir: string, label: string, source: InstallStore): Promise<void> => {
      const [chaosMod, shvPresent, modPresent] = await Promise.all([
        inspectChaosMod(dir, cfg.runtimes?.chaosModV),
        hasScriptHookVAsync(dir, edition),
        hasModAsync(dir, cfg),
      ]);
      installs.push({
        gameId: game.id,
        path: dir,
        label,
        source,
        details: [
          `${GTA_V_EDITION_LABEL[edition]} Edition`,
          shvPresent ? "GTA Runtime" : "GTA Runtime missing",
          ...(cfg.runtimes?.chaosModV
            ? [chaosMod.compatible ? "ChaosMod V" : chaosMod.present ? "ChaosMod V incompatible" : "ChaosMod V missing"]
            : []),
          modPresent ? "HMS mod" : "no mod",
        ],
      });
    };

    const steamDir = await findSteamGameInstallPath(steamAppIdFor(cfg));
    if (steamDir && (await isEdition(steamDir))) await addInstall(steamDir, "Steam", "steam");

    for (const epicApp of await listEpicInstalledApps()) {
      const epicDir = epicApp.installLocation;
      if (!installs.some((install) => sameInstallPath(install.path, epicDir)) && (await isEdition(epicDir))) {
        await addInstall(epicDir, "Epic Games", "epic");
      }
    }

    const rockstarDir = await findRockstarGtaInstallPath(rockstarGtaVEditionOptions(edition));
    if (
      rockstarDir &&
      !installs.some((install) => sameInstallPath(install.path, rockstarDir)) &&
      (await pathExists(rockstarDir))
    ) {
      await addInstall(rockstarDir, "Rockstar Games", "rockstar");
    }
    return installs;
  },

  async inspect(installPath: string, game): Promise<InstallState> {
    const cfg = cfgOf(game);
    if (isSanAndreasNativeConfig(cfg)) {
      const [installed, conflicts] = await Promise.all([
        hasModAsync(installPath, cfg),
        detectSanAndreasNativeConflicts(installPath, game.id, cfg),
      ]);
      // No separate runtime: the proxy loader is part of the mod footprint. Report the runtime as
      // present so nothing waits on a runtime step that does not exist.
      return {
        installed,
        runtimePresent: true,
        runtimeManagedByUs: false,
        runtimeReleaseId: null,
        runtimeBaselineRequired: false,
        runtimeNeedsRepair: false,
        conflicts,
      };
    }
    if (isSanAndreasConfig(cfg)) {
      const owner = getRuntimeOwner(installPath, CLEO_REDUX_RUNTIME);
      const [runtime, installed] = await Promise.all([
        inspectSanAndreasRuntime(installPath, cfg),
        hasModAsync(installPath, cfg),
      ]);
      return {
        installed,
        runtimePresent: runtime.present,
        runtimeManagedByUs: owner?.managedByUs ?? false,
        runtimeReleaseId: runtime.releaseId,
        runtimeBaselineRequired: runtime.baselineRequired,
        runtimeNeedsRepair: runtime.needsRepair,
        conflicts: [],
      };
    }

    const owner = getRuntimeOwner(installPath, SCRIPTHOOKV_RUNTIME);
    // ScriptHookV is the engine-wide prerequisite; a SKU that pins ChaosMod V (Chaos Mode) also
    // needs it on disk before its bridge can resolve, so fold it into runtimePresent.
    const chaosModPin = cfg.runtimes?.chaosModV;
    const [runtime, chaosMod, installed] = await Promise.all([
      inspectGtaRuntime(installPath, editionOf(cfg)),
      inspectChaosMod(installPath, chaosModPin),
      hasModAsync(installPath, cfg),
    ]);
    const chaosModReady = chaosModPin ? chaosMod.compatible : true;
    return {
      installed,
      runtimePresent: runtime.present && chaosModReady,
      runtimeManagedByUs: owner?.managedByUs ?? false,
      runtimeReleaseId: runtime.releaseId,
      runtimeBaselineRequired: runtime.baselineRequired,
      runtimeNeedsRepair: runtime.needsRepair || (runtime.present && !chaosModReady),
      conflicts: await detectGtaConflicts(installPath, cfg, chaosMod),
    };
  },

  async ensureRuntime(installPath: string, game): Promise<RuntimeResult> {
    const cfg = cfgOf(game);
    if (isSanAndreasNativeConfig(cfg)) {
      // Unreachable through the gated flows (sharedRuntimeFor is null); refuse rather than install
      // a runtime this SKU never uses.
      throw new Error(`${game.name} has no separate mod runtime — install the mod directly.`);
    }
    const invalidPath = gtaHandler.validateInstallPath?.(installPath, game);
    if (invalidPath) throw new Error(invalidPath);
    // GTA V ships on Game Pass and declares BattlEye, so a non-Steam copy is refused unless the
    // manifest declares that store's SKU. GTA has no store detection yet, but a manually-picked
    // folder under a gaming root reaches here — and ScriptHookV next to a live anti-cheat is
    // exactly the account risk the gate exists to prevent (see anti-cheat-guard.ts, issue #1004).
    await assertNoStoreAntiCheatConflict(installPath, game);
    // Epic/Rockstar copies often live under Program Files (Users:RX). Ask Windows once for
    // Modify, then keep writing as the normal user so later updates/uninstalls don't need admin.
    await ensureUserWritableInstallPath(installPath);
    // ScriptHookV first (the engine-wide shared runtime), then any manifest-pinned SKU
    // prerequisite: Chaos Mode declares stock ChaosMod V via engine_config.runtimes.chaosModV.
    // (SHVDN, the old second step, is gone with the retired C# mod.)
    if (isSanAndreasConfig(cfg)) return installSanAndreasRuntime(installPath, cfg);

    const shv = await installScriptHookV(installPath, editionOf(cfg));
    const pin = cfg.runtimes?.chaosModV;
    if (pin) await installChaosMod(installPath, pin, game.id);
    if (chaosModHookBlacklistApplies(cfg)) await ensureChaosModHookBlacklist(installPath);
    return shv;
  },

  async recoverConflicts(installPath: string, game): Promise<ConflictRecoveryResult> {
    await assertNoStoreAntiCheatConflict(installPath, game);
    await ensureUserWritableInstallPath(installPath);
    const cfg = cfgOf(game);
    if (isSanAndreasConfig(cfg)) {
      return { status: "complete", quarantined: [], failed: [], backupPath: null, repairFailed: false };
    }
    const conflicts = isSanAndreasNativeConfig(cfg)
      ? await detectSanAndreasNativeConflicts(installPath, game.id, cfg)
      : (
          await detectGtaConflicts(installPath, cfg, await inspectChaosMod(installPath, cfg.runtimes?.chaosModV))
        ).filter((conflict) => conflict.recoverable);
    if (conflicts.length === 0) {
      return { status: "complete", quarantined: [], failed: [], backupPath: null, repairFailed: false };
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    let backupPath = path.join(CONFLICT_BACKUP_DIR, stamp);
    for (let suffix = 2; fs.existsSync(path.join(installPath, backupPath)); suffix++) {
      backupPath = path.join(CONFLICT_BACKUP_DIR, `${stamp}-${suffix}`);
    }

    const quarantined: string[] = [];
    const failed: string[] = [];
    let reinstallChaosMod = false;
    let repairFailed = false;
    for (const conflict of conflicts) {
      const result = quarantineConflict(installPath, backupPath, conflict);
      quarantined.push(...result.quarantined);
      failed.push(...result.failed);
      if (
        conflict.code === "gta-incompatible-chaosmod" &&
        result.failed.length === 0 &&
        result.quarantined.includes("ChaosMod.asi")
      ) {
        reinstallChaosMod = true;
      }
    }

    if (reinstallChaosMod && isGtaVConfig(cfg) && cfg.runtimes?.chaosModV) {
      try {
        await installChaosMod(installPath, cfg.runtimes.chaosModV, game.id);
      } catch (err) {
        repairFailed = true;
        log("error", "Mod conflicts: supported runtime reinstall failed after quarantine", {
          gameId: game.id,
          conflictCodes: conflicts.map((conflict) => conflict.code),
          backupPath: quarantined.length > 0 ? backupPath : null,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const uniqueFailed = [...new Set(failed)];
    const status = uniqueFailed.length > 0 || repairFailed ? "partial" : "complete";
    log(status === "partial" ? "warn" : "info", "Mod conflicts: targeted recovery completed", {
      gameId: game.id,
      conflictCodes: conflicts.map((conflict) => conflict.code),
      quarantined,
      failed: uniqueFailed,
      repairFailed,
      backupPath: quarantined.length > 0 ? backupPath : null,
    });
    return {
      status,
      quarantined,
      failed: uniqueFailed,
      backupPath: quarantined.length > 0 ? backupPath : null,
      repairFailed,
    };
  },

  async installMod(installPath: string, game): Promise<InstallResult> {
    const cfg = cfgOf(game);
    const invalidPath = gtaHandler.validateInstallPath?.(installPath, game);
    if (invalidPath) throw new Error(invalidPath);
    // Never write our .asi into an anti-cheat game's non-Steam copy (see anti-cheat-guard.ts).
    await assertNoStoreAntiCheatConflict(installPath, game);
    await ensureUserWritableInstallPath(installPath);
    // The native San Andreas profile has no shared runtime; its footprint records none, which also
    // keeps it out of the CLEO Redux refcount in uninstall.
    const runtime = isSanAndreasNativeConfig(cfg)
      ? undefined
      : isSanAndreasConfig(cfg)
        ? CLEO_REDUX_RUNTIME
        : SCRIPTHOOKV_RUNTIME;
    let devModUrl: string | null = null;
    if (getEngineHost().isDev && process.env.HMS_DEV_MOD_BASE_URL) {
      const slug = game.modSlug ?? (await getEngineHost().devManifestSlug?.(game.id));
      if (slug) {
        devModUrl = `${process.env.HMS_DEV_MOD_BASE_URL.replace(/\/$/, "")}/${encodeURIComponent(slug)}.zip`;
      }
    }
    if (!devModUrl && !game.modFileUrl) throw new Error(`No mod file URL configured for ${game.id}`);

    // Over-the-top update/reinstall: prior-owned files still byte-identical on disk stay OURS
    // (pre-write existence sampling would otherwise demote them every update). Resolved pre-extract.
    // The `__runtime__:*` footprints (SHV/ChaosMod) are separate ledger keys and can't leak in here.
    const prior = getFootprint(installPath, game.id);
    const inherited = await computeInheritableRels(installPath, prior);
    if (isSanAndreasNativeConfig(cfg) && (await foreignProxyDll(installPath, game.id, cfg))) {
      // Never overwrite (and later claim) another mod's loader. Resolved via recoverConflicts.
      throw new Error(
        `${cfg.proxyDll} already exists and was not installed by HypeMyStream. Move it out of the game folder (or use Fix in the app) and try again.`,
      );
    }

    // Exchange the identity URL for a fetchable (signed) one BEFORE journalling install intent —
    // an unauthorized user fails here with the prior footprint untouched.
    const zipUrl = devModUrl ?? (await resolveModDownloadUrl(game));

    beginInstall(installPath, game.id, runtime, prior?.files);
    try {
      const { rels, preexistedRels } = await installModArchiveHashed(
        installPath,
        zipUrl,
        isSanAndreasFamilyConfig(cfg) ? cfg.modFiles : undefined,
        "GTA",
      );
      const files = await buildFootprintFilesAsync(installPath, rels, { preexistedRels, inheritedRels: inherited });
      // Reap prior-owned files the new zip no longer ships; failed deletions (locked) carry over so
      // the next uninstall/update retries. Before completeInstall for crash safety (journal restores).
      const { result: reap, carryover } = await reapSupersededFilesAsync(installPath, prior, files);
      completeInstall(installPath, game.id, files.concat(carryover), runtime);

      setInstall(game.id, { path: installPath, sourceHash: hashSourceUrl(devModUrl ?? game.modFileUrl!) });
      return { success: true, filesWritten: files.length, reaped: reap.removed.length, reapFailed: reap.failed.length };
    } catch (err) {
      // Failed (not crashed) install: restore the prior footprint (verify then flags overwritten
      // files → Repair) or clear a fresh install's journal, instead of waiting for next-boot reconcile.
      if (prior) completeInstall(installPath, game.id, prior.files, prior.runtime);
      else clearFootprint(installPath, game.id);
      throw err;
    }
  },

  async uninstall(installPath: string, game): Promise<RemoveResult> {
    await ensureUserWritableInstallPath(installPath);
    const cfg = cfgOf(game);
    const removed: string[] = [];
    const failed: string[] = [];

    // 1. Remove EXACTLY our mod footprint (hash-gated). Empty dirs (e.g. scripts/) pruned inside.
    const footprint = getFootprint(installPath, game.id);
    let modFailedFiles: FootprintFile[] = [];
    if (footprint) {
      const res = await removeOwnedFilesAsync(installPath, footprint);
      removed.push(...res.removed);
      failed.push(...res.failed);
      const failedRels = new Set(res.failed);
      modFailedFiles = footprint.files.filter((file) => failedRels.has(file.rel));
    }

    // 2. Decref this profile's shared runtime. Runtime removal requires HMS ownership and no OTHER
    //    game on this path; every deletion is hash-gated, so streamer-owned/modified files stay.
    //    ScriptHookV additionally checks its combined fingerprint or partial-cleanup sentinel.
    //    Exclude the synthetic `__runtime__:*` footprint keys — they share the path but are not games,
    //    so they must not inflate the refcount (else the runtime would never decref).
    //    CLEO Redux counts only siblings whose footprint records it (every CLEO SKU install does), so
    //    a native San Andreas SKU sharing the folder never keeps CLEO alive — nor removes it: the
    //    native profile has no runtime to decref.
    const siblings = gameIdsOnPath(installPath).filter((id) => id !== game.id && !id.startsWith("__runtime__:"));
    const stillReferenced = isSanAndreasConfig(cfg)
      ? siblings.some((id) => getFootprint(installPath, id)?.runtime === CLEO_REDUX_RUNTIME)
      : siblings.length > 0;
    if (!stillReferenced && modFailedFiles.length === 0 && !isSanAndreasNativeConfig(cfg)) {
      if (isSanAndreasConfig(cfg)) {
        const r = await removeRuntime(installPath, CLEO_REDUX_RUNTIME);
        removed.push(...r.removed);
        failed.push(...r.failed);
      } else if (await canRemoveScriptHookV(installPath, editionOf(cfg))) {
        const r = await removeRuntime(installPath, SCRIPTHOOKV_RUNTIME);
        removed.push(...r.removed);
        failed.push(...r.failed);
      }
      // Manifest-pinned ChaosMod V (Chaos Mode SKU): decref exactly like SHV — owner + fingerprint
      // must match, removal is hash-gated against its footprint. A streamer's own ChaosMod has no
      // ledger entry and is never touched.
      if (isGtaVConfig(cfg)) {
        const cmOwner = getRuntimeOwner(installPath, CHAOSMOD_RUNTIME);
        if (cmOwner && (await chaosModFingerprint(installPath)) === cmOwner.fingerprint) {
          const r = await removeRuntime(installPath, CHAOSMOD_RUNTIME);
          removed.push(...r.removed);
          failed.push(...r.failed);
        }
        if (chaosModHookBlacklistApplies(cfg)) {
          await releaseChaosModHookBlacklist(installPath).catch((err) =>
            log("warn", "ChaosMod V: could not tidy the hook blacklist", { gameId: game.id, error: String(err) }),
          );
        }
        // Transitional cleanup (Phase 4 removal candidate): we no longer install ScriptHookVDotNet,
        // but a pre-split install may still have an owned `shvdn` ledger entry + files. Self-clean it
        // here, hash-gated exactly like before, so those users aren't left with an orphaned runtime.
        const shvdnOwner = getRuntimeOwner(installPath, SHVDN_RUNTIME);
        const shvdnFp = await hashFileAsync(path.join(installPath, "ScriptHookVDotNet3.dll"));
        if (shvdnOwner && shvdnFp === shvdnOwner.fingerprint) {
          const r = await removeRuntime(installPath, SHVDN_RUNTIME);
          removed.push(...r.removed);
          failed.push(...r.failed);
        }
      }
    }

    if (footprint && modFailedFiles.length > 0) {
      completeInstall(installPath, game.id, modFailedFiles, footprint.runtime);
    } else {
      clearFootprint(installPath, game.id);
      clearInstall(game.id);
    }
    return { removed, failed };
  },

  async launch(installPath: string, game): Promise<SimpleResult> {
    const cfg = cfgOf(game);
    // A non-Steam copy of an anti-cheat SKU refuses before any launcher bootstrap — the
    // BattlEye-opt-out the Rockstar/Steam paths rely on is a Steam/RGL concept (see
    // anti-cheat-guard.ts). Declared store SKUs pass; nothing declares one today.
    await assertNoStoreAntiCheatConflict(installPath, game);
    // Re-assert before every launch: covers installs set up before this existed and a streamer's own
    // ChaosMod. ChaosMod reads the file in its DllMain, so it must be on disk before the game starts.
    if (chaosModHookBlacklistApplies(cfg)) {
      await ensureChaosModHookBlacklist(installPath).catch((err) =>
        log("warn", "ChaosMod V: could not write the hook blacklist", { gameId: game.id, error: String(err) }),
      );
    }
    const steamDir = await findSteamGameInstallPath(steamAppIdFor(cfg));
    if (
      steamDir &&
      sameInstallPath(installPath, steamDir) &&
      (isSanAndreasFamilyConfig(cfg) || isGtaVEditionInstallPath(installPath, editionOf(cfg)))
    ) {
      // Keep Steam's overlay, playtime, and persistent launch options (notably -nobattleye).
      await getEngineHost().openExternal(`steam://run/${steamAppIdFor(cfg)}`);
      return { success: true };
    }

    if (isSanAndreasFamilyConfig(cfg)) {
      const epicApp = await findEpicAppByInstallPath(installPath);
      if (epicApp && epicApp.appName.toLowerCase() === cfg.epicAppName.toLowerCase()) {
        await getEngineHost().openExternal(epicLaunchUrl(epicApp));
        return { success: true };
      }

      // Rockstar and manually selected copies both expose the title-specific launcher bootstrap.
      // Never fall through to GTA V executable names for this profile.
      const launcherExe = path.join(installPath, cfg.launcherExe);
      if (fs.existsSync(launcherExe)) {
        const result = await getEngineHost().openPath(launcherExe);
        if (result) throw new Error(result);
        return { success: true };
      }

      // Preserve the generic recorded-path fallback if a launcher manifest disappeared.
      await getEngineHost().openExternal(`steam://run/${cfg.steamAppId}`);
      return { success: true };
    }

    const edition = editionOf(cfg);
    const epicApp = await findEpicAppByInstallPath(installPath);
    if (epicApp && isGtaVEditionInstallPath(installPath, edition)) {
      await getEngineHost().openExternal(epicLaunchUrl(epicApp));
      return { success: true };
    }

    // Rockstar-owned and manually selected copies launch through GTA's launcher bootstrap (both
    // editions ship PlayGTAV.exe). This hands control back to Rockstar Games Launcher, where the user
    // configured the BattlEye option.
    const launcherExe = ["PlayGTAV.exe", GTA_V_EDITION_EXE[edition]]
      .map((name) => path.join(installPath, name))
      .find((candidate) => fs.existsSync(candidate));
    if (launcherExe) {
      const result = await getEngineHost().openPath(launcherExe);
      if (result) throw new Error(result);
      return { success: true };
    }

    // Preserve the previous behavior for a recorded path that can no longer be classified.
    await getEngineHost().openExternal(`steam://run/${steamAppIdFor(cfg)}`);
    return { success: true };
  },

  async openFolder(installPath: string): Promise<void> {
    const result = await getEngineHost().openPath(installPath);
    if (result) throw new Error(result);
  },

  async fetchRuntimeLatest(game): Promise<{ releaseId: string; displayVersion: string } | null> {
    const cfg = cfgOf(game);
    if (isSanAndreasNativeConfig(cfg)) return null;
    if (isSanAndreasConfig(cfg)) {
      return {
        releaseId: `${cfg.runtimes.cleoRedux.version}+ual-${cfg.runtimes.ultimateAsiLoader.version}`,
        displayVersion: `CLEO Redux ${cfg.runtimes.cleoRedux.version} + Ultimate ASI Loader ${cfg.runtimes.ultimateAsiLoader.version}`,
      };
    }
    const latest = await fetchLatestShv();
    return { releaseId: latest.version, displayVersion: latest.version };
  },
};

// ── exports for the generic engine stack (registry-dispatched; calls these internals) ──────────

export {
  GTA_ASI_LOADER,
  CHAOSMOD_RUNTIME,
  CLEO_REDUX_RUNTIME,
  SCRIPTHOOKV_RUNTIME,
  SCRIPTHOOKV_CLEANUP_PENDING_FINGERPRINT,
  SHVDN_RUNTIME,
  hasChaosMod as gtaHasChaosMod,
  hasMod as gtaHasMod,
  hasScriptHookV as gtaHasScriptHookV,
  inspectGtaRuntime,
  installChaosMod,
  installSanAndreasRuntime,
  installScriptHookV,
  removeRuntime as removeGtaRuntime,
  runtimeFootprintKey as gtaRuntimeFootprintKey,
};
