import { exec, execFile } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type { SharedRuntimeId, UnrealEngineConfig } from "@hms/game-manifest";
import AdmZip from "adm-zip";
import extract from "extract-zip";
import { epicLaunchUrl, findEpicAppByInstallPath, findEpicGameInstallPath } from "../../epic/library";
import { getEngineHost } from "../../host";
import { log } from "../../log";
import { downloadFile, resolveModDownloadUrl } from "../../mod-installer";
import type { Game } from "../../shared/game-types";
import { findSteamGameInstallPath, listSteamCommonGameDirs } from "../../steam/library-folders";
import { pathExists } from "../../store-names";
import { isXboxInstallPath, listXboxGameContentDirs } from "../../xbox/library";
import { resolveXboxRegisteredExecutable } from "../../xbox/registered-exe";
import { assertNoStoreAntiCheatConflict } from "../anti-cheat-guard";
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
  pruneEmptyDirs,
  reapSupersededFilesAsync,
  removeOwnedFilesAsync,
  setInstall,
  setRuntimeOwner,
} from "../install-state";
import { type OverlayStoreId, epicStoreOverlay, storeOverlay, xboxStoreOverlay } from "../store-overlay";
import {
  type EngineDescriptor,
  type EngineHandler,
  type EngineInstallation,
  EpicAntiCheatUnsupportedError,
  EpicLaunchUnsupportedError,
  type InstallResult,
  type InstallState,
  type RemoveResult,
  type RuntimeResult,
  type SimpleResult,
  XboxAntiCheatUnsupportedError,
  XboxLaunchUnsupportedError,
} from "../types";
import { type Ue4ssLatest, fetchLatestUe4ss } from "./ue4ss-source";

/** The shared loader every Unreal mod depends on. Recorded/ refcounted in the runtime ledger. */
const UE4SS_RUNTIME: SharedRuntimeId = "ue4ss";

// ── UE4SS acquisition (retried) ─────────────────────────────────────────────

const UE4SS_ACQUIRE_ATTEMPTS = 3;
const UE4SS_RETRY_DELAYS_MS = [1_000, 3_000];

/**
 * Resolve + download the configured UE4SS release into `tmpFile`, retrying transient failures.
 * GitHub throttles unauthenticated callers (429s on both the release API and the asset host), and a
 * one-shot failure here used to strand a deepClean rebuild half-done behind a raw "HTTP 429". Every
 * failed attempt is logged with variant/tag/url/status so the uploaded desktop session logs
 * (desktop_session_logs) can be grepped to track how often customers hit this in the wild.
 */
async function acquireUe4ssZip(cfg: UnrealEngineConfig, gameId: string, tmpFile: string): Promise<Ue4ssLatest> {
  let lastDetail = "";
  for (let attempt = 1; attempt <= UE4SS_ACQUIRE_ATTEMPTS; attempt++) {
    let url: string | null = null;
    try {
      const latest = await fetchLatestUe4ss(cfg.ue4ss);
      url = latest.downloadUrl;
      // node:https (downloadFile), NOT Chromium's net.fetch: GitHub's release CDN serves 429s to
      // Electron's network stack for non-browser asset fetches while plain Node/curl clients pass
      // (observed live 2026-07-10 — same URL, same machine, same second). The mod zips already
      // download through this helper, so this also unifies the two download paths.
      await downloadFile(latest.downloadUrl, tmpFile);
      if (attempt > 1) log("info", "UE4SS: download succeeded after retry", { gameId, attempt });
      return latest;
    } catch (err) {
      lastDetail = err instanceof Error ? err.message : String(err);
      const willRetry = attempt < UE4SS_ACQUIRE_ATTEMPTS;
      log(willRetry ? "warn" : "error", "UE4SS: download failed", {
        gameId,
        attempt,
        maxAttempts: UE4SS_ACQUIRE_ATTEMPTS,
        variant: cfg.ue4ss.variant,
        sourceTag: cfg.ue4ss.sourceTag ?? null,
        url,
        detail: lastDetail,
      });
      if (willRetry) await new Promise((resolve) => setTimeout(resolve, UE4SS_RETRY_DELAYS_MS[attempt - 1]));
    }
  }
  throw new Error(`Couldn't download the mod loader (UE4SS) — ${lastDetail}. Check your connection and try again.`);
}

// ── config + path helpers ──────────────────────────────────────────────────

/**
 * Narrow a raw engine_config to an Unreal config (or null). The API validates engine_config
 * with the shared Zod schema (@hms/game-manifest) on write, so this is a lightweight runtime
 * guard. It's kept inline — rather than importing the package's `parseUnrealEngineConfig` — so
 * the Electron main process has NO runtime dependency on @hms/game-manifest, whose raw ESM
 * source (extensionless relative imports) the main bundle externalizes and can't resolve.
 */
function parseUnrealEngineConfig(raw: unknown): UnrealEngineConfig | null {
  if (typeof raw !== "object" || raw === null) return null;
  const c = raw as Record<string, unknown>;
  if (c.engine !== "unreal") return null;
  if (
    typeof c.port !== "number" ||
    typeof c.binariesPath !== "string" ||
    typeof c.exeName !== "string" ||
    typeof c.modFolder !== "string"
  ) {
    return null;
  }
  const ue4ss = c.ue4ss as Record<string, unknown> | undefined;
  if (!ue4ss || (ue4ss.variant !== "stock" && ue4ss.variant !== "okaetsu-palworld")) return null;
  return {
    engine: "unreal",
    port: c.port,
    binariesPath: c.binariesPath,
    exeName: c.exeName,
    ...(typeof c.launcherExe === "string" && /^[A-Za-z0-9._-]+$/.test(c.launcherExe)
      ? { launcherExe: c.launcherExe }
      : {}),
    modFolder: c.modFolder,
    ue4ss: ue4ss as UnrealEngineConfig["ue4ss"],
    antiCheat: (c.antiCheat ?? null) as UnrealEngineConfig["antiCheat"],
    ipcDirs: Array.isArray(c.ipcDirs) ? (c.ipcDirs as string[]) : [],
  };
}

function cfgOf(game: Game): UnrealEngineConfig {
  const cfg = parseUnrealEngineConfig(game.engineConfig);
  if (!cfg) throw new Error(`Game ${game.id} has no valid 'unreal' engine_config`);
  return cfg;
}

/**
 * Overlay a declared store SKU's layout facts onto the (Steam-shaped) base config. Store builds
 * may ship different binaries dirs and exe names (`WinGDK` vs `Win64`), and the overlay's
 * `antiCheat: null` is the SKU's own validated statement — never inherited from the Steam base.
 * No-op for games without a declared `stores.<store>` block — which is the NORMAL case for Epic,
 * whose builds ship Steam's Win64 packaging and inherit the base config wholesale.
 */
function mergeStoreOverlay(cfg: UnrealEngineConfig, game: Game, store: OverlayStoreId): UnrealEngineConfig {
  const overlay = storeOverlay(game, store);
  if (!overlay) return cfg;
  return {
    ...cfg,
    binariesPath: overlay.binariesPath ?? cfg.binariesPath,
    exeName: overlay.exeName ?? cfg.exeName,
    ue4ss: overlay.ue4ssSettingsPatch
      ? {
          ...cfg.ue4ss,
          settingsPatch: { ...cfg.ue4ss.settingsPatch, ...overlay.ue4ssSettingsPatch },
        }
      : cfg.ue4ss,
    antiCheat: overlay.antiCheat,
  };
}

/**
 * Which non-Steam store an install path belongs to, derived from the path itself (never the
 * display-only `installSource`): under an Xbox gaming root → "xbox"; under an Epic launcher
 * install → "epic"; else null (Steam / manually-picked plain folder).
 */
async function activeStoreFor(installPath: string): Promise<OverlayStoreId | null> {
  if (await isXboxInstallPath(installPath)) return "xbox";
  if (await findEpicAppByInstallPath(installPath)) return "epic";
  return null;
}

/** The effective config for one install path: the store overlay applies iff the path is that store's install. */
async function cfgFor(game: Game, installPath: string): Promise<UnrealEngineConfig> {
  const cfg = cfgOf(game);
  const store = await activeStoreFor(installPath);
  return store ? mergeStoreOverlay(cfg, game, store) : cfg;
}

/** Absolute path to the game's Win64 binaries dir, e.g. <install>/Pal/Binaries/Win64. */
function binDir(installPath: string, cfg: UnrealEngineConfig): string {
  return path.join(installPath, ...cfg.binariesPath.split(/[\\/]/));
}

function exePath(installPath: string, cfg: UnrealEngineConfig): string {
  return path.join(binDir(installPath, cfg), cfg.exeName);
}

/** Candidate locations of the mod's entrypoint — the modern `ue4ss/Mods` and flat `Mods` layouts. */
function modMainCandidates(installPath: string, cfg: UnrealEngineConfig): string[] {
  const w = binDir(installPath, cfg);
  return [
    path.join(w, "ue4ss", "Mods", cfg.modFolder, "scripts", "main.lua"),
    path.join(w, "Mods", cfg.modFolder, "scripts", "main.lua"),
  ];
}

/** Absolute path to the UE4SS.dll on disk (modern ue4ss/ subdir, else legacy flat), or null. */
function ue4ssDllPath(installPath: string, cfg: UnrealEngineConfig): string | null {
  const w = binDir(installPath, cfg);
  for (const p of [path.join(w, "ue4ss", "UE4SS.dll"), path.join(w, "UE4SS.dll")]) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/** Sync check for the (cold) install paths; detect/inspect use `hasUe4ssAsync`. */
function hasUe4ss(installPath: string, cfg: UnrealEngineConfig): boolean {
  const w = binDir(installPath, cfg);
  return ue4ssDllPath(installPath, cfg) !== null && fs.existsSync(path.join(w, "dwmapi.dll"));
}

/**
 * Async twin of `hasUe4ss` for the read paths (detect/inspect run in the Electron main process on every
 * game-page open, so a sync stat per probe would stall the window pump on a slow/spun-down drive).
 */
async function hasUe4ssAsync(installPath: string, cfg: UnrealEngineConfig): Promise<boolean> {
  const w = binDir(installPath, cfg);
  const [modern, legacy, proxy] = await Promise.all([
    pathExists(path.join(w, "ue4ss", "UE4SS.dll")),
    pathExists(path.join(w, "UE4SS.dll")),
    pathExists(path.join(w, "dwmapi.dll")),
  ]);
  return (modern || legacy) && proxy;
}

async function hasMod(installPath: string, cfg: UnrealEngineConfig): Promise<boolean> {
  const present = await Promise.all(modMainCandidates(installPath, cfg).map(pathExists));
  return present.some(Boolean);
}

/** Read the marker shipped beside the mod scripts; never substitute the catalog version. */
async function installedModVersion(installPath: string, cfg: UnrealEngineConfig): Promise<string | null> {
  for (const mainLua of modMainCandidates(installPath, cfg)) {
    const marker = path.join(path.dirname(path.dirname(mainLua)), "hypemystream-version.txt");
    try {
      const version = (await fs.promises.readFile(marker, "utf8")).trim();
      if (/^\d+\.\d+(?:\.\d+)?$/.test(version)) return version;
    } catch {
      // Missing, locked, or malformed means unknown rather than falsely current.
    }
  }
  return null;
}

/** Resolve `%VAR%`-style env placeholders in an engine_config path (e.g. %LOCALAPPDATA%). */
function resolveEnvPath(p: string): string {
  return p.replace(/%([^%]+)%/g, (_, name) => process.env[name] ?? "");
}

// ── runtime fingerprint ──────────────────────────────────────────────────────

/**
 * A content fingerprint for the installed UE4SS, used to re-validate ownership before any decref:
 * a game update can replace UE4SS, flipping ground truth, so we never delete a runtime whose
 * on-disk bytes no longer match what we recorded. Hash of UE4SS.dll, or null if absent/unreadable.
 */
async function ue4ssFingerprint(installPath: string, cfg: UnrealEngineConfig): Promise<string | null> {
  const dll = ue4ssDllPath(installPath, cfg);
  return dll ? hashFileAsync(dll) : null;
}

// ── settings patch ───────────────────────────────────────────────────────────

/**
 * Force the manifest's `settingsPatch` keys into the UE4SS-settings.ini UE4SS ships, after we install
 * a runtime WE own. These are the keys whose UE4SS default would surface a debug console to the end
 * user (`[Debug]`) or crash the game on UObject access (`[ObjectDumper]`). The mod zip carries no
 * settings file — `engine_config.ue4ss.settingsPatch` is the single source. Section-agnostic: UE4SS
 * ships every key under its own section, so we rewrite each key's value in place and never reorder or
 * restructure the file. No-op when no patch is configured (a stock game whose defaults are fine).
 * NEVER call this for a runtime we don't own — we must not write a customer's settings (§6).
 *
 * `requiredKeys` marks the subset of the patch whose application is load-bearing for this install —
 * the active store overlay's keys (e.g. Hogwarts WinGDK's 4.27 engine override, without which UE4SS
 * crashes the game ~25s after launch). A required key that can't land in the ini fails the install
 * loudly; every other key keeps the existing soft-skip (warn) behavior.
 */
function applySettingsPatch(
  installPath: string,
  cfg: UnrealEngineConfig,
  requiredKeys: ReadonlySet<string> = new Set(),
): void {
  const patch = cfg.ue4ss.settingsPatch;
  if (!patch || Object.keys(patch).length === 0) return;
  const dll = ue4ssDllPath(installPath, cfg);
  if (!dll) return; // no runtime on disk — nothing to configure
  const iniPath = path.join(path.dirname(dll), "UE4SS-settings.ini");
  if (!fs.existsSync(iniPath)) {
    // A build with no settings file can't take ANY key — fatal iff one of them is load-bearing.
    failOnUnappliedRequiredKeys(requiredKeys, requiredKeys, "this UE4SS release ships no UE4SS-settings.ini");
    return;
  }

  const lines = fs.readFileSync(iniPath, "utf8").split(/\r?\n/);
  const pending = new Set(Object.keys(patch));
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)([A-Za-z0-9_]+)(\s*=\s*).*$/);
    if (!m) continue; // comment, section header, or blank — never a key=value line
    const key = m[2];
    if (Object.hasOwn(patch, key)) {
      lines[i] = `${m[1]}${key}${m[3]}${patch[key]}`;
      pending.delete(key);
    }
  }
  // Written before the required-keys check so a failure still leaves every applicable key applied —
  // the maximally-configured state for diagnosing the throw below.
  fs.writeFileSync(iniPath, lines.join("\n"));
  // A key UE4SS didn't ship has no section to live under; a sectionless line would be ignored, so we
  // never write one. Non-required keys soft-skip (warn) — but a store-required key that didn't land
  // means this runtime WILL crash the game, so failing here beats reporting a successful install.
  if (pending.size > 0) {
    failOnUnappliedRequiredKeys(pending, requiredKeys, "the shipped UE4SS-settings.ini has no such key");
    console.warn(`[unreal] settingsPatch keys absent from UE4SS-settings.ini, skipped: ${[...pending].join(", ")}`);
  }
}

/** Throw iff any key in `unapplied` is store-required. Message names the keys — they identify the SKU fact at stake. */
function failOnUnappliedRequiredKeys(
  unapplied: ReadonlySet<string>,
  requiredKeys: ReadonlySet<string>,
  reason: string,
): void {
  const missing = [...unapplied].filter((key) => requiredKeys.has(key));
  if (missing.length === 0) return;
  throw new Error(
    `Couldn't apply required UE4SS settings (${missing.join(", ")}) — ${reason}. This store's build needs them to run, so the mod loader install was stopped. This usually means the UE4SS release changed its settings format — please report it.`,
  );
}

// ── footprint capture ────────────────────────────────────────────────────────

function toForwardSlashes(p: string): string {
  return p.split(path.sep).join("/");
}

/**
 * Download + extract the mod zip into `installPath`, capturing the hashed footprint of EXACTLY the
 * files we wrote (MOD-NORMALIZATION.md §3). `preexisted` is sampled BEFORE extract (the zip lists
 * intent, not what hit disk); the hash is sampled AFTER, off the bytes actually on disk. The list
 * is journalled via beginInstall/completeInstall so a crash mid-extract is recoverable on launch.
 *
 * `preflight` runs against the downloaded zip BEFORE extraction — the last point where a refusal
 * (e.g. a store-signature collision) can abort the install without a single byte of the prior
 * install having been overwritten.
 */
async function installModArchiveHashed(
  installPath: string,
  zipUrl: string,
  preflight?: (zipPath: string) => Promise<void>,
): Promise<{ rels: string[]; preexistedRels: Set<string> }> {
  const tmpFile = path.join(getEngineHost().tempDir(), `hms-mod-${Date.now()}.zip`);
  const rels: string[] = [];
  const seen = new Set<string>();
  const preexistedRels = new Set<string>();
  try {
    await downloadFile(zipUrl, tmpFile);
    await preflight?.(tmpFile);
    await extract(tmpFile, {
      dir: installPath,
      onEntry: (entry) => {
        const fileName = (entry as { fileName?: unknown }).fileName;
        if (typeof fileName !== "string") return;
        if (fileName.endsWith("/")) return; // directory entry — only track files we can later delete
        if (fileName.startsWith("__MACOSX/")) return;
        const rel = toForwardSlashes(fileName);
        const key = rel.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        rels.push(rel);
        if (fs.existsSync(path.join(installPath, ...rel.split("/")))) preexistedRels.add(rel);
      },
    });
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      /* ignore cleanup failure */
    }
  }

  return { rels, preexistedRels };
}

/**
 * Inject the catalog's port into the mod's own folder as `hypemystream-runtime.json`, next to the
 * mod's main.lua. The mod reads it at startup and binds it — making `engine_config.port` the single
 * source of truth for the localhost bridge, instead of a port hard-coded in the mod that can drift
 * from the catalog. Written after extract and folded into the SAME hashed footprint by the caller,
 * so it's hash-gated on uninstall like every other file we write. Null if main.lua isn't on disk.
 */
async function writePortConfig(installPath: string, cfg: UnrealEngineConfig): Promise<FootprintFile | null> {
  const mainLua = modMainCandidates(installPath, cfg).find((p) => fs.existsSync(p));
  if (!mainLua) return null; // no entrypoint on disk — nothing to configure
  const abs = path.join(path.dirname(mainLua), "hypemystream-runtime.json");
  await fs.promises.writeFile(abs, JSON.stringify({ port: cfg.port }));
  const sha256 = await hashFileAsync(abs);
  if (sha256 === null) return null;
  return { rel: toForwardSlashes(path.relative(installPath, abs)), sha256, preexisted: false };
}

// ── layout-aware placement ─────────────────────────────────────────────────────

/**
 * The Mods directory the INSTALLED UE4SS actually loads from — read off ground truth, never assumed.
 * Modern RE-UE4SS keeps everything under `ue4ss/` (loads `ue4ss/Mods`); older/flat builds drop
 * UE4SS.dll + Mods straight into the binaries dir (loads `Mods`). We control neither which build
 * `ensureRuntime`'s unpinned "latest" pulls nor the UE4SS a customer brought, so resolve it at install
 * time. Null when no UE4SS is installed (the mod is inert without it).
 */
function ue4ssModsDir(installPath: string, cfg: UnrealEngineConfig): string | null {
  const w = binDir(installPath, cfg);
  if (fs.existsSync(path.join(w, "ue4ss", "UE4SS.dll"))) return path.join(w, "ue4ss", "Mods");
  if (fs.existsSync(path.join(w, "UE4SS.dll"))) return path.join(w, "Mods");
  return null;
}

/** Normalize an engine_config path (either separator) to a forward-slashed footprint rel prefix. */
function relPrefix(configPath: string): string {
  return `${configPath.split(/[\\/]/).filter(Boolean).join("/")}/`;
}

/**
 * The mod zip is authored for the STEAM SKU: its entries carry that build's binaries path baked in
 * (e.g. `Pal/Binaries/Win64/ue4ss/Mods/<mod>/…`), because the zip extracts onto the install ROOT.
 * A store SKU whose binaries live elsewhere — a GDK build under `Pal/Binaries/WinGDK` — would
 * therefore get the mod written into a directory its UE4SS never loads from: present on disk,
 * silently inert, and reported "installed" by every disk check. Move anything under the base
 * binaries path to the effective one and rewrite the footprint rels, so uninstall stays hash-gated
 * and accurate. No-op whenever the two match, which is every Steam install.
 *
 * Done here rather than by shipping a per-store zip: the artifact stays one build, and no already
 * published mod has to be re-shipped to gain store support.
 */
function relocateForStoreBinaries(
  installPath: string,
  baseCfg: UnrealEngineConfig,
  cfg: UnrealEngineConfig,
  files: FootprintFile[],
): FootprintFile[] {
  const srcPrefix = relPrefix(baseCfg.binariesPath);
  const dstPrefix = relPrefix(cfg.binariesPath);
  if (srcPrefix.toLowerCase() === dstPrefix.toLowerCase()) return files;

  const relocated: FootprintFile[] = [];
  const vacatedDirs = new Set<string>();
  for (const f of files) {
    if (!f.rel.toLowerCase().startsWith(srcPrefix.toLowerCase())) {
      relocated.push(f);
      continue;
    }
    const from = path.join(installPath, ...f.rel.split("/"));
    const newRel = dstPrefix + f.rel.slice(srcPrefix.length);
    const to = path.join(installPath, ...newRel.split("/"));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
    relocated.push({ ...f, rel: newRel });
    vacatedDirs.add(path.dirname(from));
  }
  // Prune the Pal/Binaries/Win64 chain the extract created — deepest dir first, because
  // pruneEmptyDirs walks UPWARD and stops at the first non-empty parent (handing it the binaries
  // root would find `ue4ss` still present and bail, leaving the whole empty tree behind).
  for (const dir of [...vacatedDirs].sort((a, b) => b.length - a.length)) {
    pruneEmptyDirs(installPath, dir);
  }
  return relocated;
}

/**
 * The mod zip is authored for the modern `ue4ss/Mods` layout. If the UE4SS actually installed is the
 * flat layout, move our mod folder into the `Mods` dir UE4SS loads from, rewriting the footprint rels
 * to the final location so uninstall stays hash-gated and accurate. No-op for a modern runtime (the
 * zip already targets it). Files the zip placed OUTSIDE the mod folder (e.g. a bundled
 * UE4SS-settings.ini) are left as extracted — we never relocate over a customer's settings.
 */
function placeModForLayout(installPath: string, cfg: UnrealEngineConfig, files: FootprintFile[]): FootprintFile[] {
  const w = binDir(installPath, cfg);
  const modsDir = ue4ssModsDir(installPath, cfg);
  if (!modsDir) return files; // caller guarantees UE4SS is present; nothing to relocate against
  const zipModDir = path.join(w, "ue4ss", "Mods", cfg.modFolder); // where the zip extracts the mod
  const targetModDir = path.join(modsDir, cfg.modFolder);
  if (path.resolve(zipModDir) === path.resolve(targetModDir)) return files; // modern — already correct

  const srcPrefix = `${toForwardSlashes(path.relative(installPath, zipModDir))}/`;
  const dstPrefix = `${toForwardSlashes(path.relative(installPath, targetModDir))}/`;
  const relocated: FootprintFile[] = [];
  for (const f of files) {
    if (!f.rel.startsWith(srcPrefix)) {
      relocated.push(f);
      continue;
    }
    const from = path.join(installPath, ...f.rel.split("/"));
    const newRel = dstPrefix + f.rel.slice(srcPrefix.length);
    const to = path.join(installPath, ...newRel.split("/"));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
    relocated.push({ ...f, rel: newRel });
  }
  pruneEmptyDirs(installPath, zipModDir); // the zip's now-empty ue4ss/Mods/<mod> chain
  return relocated;
}

/** Shape a packaged store signature's filename must have: one flat Lua file — no subdirs, no traversal. */
const STORE_SIGNATURE_NAME = /^[A-Za-z0-9_-]+\.lua$/;

function signatureCollisionError(targetRel: string): Error {
  return new Error(
    `Refusing to overwrite an existing UE4SS signature: ${targetRel} — it was not installed by HypeMyStream (likely a community signature file). Back it up, delete it from the game folder, then reinstall the mod.`,
  );
}

/**
 * Read-only preflight of the downloaded mod zip: raise the store-signature collision BEFORE a
 * single byte of the prior install is overwritten. activateStoreSignatureOverrides re-checks at
 * promote time (it owns the shared-state write), but by then extraction has already replaced the
 * prior install's files — a refusal there would strand the restored footprint on entries whose
 * hashes no longer match disk (verify: "modified"; uninstall skips them; recovery is Repair).
 * Refused here, the install path is left exactly as it was.
 */
async function assertNoStoreSignatureCollisions(
  zipPath: string,
  installPath: string,
  cfg: UnrealEngineConfig,
  store: OverlayStoreId | null,
  inheritedRels: ReadonlySet<string>,
): Promise<void> {
  if (!store) return;
  const modsDir = ue4ssModsDir(installPath, cfg);
  if (!modsDir) return;
  const targetDir = path.join(path.dirname(modsDir), "UE4SS_Signatures");
  const marker = `/store-overlays/${store}/ue4ss_signatures/`;
  const inheritedLower = new Set([...inheritedRels].map((rel) => rel.toLowerCase()));

  // Read-only entry scan (signature names + bytes), not an extraction: AdmZip stays, but the
  // archive read itself no longer blocks the main process.
  for (const entry of new AdmZip(await fs.promises.readFile(zipPath)).getEntries()) {
    if (entry.isDirectory) continue;
    const rel = entry.entryName.split(/[\\/]/).join("/");
    const idx = rel.toLowerCase().indexOf(marker);
    if (idx === -1) continue;
    const name = rel.slice(idx + marker.length);
    if (!STORE_SIGNATURE_NAME.test(name)) {
      throw new Error(`Invalid store-specific UE4SS signature path: ${rel}`);
    }
    const target = path.join(targetDir, name);
    const existingHash = await hashFileAsync(target);
    if (existingHash === null) continue; // nothing on disk to collide with
    const targetRel = toForwardSlashes(path.relative(installPath, target));
    if (inheritedLower.has(targetRel.toLowerCase())) continue; // ours, per the prior footprint
    const zipHash = createHash("sha256").update(entry.getData()).digest("hex");
    if (existingHash !== zipHash) throw signatureCollisionError(targetRel);
  }
}

/**
 * Promote the active store's packaged UE4SS signature overrides out of the mod's owned folder and
 * beside UE4SS.dll. Other stores' files stay inert under `store-overlays/<store>`; UE4SS does not
 * scan there. Signature filenames are deliberately narrow because these Lua files run before the
 * mod itself and the destination is shared runtime state.
 */
async function activateStoreSignatureOverrides(
  installPath: string,
  cfg: UnrealEngineConfig,
  store: OverlayStoreId | null,
  files: FootprintFile[],
  inheritedRels: ReadonlySet<string>,
): Promise<FootprintFile[]> {
  if (!store) return files;
  const modsDir = ue4ssModsDir(installPath, cfg);
  if (!modsDir) return files;

  const sourceDir = path.join(modsDir, cfg.modFolder, "store-overlays", store, "UE4SS_Signatures");
  const sourcePrefix = `${toForwardSlashes(path.relative(installPath, sourceDir))}/`;
  const candidates = files.filter((file) => file.rel.toLowerCase().startsWith(sourcePrefix.toLowerCase()));
  if (candidates.length === 0) return files;

  const inheritedLower = new Set([...inheritedRels].map((rel) => rel.toLowerCase()));
  const replaced = new Set(candidates.map((file) => file.rel.toLowerCase()));
  const activated: FootprintFile[] = [];
  const targetDir = path.join(path.dirname(modsDir), "UE4SS_Signatures");

  for (const file of candidates) {
    const name = file.rel.slice(sourcePrefix.length);
    if (!STORE_SIGNATURE_NAME.test(name)) {
      throw new Error(`Invalid store-specific UE4SS signature path: ${file.rel}`);
    }

    const source = path.join(installPath, ...file.rel.split("/"));
    const target = path.join(targetDir, name);
    const targetRel = toForwardSlashes(path.relative(installPath, target));
    const existingHash = await hashFileAsync(target);
    const inherited = inheritedLower.has(targetRel.toLowerCase());
    if (existingHash !== null && !inherited && existingHash !== file.sha256) {
      // Belt-and-braces: assertNoStoreSignatureCollisions raised this pre-extract; reaching it here
      // means the target changed mid-install.
      throw signatureCollisionError(targetRel);
    }

    fs.mkdirSync(targetDir, { recursive: true });
    if (existingHash !== file.sha256) fs.copyFileSync(source, target);
    fs.unlinkSync(source);
    const sha256 = await hashFileAsync(target);
    if (sha256 === null) throw new Error(`Failed to activate UE4SS signature: ${targetRel}`);
    activated.push({ rel: targetRel, sha256, preexisted: existingHash !== null && !inherited });
  }

  pruneEmptyDirs(installPath, sourceDir);
  return files.filter((file) => !replaced.has(file.rel.toLowerCase())).concat(activated);
}

// ── mods.txt registration ────────────────────────────────────────────────────

/**
 * Enable `<modFolder>` in UE4SS's mod registry so the loader actually loads it. UE4SS 2.x uses
 * `mods.txt` (`<ModName> : 1`); UE4SS 3.x uses `mods.json` (`[{mod_name, mod_enabled}]`) — an install
 * has one or the other, so we write whichever exists. We register in the SINGLE `Mods` dir the
 * installed UE4SS loads from (the same dir `placeModForLayout` put the mod in); writing the other
 * layout's registry would enable the mod in a dir it doesn't live in. (Writing only mods.txt silently
 * no-ops on a 3.x UE4SS, leaving the mod present-but-unloaded → its HTTP bridge never starts → the
 * desktop gets ERR_CONNECTION_REFUSED — hence both.)
 */
function registerInModsTxt(installPath: string, cfg: UnrealEngineConfig): void {
  const base = ue4ssModsDir(installPath, cfg);
  if (!base) return; // no runtime present (installMod's precondition already guards this)
  const entry = `${cfg.modFolder} : 1`;
  const modsTxt = path.join(base, "mods.txt");
  try {
    if (fs.existsSync(modsTxt)) {
      const existing = fs.readFileSync(modsTxt, "utf8");
      if (!existing.includes(cfg.modFolder)) {
        const keybindsMarker = "; Built-in keybinds";
        if (existing.includes(keybindsMarker)) {
          fs.writeFileSync(modsTxt, existing.replace(keybindsMarker, `${entry}\n\n${keybindsMarker}`));
        } else {
          fs.appendFileSync(modsTxt, `\n${entry}\n`);
        }
      }
    }
  } catch {
    /* non-fatal */
  }
  setModsJsonEnabled(path.join(base, "mods.json"), cfg.modFolder, true);
}

/**
 * Disable + drop `<modFolder>` from any surviving UE4SS registry (mods.txt line + mods.json entry).
 * Unlike registration this scans BOTH layouts on purpose: it's our own line, removing it from a dir it
 * isn't in is a harmless no-op, and a UE4SS layout that flipped between install and uninstall (the very
 * drift this engine guards against) could leave our line in the other location. Defensive, not blind.
 */
function unregisterFromModsTxt(installPath: string, cfg: UnrealEngineConfig): void {
  const w = binDir(installPath, cfg);
  for (const base of [path.join(w, "Mods"), path.join(w, "ue4ss", "Mods")]) {
    const modsTxt = path.join(base, "mods.txt");
    try {
      if (fs.existsSync(modsTxt)) {
        const content = fs.readFileSync(modsTxt, "utf8");
        if (content.includes(cfg.modFolder)) {
          fs.writeFileSync(modsTxt, content.replace(new RegExp(`${cfg.modFolder}\\s*:\\s*\\d+\\s*\\n?`, "g"), ""));
        }
      }
    } catch {
      /* non-fatal */
    }
    setModsJsonEnabled(path.join(base, "mods.json"), cfg.modFolder, false);
  }
}

/**
 * Set `<modFolder>`'s enabled state in a UE4SS 3.x `mods.json` (no-op if the file is absent — that
 * install uses mods.txt). Enabling appends the entry if missing so its load order falls after the BP
 * mod-loader deps already listed above it; disabling drops the entry entirely (it's ours). Preserves
 * the file's 4-space formatting so UE4SS doesn't rewrite a noisy diff on next launch.
 */
function setModsJsonEnabled(modsJson: string, modFolder: string, enabled: boolean): void {
  try {
    if (!fs.existsSync(modsJson)) return;
    const parsed = JSON.parse(fs.readFileSync(modsJson, "utf8"));
    if (!Array.isArray(parsed)) return;
    const list = parsed as { mod_name: string; mod_enabled: boolean }[];
    const idx = list.findIndex((e) => e?.mod_name === modFolder);
    if (enabled) {
      if (idx >= 0) {
        if (list[idx].mod_enabled === true) return; // already enabled — leave the file untouched
        list[idx].mod_enabled = true;
      } else {
        list.push({ mod_name: modFolder, mod_enabled: true });
      }
    } else {
      if (idx < 0) return;
      list.splice(idx, 1);
    }
    fs.writeFileSync(modsJson, JSON.stringify(list, null, 4));
  } catch {
    /* non-fatal — a malformed/locked mods.json must not abort install/uninstall */
  }
}

/**
 * Disable manifest-declared stock developer mods in a UE4SS runtime we just installed and own.
 * These mods otherwise register console/Blueprint/keybind hooks globally even when the game mod is idle.
 * Missing entries are left alone so this remains compatible across UE4SS release layouts.
 */
function disableBundledUe4ssMods(installPath: string, cfg: UnrealEngineConfig): void {
  const disabled = new Set(cfg.ue4ss.disabledMods ?? []);
  if (disabled.size === 0) return;
  const base = ue4ssModsDir(installPath, cfg);
  if (!base) return;

  const modsTxt = path.join(base, "mods.txt");
  try {
    if (fs.existsSync(modsTxt)) {
      const existing = fs.readFileSync(modsTxt, "utf8");
      const lines = existing.split(/\r?\n/);
      let changed = false;
      for (let i = 0; i < lines.length; i++) {
        const match = lines[i].match(/^(\s*)([A-Za-z0-9_-]+)(\s*:\s*)\d+(\s*)$/);
        if (!match || !disabled.has(match[2])) continue;
        const replacement = `${match[1]}${match[2]}${match[3]}0${match[4]}`;
        if (replacement !== lines[i]) {
          lines[i] = replacement;
          changed = true;
        }
      }
      if (changed) fs.writeFileSync(modsTxt, lines.join("\n"));
    }
  } catch {
    /* non-fatal — a locked legacy registry must not abort runtime setup */
  }

  const modsJson = path.join(base, "mods.json");
  try {
    if (!fs.existsSync(modsJson)) return;
    const parsed = JSON.parse(fs.readFileSync(modsJson, "utf8"));
    if (!Array.isArray(parsed)) return;
    const list = parsed as { mod_name: string; mod_enabled: boolean }[];
    let changed = false;
    for (const entry of list) {
      if (entry && disabled.has(entry.mod_name) && entry.mod_enabled !== false) {
        entry.mod_enabled = false;
        changed = true;
      }
    }
    if (changed) fs.writeFileSync(modsJson, JSON.stringify(list, null, 4));
  } catch {
    /* non-fatal — a malformed/locked modern registry must not abort runtime setup */
  }
}

// ── detection ──────────────────────────────────────────────────────────────

async function detectInstalls(game: Game, cfg: UnrealEngineConfig): Promise<EngineInstallation[]> {
  const candidates: Array<{ dir: string; source: "steam" | "epic" | "xbox" }> = [];
  // The three store probes are independent scans — run them concurrently; assembly below keeps
  // the deterministic Steam → Epic → Xbox order (a dual install resolves to the Steam copy:
  // launchable via steam://, no launcher-URI or MSIXVC quirks).
  const [byAppId, steamCommonDirs, epicDir, xboxContentDirs] = await Promise.all([
    game.steamAppId ? findSteamGameInstallPath(game.steamAppId) : Promise.resolve(null),
    listSteamCommonGameDirs(),
    findEpicGameInstallPath(game.name),
    listXboxGameContentDirs(),
  ]);
  // Fast path: resolve by Steam App ID when configured; fallback scans every steamapps/common dir
  // (covers games with no App ID, or whose Steam folder name differs from the UE project folder).
  if (byAppId) candidates.push({ dir: byAppId, source: "steam" });
  candidates.push(...steamCommonDirs.map((dir) => ({ dir, source: "steam" as const })));
  // Epic launcher installs: matched by display name against the launcher's .item manifests. Epic
  // ships Steam's Win64 packaging, so the BASE config applies (a stores.epic block is the
  // exception, not the rule) and the configured-exe filter below is the per-machine layout gate —
  // an Epic build that deviates from the Steam shape is simply never offered.
  if (epicDir) candidates.push({ dir: epicDir, source: "epic" });
  // Xbox app (Game Pass) installs: every <gamingRoot>\<Game>\Content dir is a candidate; the
  // configured-exe filter below is the correctness gate (Content IS the install root).
  candidates.push(...xboxContentDirs.map((dir) => ({ dir, source: "xbox" as const })));

  // Non-Steam candidates are filtered against their declared SKU layout (e.g. WinGDK binaries /
  // exe name) when the game carries a stores.<store> block; without one, the Steam-shaped filter
  // applies — which naturally rejects builds whose layout differs.
  const seen = new Set<string>();
  const unique = candidates.filter(({ dir }) => {
    const key = dir.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  // One exe probe per library dir (every steamapps/common folder + every Xbox Content dir), so these
  // run concurrently and async; Promise.all keeps the candidate order for the result.
  const probed = await Promise.all(
    unique.map(async ({ dir, source }): Promise<EngineInstallation | null> => {
      const activeCfg = source === "steam" ? cfg : mergeStoreOverlay(cfg, game, source);
      if (!(await pathExists(exePath(dir, activeCfg)))) return null;
      const [ue4ss, mod] = await Promise.all([hasUe4ssAsync(dir, activeCfg), hasMod(dir, activeCfg)]);
      return {
        gameId: game.id,
        path: dir,
        label: source === "xbox" ? "Xbox" : source === "epic" ? "Epic Games" : "Steam",
        source,
        details: [ue4ss ? "UE4SS installed" : "UE4SS missing", mod ? "mod installed" : "no mod"],
      };
    }),
  );
  return probed.filter((inst): inst is EngineInstallation => inst !== null);
}

// ── handler ──────────────────────────────────────────────────────────────────

const descriptor: EngineDescriptor = {
  engine: "unreal",
  // UE4SS exposes a localhost HTTP bridge; the actual port is per-game (engine_config.port).
  transport: { kind: "localhost-http", pathPrefix: "/api" },
  sharedRuntime: UE4SS_RUNTIME,
};

export const unrealHandler: EngineHandler = {
  descriptor,

  async detect(game: Game): Promise<EngineInstallation[]> {
    return detectInstalls(game, cfgOf(game));
  },

  async inspect(installPath: string, game: Game): Promise<InstallState> {
    const cfg = await cfgFor(game, installPath);
    const owner = getRuntimeOwner(installPath, UE4SS_RUNTIME);
    const [installed, runtimePresent, installedVersion] = await Promise.all([
      hasMod(installPath, cfg),
      hasUe4ssAsync(installPath, cfg),
      installedModVersion(installPath, cfg),
    ]);
    return {
      installed,
      runtimePresent,
      runtimeManagedByUs: owner?.managedByUs ?? false,
      runtimeReleaseId: owner?.releaseId ?? null,
      installedVersion,
    };
  },

  async ensureRuntime(installPath: string, game: Game): Promise<RuntimeResult> {
    const cfg = await cfgFor(game, installPath);
    // Never write UE4SS into an anti-cheat game's Game Pass copy (see anti-cheat-guard.ts).
    await assertNoStoreAntiCheatConflict(installPath, game);
    const targetDir = binDir(installPath, cfg);

    const wasPresent = hasUe4ss(installPath, cfg);
    const existingOwner = getRuntimeOwner(installPath, UE4SS_RUNTIME);
    const weOwnIt = existingOwner?.managedByUs === true;

    // Respect a UE4SS we don't own. If one is already on disk and we didn't install it (the customer's,
    // or one we have no ownership record for), NEVER re-dump the latest over it — that could change its
    // layout, up/downgrade it, or clobber their UE4SS-settings.ini and third-party mods. Record that
    // it's present-and-not-ours and use it as-is; installMod reads its layout to place the mod.
    if (wasPresent && !weOwnIt) {
      if (!existingOwner) {
        setRuntimeOwner(installPath, UE4SS_RUNTIME, {
          managedByUs: false,
          fingerprint: (await ue4ssFingerprint(installPath, cfg)) ?? "",
        });
      }
      return { success: true, runtime: UE4SS_RUNTIME, managedByUs: false };
    }

    // Absent, or a runtime we already own (re-install / repair / update): install the configured UE4SS.
    // The finally covers the ACQUIRE too, not just extract — a total download failure (all retries
    // burned) must not orphan the temp zip.
    const tmpFile = path.join(getEngineHost().tempDir(), `ue4ss-${game.id}-${Date.now()}.zip`);
    let installedRelease: Ue4ssLatest;
    try {
      installedRelease = await acquireUe4ssZip(cfg, game.id, tmpFile);
      await extract(tmpFile, { dir: targetDir });
    } finally {
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        /* ignore cleanup failure */
      }
    }

    // We only reach here when UE4SS was absent or already ours, so this install is unambiguously
    // ours. Recorded BEFORE the settings patch: if a required key fails to apply below, the
    // extracted runtime must already be on the ledger as ours — otherwise the next ensureRuntime
    // would find an ownerless UE4SS and adopt it as the customer's, silently keeping the broken one.
    const fingerprint = (await ue4ssFingerprint(installPath, cfg)) ?? "";
    setRuntimeOwner(installPath, UE4SS_RUNTIME, {
      managedByUs: true,
      fingerprint,
      releaseId: installedRelease.publishedAt,
      sourceUrl: installedRelease.downloadUrl,
      installedAt: new Date().toISOString(),
    });

    // Force OUR required UE4SS settings (console-off, the ObjectDumper crash fix) into the settings
    // file this UE4SS just shipped. Only here — on a runtime WE own — never on a customer's UE4SS.
    // The active store overlay's keys are HARD requirements of that SKU's executable (Hogwarts
    // WinGDK needs the 4.27 engine override or UE4SS crashes the game) — verified, not best-effort.
    const runtimeStore = await activeStoreFor(installPath);
    const storeRequired = runtimeStore ? Object.keys(storeOverlay(game, runtimeStore)?.ue4ssSettingsPatch ?? {}) : [];
    applySettingsPatch(installPath, cfg, new Set(storeRequired));
    disableBundledUe4ssMods(installPath, cfg);

    return { success: true, runtime: UE4SS_RUNTIME, managedByUs: true };
  },

  async installMod(installPath: string, game: Game): Promise<InstallResult> {
    const cfg = await cfgFor(game, installPath);
    const activeStore = await activeStoreFor(installPath);
    if (!game.modFileUrl) throw new Error(`No mod file URL configured for ${game.id}`);
    // Never write the mod into an anti-cheat game's Game Pass copy (see anti-cheat-guard.ts).
    await assertNoStoreAntiCheatConflict(installPath, game);
    // The mod is inert without UE4SS, and we place it where the installed UE4SS loads from — so the
    // runtime is a hard precondition. The wizard installs it first (runtime step gates the mod step);
    // this guards non-UI callers so a missing runtime fails loudly instead of misplacing the mod.
    if (!hasUe4ss(installPath, cfg)) {
      throw new Error("UE4SS is not installed — install the mod loader (dependencies) first.");
    }

    // Exchange the identity URL for a fetchable (signed) one BEFORE journalling install intent —
    // an unauthorized user fails here with the prior footprint untouched.
    const zipUrl = await resolveModDownloadUrl(game);

    // Journal intent BEFORE touching disk — with the prior footprint's files, so a crash mid-install
    // keeps the previous install deletable (reconcile restores it; overwritten files → Repair).
    const prior = getFootprint(installPath, game.id);
    const inherited = await computeInheritableRels(installPath, prior);
    beginInstall(installPath, game.id, UE4SS_RUNTIME, prior?.files);
    try {
      const { rels, preexistedRels } = await installModArchiveHashed(installPath, zipUrl, (zipPath) =>
        assertNoStoreSignatureCollisions(zipPath, installPath, cfg, activeStore, inherited),
      );
      const extracted = await buildFootprintFilesAsync(installPath, rels, { preexistedRels, inheritedRels: inherited });
      // First move the zip's Steam-SKU binaries path onto this SKU's (no-op off a store overlay), so
      // the layout pass below reasons about files that are already under the right binaries dir.
      const forStore = relocateForStoreBinaries(installPath, cfgOf(game), cfg, extracted);
      // Place the mod where the INSTALLED UE4SS loads from (modern `ue4ss/Mods` vs flat `Mods`); the zip
      // is authored for the modern layout, so this relocates it for a flat runtime. The zip carries only
      // the mod's own `Mods/<modFolder>` tree — UE4SS settings are forced by ensureRuntime on a runtime
      // we own (never bundled), so there is no shared settings file to reconcile or protect here.
      const placed = placeModForLayout(installPath, cfg, forStore);
      const files = await activateStoreSignatureOverrides(installPath, cfg, activeStore, placed, inherited);

      // Inject the catalog port next to main.lua, folded into the SAME footprint (hash-gated on uninstall).
      const portFile = await writePortConfig(installPath, cfg);
      if (portFile) files.push(portFile);
      // Reap prior-owned files the new zip no longer ships — compared at their FINAL rels (post
      // relocation), so this also cleans up after a UE4SS layout flip between versions. Failed
      // deletions carry into the new footprint for retry on the next pass.
      const { result: reap, carryover } = await reapSupersededFilesAsync(installPath, prior, files);
      completeInstall(installPath, game.id, files.concat(carryover), UE4SS_RUNTIME);

      // installs.json: where the mod is + which URL we pulled (Steam detection is non-deterministic;
      // the previously-installed URL can't be recovered from disk).
      setInstall(game.id, { path: installPath, sourceHash: hashSourceUrl(game.modFileUrl) });

      registerInModsTxt(installPath, cfg);
      return { success: true, filesWritten: files.length, reaped: reap.removed.length, reapFailed: reap.failed.length };
    } catch (err) {
      // Failed (not crashed) install: restore the prior footprint or clear a fresh install's journal
      // immediately, instead of leaving "installing" for next-boot reconcile.
      if (prior) completeInstall(installPath, game.id, prior.files, prior.runtime);
      else clearFootprint(installPath, game.id);
      throw err;
    }
  },

  async uninstall(installPath: string, game: Game): Promise<RemoveResult> {
    const cfg = await cfgFor(game, installPath);
    const removed: string[] = [];
    const failed: string[] = [];

    // 1. Remove EXACTLY our hashed footprint (hash-gated; leaves user-edited/replaced files).
    const footprint = getFootprint(installPath, game.id);
    if (footprint) {
      const res = await removeOwnedFilesAsync(installPath, footprint);
      removed.push(...res.removed);
      failed.push(...res.failed);
    }

    // 2. Strip our line from mods.txt (never blanket-delete the file — other mods live there).
    unregisterFromModsTxt(installPath, cfg);

    // 3. Decref the shared runtime. Remove UE4SS ONLY if WE own it, the on-disk fingerprint still
    //    matches what we recorded (a game update can replace it), and no OTHER game's footprint on
    //    this path still uses it. NEVER blanket `rm -rf ue4ss/` — that wipes a user's UE4SS and
    //    their third-party mods.
    const owner = getRuntimeOwner(installPath, UE4SS_RUNTIME);
    const stillReferenced = gameIdsOnPath(installPath).some((id) => id !== game.id);
    const fingerprintMatches = owner ? (await ue4ssFingerprint(installPath, cfg)) === owner.fingerprint : false;
    if (owner?.managedByUs && fingerprintMatches && !stillReferenced) {
      const w = binDir(installPath, cfg);
      // Remove only the files a UE4SS install lays down — never the whole Mods tree.
      for (const rel of ["ue4ss/UE4SS.dll", "UE4SS.dll", "ue4ss/dwmapi.dll", "dwmapi.dll"]) {
        const abs = path.join(w, ...rel.split("/"));
        try {
          if (fs.existsSync(abs)) {
            fs.unlinkSync(abs);
            removed.push(rel);
          }
        } catch {
          failed.push(rel);
        }
      }
      clearRuntimeOwner(installPath, UE4SS_RUNTIME);
    }

    // 4. Remove extra IPC dirs (e.g. %LOCALAPPDATA%/HypeMyStreamPalworld) — gated on ownership:
    //    only when we just freed the runtime (i.e. nothing else on this path needs them).
    if (owner?.managedByUs && fingerprintMatches && !stillReferenced) {
      for (const dir of cfg.ipcDirs) {
        const resolved = resolveEnvPath(dir);
        if (!resolved) continue;
        try {
          if (fs.existsSync(resolved)) {
            fs.rmSync(resolved, { recursive: true, force: true });
            removed.push(`${path.basename(resolved)}/`);
          }
        } catch {
          failed.push(`${path.basename(resolved)}/`);
        }
      }
    }

    clearFootprint(installPath, game.id);
    clearInstall(game.id);
    return { removed, failed };
  },

  /**
   * "Clean & repair" support: blunt-remove the ENTIRE UE4SS layer — the modern `ue4ss/` dir, the
   * flat `Mods/` dir, the loader's root-level files (proxy DLLs, UE4SS.dll, settings, log) and our
   * ipcDirs — plus this game's ledger records. This deliberately force-passes the ownership/
   * fingerprint gates `uninstall` honours: the user explicitly consented (the modal names the loss
   * of their own mods), and a wedged loader — wrong UE4SS build, corrupted layout, stale
   * third-party state — is exactly what the conservative path can't recover from. Afterwards the
   * path is indistinguishable from a machine that never had UE4SS, so the standard
   * ensureRuntime → installMod pipeline rebuilds everything from the manifest-pinned source.
   */
  async deepClean(installPath: string, game: Game): Promise<RemoveResult> {
    const cfg = await cfgFor(game, installPath);
    const w = binDir(installPath, cfg);
    const removed: string[] = [];
    const failed: string[] = [];

    // Refuse when another game's footprint lives on this install path — blasting the shared layer
    // would delete that game's mod and leave its ledger records dangling. No two Unreal titles
    // share an installPath today, so this is purely defensive (uninstall's stillReferenced gate).
    // Thrown, not reported via failed[]: that list is file names that failed to DELETE, and the
    // IPC's PARTIAL_REMOVE copy ("close the game and try again") can't fix this condition.
    const otherGames = gameIdsOnPath(installPath).filter((id) => id !== game.id);
    if (otherGames.length > 0) {
      throw new Error(
        `This game folder is shared with another game's mod (${otherGames.join(", ")}) — clean & repair can't run here.`,
      );
    }

    const dirs = [path.join(w, "ue4ss"), path.join(w, "Mods")];
    for (const dir of cfg.ipcDirs) {
      const resolved = resolveEnvPath(dir);
      // Drive-letter check, not path.isAbsolute (which is true for drive-relative "/foo" on
      // win32): an unset env var resolves "%X%/dir" to "/dir", and we must never rm that.
      if (resolved && /^[a-zA-Z]:[\\/]/.test(resolved)) dirs.push(resolved);
    }
    for (const dir of dirs) {
      try {
        if (fs.existsSync(dir)) {
          fs.rmSync(dir, { recursive: true, force: true });
          removed.push(`${path.basename(dir)}/`);
        }
      } catch {
        failed.push(`${path.basename(dir)}/`);
      }
    }
    // Flat-layout loader files live directly in Win64 (xinput1_3.dll is the pre-dwmapi proxy).
    // Only once the directory trees came off cleanly: on a partial dir failure, leaving the root
    // proxy DLLs in place keeps hasUe4ss() true, so other entry points still see a present (not
    // half-vanished) runtime until a retry finishes the wipe.
    if (failed.length === 0) {
      for (const rel of ["dwmapi.dll", "xinput1_3.dll", "UE4SS.dll", "UE4SS-settings.ini", "UE4SS.log"]) {
        const abs = path.join(w, rel);
        try {
          if (fs.existsSync(abs)) {
            fs.unlinkSync(abs);
            removed.push(rel);
          }
        } catch {
          failed.push(rel);
        }
      }
    }

    // Ledger: forget the runtime ownership and this game's install/footprint — but never on a
    // partial wipe, where disk still holds runtime debris the records should keep describing.
    if (failed.length === 0) {
      clearRuntimeOwner(installPath, UE4SS_RUNTIME);
      clearFootprint(installPath, game.id);
      clearInstall(game.id);
    }
    return { removed, failed };
  },

  async launch(installPath: string, game: Game): Promise<SimpleResult> {
    const cfg = cfgOf(game);
    // The Xbox check comes BEFORE the anti-cheat branch: the direct-exe bypass is Steam-shaped
    // (SteamAppId env against a Steamworks build) and unvalidated on GDK builds, so an Xbox copy
    // of an anti-cheat game must refuse rather than fire a bypass that may not bypass anything.
    // A declared stores.xbox block (validated SKU, no anti-cheat) selects its launch strategy.
    if (await isXboxInstallPath(installPath)) {
      const xbox = xboxStoreOverlay(game);
      if (!xbox) {
        if (cfg.antiCheat) throw new XboxAntiCheatUnsupportedError(game.name);
        // Neither a Steam URI nor a bare exe start works reliably for an Xbox app (Game Pass)
        // install — the Xbox app has to launch it (MSIXVC licensing).
        throw new XboxLaunchUnsupportedError(game.name);
      }
      if (xbox.launch === "gdk-registered-exe") {
        const executable = resolveXboxRegisteredExecutable(installPath);
        if (!executable) throw new XboxLaunchUnsupportedError(game.name);
        execFile(executable, [], { cwd: path.dirname(executable) });
        return { success: true };
      }
      // "launcher-only": a declared no-anti-cheat SKU the user starts from the Xbox app.
      throw new XboxLaunchUnsupportedError(game.name);
    }
    // An install under an Epic launcher dir must start through Epic (ownership auth — many Epic
    // games refuse a bare exe launch, and a steam:// URI targets a store that doesn't own it).
    // Undeclared Epic installs inherit the base config, so the same anti-cheat rule as Xbox
    // applies: the Steam-shaped bypass is unvalidated on Epic builds, refuse rather than fire it.
    const epicApp = await findEpicAppByInstallPath(installPath);
    if (epicApp) {
      const epic = epicStoreOverlay(game);
      if (!epic && cfg.antiCheat) throw new EpicAntiCheatUnsupportedError(game.name);
      // "launcher-only": a declared no-anti-cheat SKU the user starts from the Epic launcher.
      if (epic?.launch === "launcher-only") throw new EpicLaunchUnsupportedError(game.name);
      // Default (undeclared or "epic-launcher-uri"): start through the launcher URI.
      await getEngineHost().openExternal(epicLaunchUrl(epicApp));
      return { success: true };
    }
    const exe = exePath(installPath, cfg);
    if (cfg.antiCheat?.type === "direct-exe") {
      // Launch the shipping exe directly with SteamAppId set, bypassing the EAC-guarded Steam launch.
      if (!fs.existsSync(exe)) throw new Error(`${cfg.exeName} not found at ${exe}`);
      exec(`"${exe}"`, { env: { ...process.env, SteamAppId: cfg.antiCheat.steamAppId } });
    } else if (game.steamAppId) {
      await getEngineHost().openExternal(`steam://run/${game.steamAppId}`);
    } else if (cfg.launcherExe) {
      const launcher = path.join(installPath, cfg.launcherExe);
      if (!fs.existsSync(launcher)) throw new Error(`${cfg.launcherExe} not found at ${launcher}`);
      execFile(launcher, [], { cwd: installPath });
    } else {
      if (!fs.existsSync(exe)) throw new Error(`${cfg.exeName} not found and no Steam App ID to launch via Steam`);
      exec(`"${exe}"`);
    }
    return { success: true };
  },

  async openFolder(installPath: string): Promise<void> {
    const result = await getEngineHost().openPath(installPath);
    if (result) throw new Error(result);
  },

  async fetchRuntimeLatest(game: Game): Promise<{ releaseId: string; displayVersion: string } | null> {
    const cfg = cfgOf(game);
    const latest = await fetchLatestUe4ss(cfg.ue4ss);
    return { releaseId: latest.publishedAt, displayVersion: latest.publishedAt };
  },
};
