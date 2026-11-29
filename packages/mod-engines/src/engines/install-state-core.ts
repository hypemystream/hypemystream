import { createHash, randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { Worker } from "node:worker_threads";

/**
 * Electron-free core of the install-state ledger. Every function that touches a ledger file takes the
 * app-data directory as its first argument, so this module has NO dependency on `electron`
 * (`app.getPath("userData")` in the desktop). `install-state.ts` wraps these and binds the desktop's userData dir;
 * the `mod-doctor` dev rig (a plain Bun script) imports this same core directly with its own
 * staging/prod app-data dir, so both run byte-identical ledger semantics — no reimplementation.
 *
 * The entire persisted install state for the product lives in app-data — the ONLY bookkeeping we keep.
 * Everything else (mod version, "update available", runtime version, refcounts) is recomputed from
 * the filesystem + the catalog. Nothing is written onto the customer's game disk.
 *
 * Three files (see apps/desktop/src/main/engines/MOD-NORMALIZATION.md §4):
 *   installs.json    { [gameId]:   { path, sourceHash } }                          — where + which mod URL
 *   footprints.json  { [path::gameId]: { status, files:[{rel,sha256,preexisted}], runtime? } }
 *   runtimes.json    { [installPath]: { [runtimeId]: { managedByUs, fingerprint, releaseId?, ... } } }
 *
 * The footprint records what we ACTUALLY wrote (with content hashes), so every deletion is
 * hash-gated: we remove a file only if it still exists, we didn't find it pre-existing, and its
 * on-disk hash still equals what we wrote. That is the one primitive that keeps us from ever
 * deleting a customer's third-party file that happens to share a path.
 */

// ── persisted shapes ─────────────────────────────────────────────────────────

export type InstallRecord = { path: string; sourceHash: string };
export type MutableContentPolicy = "bo3-event-envelope-v2" | "bo3-launch-settings-v1";
export type FootprintFile = {
  rel: string;
  sha256: string;
  preexisted: boolean;
  /** A narrow grammar for an app-owned runtime file that the integration intentionally rewrites. */
  mutablePolicy?: MutableContentPolicy;
};
export type FootprintStatus = "installing" | "installed";
export type Footprint = { status: FootprintStatus; files: FootprintFile[]; runtime?: string };
/**
 * App-data-only runtime ownership + release provenance. Optional provenance fields keep every
 * pre-release-ledger runtimes.json entry readable; handlers decide when an absent releaseId needs
 * an explicit baseline update.
 */
export type RuntimeOwner = {
  managedByUs: boolean;
  fingerprint: string;
  releaseId?: string;
  sourceUrl?: string;
  installedAt?: string;
};

export type InstallsFile = Record<string, InstallRecord>;
export type FootprintsFile = Record<string, Footprint>;
export type RuntimesFile = Record<string, Record<string, RuntimeOwner>>;

// ── file IO ──────────────────────────────────────────────────────────────────

function filePath(appDataDir: string, name: string): string {
  return path.join(appDataDir, name);
}

/**
 * Per-file parsed-JSON cache keyed by absolute file path. The ledgers are re-read+parsed by every
 * getter (footprints.json is parsed 3x per uninstall), so we memoize the parsed object and serve it
 * until a write to the same file busts it. `writeJson` always refreshes the entry with exactly what
 * it persisted, so the cache can never serve stale data after an in-process write.
 */
const jsonCache = new Map<string, unknown>();

/**
 * Drop cached ledger parses so the next read goes to disk. The cache only sees THIS process's writes;
 * a long-running observer of another process's ledger (the Test Bench watching the desktop's
 * channel dir) calls this before reading. With `appDataDir`, only that dir's ledgers are dropped.
 */
export function invalidateLedgerCache(appDataDir?: string): void {
  if (appDataDir === undefined) {
    jsonCache.clear();
    return;
  }
  const prefix = path.resolve(appDataDir) + path.sep;
  for (const fp of [...jsonCache.keys()]) {
    if (path.resolve(fp).startsWith(prefix)) jsonCache.delete(fp);
  }
}

function readJson<T>(appDataDir: string, name: string, fallback: T): T {
  const fp = filePath(appDataDir, name);
  if (jsonCache.has(fp)) return jsonCache.get(fp) as T;
  try {
    const parsed = JSON.parse(fs.readFileSync(fp, "utf8")) as T;
    jsonCache.set(fp, parsed);
    return parsed;
  } catch (err) {
    // A missing ledger is the normal fresh-profile state; cache the fallback like a parse so every
    // getter on every game-page open doesn't re-stat a file that isn't there. `writeJson` replaces
    // this entry when the ledger is first created. Unreadable/corrupt ledgers are logged, not cached.
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      jsonCache.set(fp, fallback);
      return fallback;
    }
    console.error(`[install-state] failed to parse ${name}:`, err);
    return fallback;
  }
}

function writeJson(appDataDir: string, name: string, data: unknown): void {
  const fp = filePath(appDataDir, name);
  const dir = path.dirname(fp);
  // A unique, same-directory temp keeps rename atomic without ever trusting/deleting a temp left by
  // another process (or by a prior crash). Stale temps are inert: readers only open the canonical
  // ledger name, and a future write always gets a fresh UUID instead of reusing an ambiguous file.
  const temp = path.join(dir, `.${path.basename(fp)}.hms-ledger-${process.pid}-${randomUUID()}.tmp`);
  const serialized = JSON.stringify(data, null, 2);
  let fd: number | null = null;
  let renamed = false;

  try {
    // Preserve the original first-run behavior: Electron and Mod Doctor may write before their
    // channel-specific app-data directory exists. The temp still lives beside the canonical ledger.
    fs.mkdirSync(dir, { recursive: true });
    // `wx` prevents even a UUID collision from overwriting an unknown file. The file is flushed
    // before the atomic rename, so a power loss cannot expose a partially-written canonical JSON
    // ledger. Keep the prior ledger's mode when replacing it; new ledgers retain writeFileSync's
    // prior default (0666, filtered by the process umask).
    let mode = 0o666;
    try {
      mode = fs.statSync(fp).mode & 0o777;
    } catch {
      // First write: there is no prior mode to preserve.
    }
    fd = fs.openSync(temp, "wx", mode);
    fs.writeFileSync(fd, serialized, { encoding: "utf8" });
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;

    fs.renameSync(temp, fp);
    renamed = true;

    // POSIX needs the directory entry flushed as well as the file contents for crash durability.
    // Windows does not support opening directories this way, so its replace is already complete
    // when renameSync returns and we deliberately skip this best-effort metadata flush there.
    if (process.platform !== "win32") {
      let dirFd: number | null = null;
      try {
        dirFd = fs.openSync(dir, "r");
        fs.fsyncSync(dirFd);
      } catch (err) {
        // Some filesystems reject directory fsync. The canonical file is already atomically valid;
        // reporting this is more useful than throwing after a commit that cannot be rolled back.
        console.warn(`[install-state] could not fsync ledger directory ${dir}:`, err);
      } finally {
        if (dirFd !== null) {
          try {
            fs.closeSync(dirFd);
          } catch {
            // The rename already committed; a directory-handle close error cannot be rolled back.
          }
        }
      }
    }

    jsonCache.set(fp, data); // refresh the parsed cache with exactly what we just persisted
  } catch (err) {
    // Callers mutate the cached parsed object before asking us to persist it. If commit fails, drop
    // that object so the next read reloads the still-valid old ledger instead of serving phantom
    // in-memory state that never reached disk.
    jsonCache.delete(fp);
    throw err;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // The original write/fsync failure is the actionable error.
      }
    }
    // Delete only the exact temp this invocation created. Never glob or scavenge similarly named
    // stale files: they may belong to another live process or be foreign customer data.
    if (!renamed) {
      try {
        fs.unlinkSync(temp);
      } catch {
        // A hard crash or a failed cleanup may leave this unique temp behind; it remains inert.
      }
    }
  }
}

export const footprintKey = (installPath: string, gameId: string): string => `${installPath}::${gameId}`;

// ── hashing ──────────────────────────────────────────────────────────────────

/**
 * Content-hash cache: one entry per path, refreshed whenever the file's mtime/size changes.
 * `verifyFootprint` re-hashes every owned file on each dev-panel poll (~5s), so an unchanged file
 * would otherwise be read+hashed repeatedly. We stat first (cheap) and reuse the cached digest only
 * when mtime+size match. Keying by path (not path:mtime:size) keeps the map bounded to the number of
 * distinct files — a repeatedly-edited file overwrites its own entry instead of accumulating stale
 * keys. The error path (stat or read failure) still returns null, identical to before.
 */
const hashCache = new Map<string, { mtimeMs: number; size: number; digest: string }>();

/**
 * Per-path invalidation counter, bumped whenever `buildFootprintFiles` busts a cache entry after
 * an extract. `hashFileAsync` stats BEFORE its (now off-thread) hash and writes the cache in its
 * continuation — without this guard, a hash that was in flight across an extract could resolve
 * late and overwrite the fresh post-extract digest with the pre-extract one, under an mtime/size
 * key a same-size overwrite on a coarse-mtime filesystem leaves unchanged (i.e. the poisoned
 * entry would look valid and never self-heal). The sync `hashFile` runs to completion with no
 * interleaving, so it needs no guard. Bounded by the number of distinct paths, like `hashCache`.
 */
const hashCacheInvalidations = new Map<string, number>();

/** SHA-256 of a file's bytes, or null if unreadable/absent. */
export function hashFile(absPath: string): string | null {
  try {
    const stat = fs.statSync(absPath);
    const cached = hashCache.get(absPath);
    if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) return cached.digest;
    const digest = createHash("sha256").update(fs.readFileSync(absPath)).digest("hex");
    hashCache.set(absPath, { mtimeMs: stat.mtimeMs, size: stat.size, digest });
    return digest;
  } catch {
    return null;
  }
}

/**
 * SHA-256 of a file's bytes without blocking the main process. Preferred path is a dedicated
 * worker thread (see `requestWorkerHash`) so the read AND the digest CPU work leave the process's
 * main event loop entirely — yield-between-chunks streaming (the previous approach) still degraded
 * the Electron window pump through a cold multi-DLL pass. Falls back to in-process streamed
 * hashing when worker_threads is unavailable (e.g. an exotic runtime running the mod-doctor rig).
 * Shares `hashCache` with `hashFile`, so whichever runs first warms the other. `bypassCache` forces a
 * fresh read and leaves the cache untouched — for verifying a copy just written, where an mtime+size
 * match (copyFile preserves mtime on Windows) must not stand in for reading the bytes.
 */
export async function hashFileAsync(absPath: string, opts: { bypassCache?: boolean } = {}): Promise<string | null> {
  try {
    const invalidationsAtStart = hashCacheInvalidations.get(absPath);
    const stat = await fs.promises.stat(absPath);
    const cached = opts.bypassCache ? undefined : hashCache.get(absPath);
    if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) return cached.digest;
    const digest = (await requestWorkerHash(absPath)) ?? (await streamHashInProcess(absPath));
    if (digest === null) return null;
    // Cache only if no extract busted this path while we were hashing (see hashCacheInvalidations).
    // `bypassCache` callers (copy verification) want proof of the bytes, not a reusable digest.
    if (!opts.bypassCache && hashCacheInvalidations.get(absPath) === invalidationsAtStart) {
      hashCache.set(absPath, { mtimeMs: stat.mtimeMs, size: stat.size, digest });
    }
    return digest;
  } catch {
    return null;
  }
}

/** In-process fallback: streamed read, yielding the event loop between chunks. */
async function streamHashInProcess(absPath: string): Promise<string | null> {
  try {
    const hash = createHash("sha256");
    for await (const chunk of fs.createReadStream(absPath)) hash.update(chunk as Buffer);
    return hash.digest("hex");
  } catch {
    return null;
  }
}

/**
 * Install/uninstall hash passes cover hundreds of files (a BepInEx or UE4SS tree). One worker serves
 * them FIFO, so the bound isn't about CPU — it keeps a few requests queued so the worker never idles
 * on a main-loop round-trip between files, without stat-ing/queuing a whole footprint at once.
 */
const HASH_CONCURRENCY = 8;

/** Map `items` through `fn` with at most `limit` in flight; results keep input order. */
async function mapBounded<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const lane = async (): Promise<void> => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return results;
}

// ── hash worker ──────────────────────────────────────────────────────────────

/**
 * The worker source is an inline CommonJS string (`eval: true`) so nothing extra needs bundling —
 * the module stays Electron-free and works identically under the app's main process, vitest, and
 * the Bun-run mod-doctor rig. Inside the worker the read is deliberately SYNCHRONOUS: blocking the
 * worker's own loop is free, and it keeps the per-file cost one read + one digest.
 *
 * A hash error inside the worker reports `digest: null` (same contract as `hashFile`'s error
 * path). If the worker itself can't be created or dies, `requestWorkerHash` resolves every
 * pending request with `undefined` and callers fall back to in-process hashing.
 */
const HASH_WORKER_SOURCE = `
  const { parentPort } = require("node:worker_threads");
  const { createHash } = require("node:crypto");
  const { readFileSync } = require("node:fs");
  parentPort.on("message", ({ id, path }) => {
    let digest = null;
    try {
      digest = createHash("sha256").update(readFileSync(path)).digest("hex");
    } catch {}
    parentPort.postMessage({ id, digest });
  });
`;

let hashWorker: Worker | null | undefined; // undefined = not spawned, null = given up
let nextHashRequestId = 0;
const pendingHashRequests = new Map<number, (digest: string | null | undefined) => void>();

/**
 * Total spawn budget (initial spawn + respawns). A transient worker crash (AV interference, OOM)
 * must not silently pin the rest of the session on the slower in-process fallback — the exact
 * degradation this worker exists to avoid — but a persistently-crashing worker must not respawn
 * in a loop either. Every failure is logged (console.error, NOT log-collector — that module
 * imports electron, which would break this file's Bun-run mod-doctor compatibility).
 */
let hashWorkerSpawnsLeft = 3;

function failHashWorker(worker: Worker, cause: unknown): void {
  if (hashWorker !== worker) return; // stale error/exit from a worker we already replaced
  hashWorker = hashWorkerSpawnsLeft > 0 ? undefined : null;
  console.error(
    `[install-state] hash worker died (${hashWorkerSpawnsLeft} respawn${hashWorkerSpawnsLeft === 1 ? "" : "s"} left${
      hashWorkerSpawnsLeft > 0 ? "" : " — in-process fallback for the rest of the session"
    }):`,
    cause,
  );
  for (const resolve of pendingHashRequests.values()) resolve(undefined);
  pendingHashRequests.clear();
}

function getHashWorker(): Worker | null {
  if (hashWorker !== undefined) return hashWorker;
  if (hashWorkerSpawnsLeft <= 0) {
    hashWorker = null;
    return null;
  }
  hashWorkerSpawnsLeft--;
  try {
    const worker = new Worker(HASH_WORKER_SOURCE, { eval: true });
    worker.on("message", (msg: { id: number; digest: string | null }) => {
      const resolve = pendingHashRequests.get(msg.id);
      if (resolve) {
        pendingHashRequests.delete(msg.id);
        // Idle again → stop holding the event loop open (mod-doctor / test runners must exit
        // cleanly). While requests are pending the worker is ref'd — an unref'd worker would let
        // a process whose ONLY outstanding work is the hash reply exit mid-hash.
        if (pendingHashRequests.size === 0) worker.unref();
        resolve(msg.digest);
      }
    });
    worker.on("error", (err) => failHashWorker(worker, err));
    worker.on("exit", (code) => failHashWorker(worker, `exit code ${code}`));
    worker.unref();
    hashWorker = worker;
  } catch (err) {
    console.error("[install-state] hash worker unavailable — using in-process hashing:", err);
    hashWorker = null;
  }
  return hashWorker;
}

/** Resolves the digest, null (file unreadable), or undefined (worker unavailable — caller falls back). */
function requestWorkerHash(absPath: string): Promise<string | null | undefined> {
  const worker = getHashWorker();
  if (!worker) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const id = nextHashRequestId++;
    if (pendingHashRequests.size === 0) worker.ref();
    pendingHashRequests.set(id, resolve);
    try {
      worker.postMessage({ id, path: absPath });
    } catch {
      // Worker died between the liveness check and the post — resolve this request into the
      // fallback; the error/exit handler takes care of the shared state.
      pendingHashRequests.delete(id);
      if (pendingHashRequests.size === 0) worker.unref();
      resolve(undefined);
    }
  });
}

/** SHA-256 of a URL string — the mod-source identity used for "update available". */
export function hashSourceUrl(url: string): string {
  return createHash("sha256").update(url).digest("hex");
}

// ── installs.json — where the mod is + which URL we pulled ───────────────────

export function getInstall(appDataDir: string, gameId: string): InstallRecord | null {
  return readJson<InstallsFile>(appDataDir, "installs.json", {})[gameId] ?? null;
}

export function getInstallPath(appDataDir: string, gameId: string): string | null {
  return getInstall(appDataDir, gameId)?.path ?? null;
}

export function getInstalledSourceHash(appDataDir: string, gameId: string): string | null {
  return getInstall(appDataDir, gameId)?.sourceHash ?? null;
}

export function setInstall(appDataDir: string, gameId: string, record: InstallRecord): void {
  const all = readJson<InstallsFile>(appDataDir, "installs.json", {});
  all[gameId] = record;
  writeJson(appDataDir, "installs.json", all);
}

export function clearInstall(appDataDir: string, gameId: string): void {
  const all = readJson<InstallsFile>(appDataDir, "installs.json", {});
  if (gameId in all) {
    delete all[gameId];
    writeJson(appDataDir, "installs.json", all);
  }
}

export function allInstalls(appDataDir: string): InstallsFile {
  return readJson<InstallsFile>(appDataDir, "installs.json", {});
}

// ── footprints.json — exactly what we wrote (hashed) + the intent journal ────

/** Journal an install BEFORE touching disk, so a crash mid-extract is recoverable on next launch. */
/**
 * Journal install intent. For an over-the-top reinstall/update, pass the prior footprint's files as
 * `priorFiles` — they stay in the journal until completeInstall replaces them, so a crash mid-install
 * doesn't erase ownership of the previous install that is still (mostly) on disk. reconcileOnStartup
 * restores such a journal to "installed"; a fresh install (no priorFiles) is cleared as before.
 */
export function beginInstall(
  appDataDir: string,
  installPath: string,
  gameId: string,
  runtime?: string,
  priorFiles?: FootprintFile[],
): void {
  const all = readJson<FootprintsFile>(appDataDir, "footprints.json", {});
  all[footprintKey(installPath, gameId)] = { status: "installing", files: priorFiles ?? [], runtime };
  writeJson(appDataDir, "footprints.json", all);
}

/** Record the files we ACTUALLY wrote (with hashes) and flip the journal to "installed". */
export function completeInstall(
  appDataDir: string,
  installPath: string,
  gameId: string,
  files: FootprintFile[],
  runtime?: string,
): void {
  const all = readJson<FootprintsFile>(appDataDir, "footprints.json", {});
  all[footprintKey(installPath, gameId)] = { status: "installed", files, runtime };
  writeJson(appDataDir, "footprints.json", all);
}

export function getFootprint(appDataDir: string, installPath: string, gameId: string): Footprint | null {
  return readJson<FootprintsFile>(appDataDir, "footprints.json", {})[footprintKey(installPath, gameId)] ?? null;
}

export function clearFootprint(appDataDir: string, installPath: string, gameId: string): void {
  const all = readJson<FootprintsFile>(appDataDir, "footprints.json", {});
  const key = footprintKey(installPath, gameId);
  if (key in all) {
    delete all[key];
    writeJson(appDataDir, "footprints.json", all);
  }
}

/** gameIds with a footprint on this install path (used to recompute shared-runtime refcounts). */
export function gameIdsOnPath(appDataDir: string, installPath: string): string[] {
  const all = readJson<FootprintsFile>(appDataDir, "footprints.json", {});
  const prefix = `${installPath}::`;
  return Object.keys(all)
    .filter((k) => k.startsWith(prefix))
    .map((k) => k.slice(prefix.length));
}

/** Footprints left mid-install by a crash — cleaned up on startup reconcile. */
export function listInstallingFootprints(
  appDataDir: string,
): { installPath: string; gameId: string; footprint: Footprint }[] {
  const all = readJson<FootprintsFile>(appDataDir, "footprints.json", {});
  return Object.entries(all)
    .filter(([, fp]) => fp.status === "installing")
    .map(([key, footprint]) => {
      const sep = key.lastIndexOf("::");
      return { installPath: key.slice(0, sep), gameId: key.slice(sep + 2), footprint };
    });
}

// ── footprint verification (dev diagnostic) ──────────────────────────────────

export type FootprintVerification = {
  installed: boolean;
  hasFootprint: boolean;
  ownedFileCount: number;
  modifiedFiles: string[];
  missingFiles: string[];
};

// Protocol v3 (third integer + viewer name) and the legacy v2 shape, which an inbox written by the
// previous mod version can still hold after an update. The policy id stays "-v2" because install
// ledgers persist it.
const BLACK_OPS3_EVENT_ENVELOPE =
  /^(\d+)\|[a-z][a-z0-9_]*\|(streamer|all)\|-?\d+\|-?\d+(?:\|-?\d+\|[A-Za-z0-9 _.@-]{0,24})?$/;
const BLACK_OPS3_LAUNCH_INBOX_LINES = [
  'modvar hms_event ""',
  'modvar hms_batch_id "0"',
  'modvar hms_batch_count "0"',
  ...Array.from({ length: 16 }, (_, index) => `modvar hms_batch_${index} ""`),
  'modvar hms_batch_commit ""',
] as const;

export const BLACK_OPS3_RELEASE_LAUNCH_LINES = [
  'modvar hms_safe_test_mode "0"',
  'modvar hms_offline_ai_limit "24"',
  ...BLACK_OPS3_LAUNCH_INBOX_LINES,
] as const;

/**
 * The BO3 F8 inbox is intentionally mutable while the game is running. Accept
 * only a legacy single envelope or the fixed, bounded batch grammar written by
 * our transport; never treat arbitrary console/config content as ours.
 */
export function isSafeBlackOps3EventInboxContent(content: string): boolean {
  const single = /^modvar hms_event "([^"]+)"$/.exec(content);
  if (single) return BLACK_OPS3_EVENT_ENVELOPE.test(single[1]!);

  const lines = content.split(/\r?\n/);
  const id = /^modvar hms_batch_id "([1-9]\d*)"$/.exec(lines[0] ?? "");
  const countMatch = /^modvar hms_batch_count "([1-9]|1[0-6])"$/.exec(lines[1] ?? "");
  if (!id || !countMatch) return false;

  const count = Number(countMatch[1]);
  if (lines.length !== count + 3) return false;

  let previousSequence = "";
  for (let index = 0; index < count; index += 1) {
    const slot = new RegExp(`^modvar hms_batch_${index} "([^"]+)"$`).exec(lines[index + 2] ?? "");
    if (!slot) return false;
    const envelope = BLACK_OPS3_EVENT_ENVELOPE.exec(slot[1]!);
    if (!envelope || envelope[1] === "0") return false;
    const sequence = envelope[1]!;
    if (index === 0 && sequence !== id[1]) return false;
    if (
      previousSequence &&
      (sequence.length < previousSequence.length ||
        (sequence.length === previousSequence.length && sequence <= previousSequence))
    ) {
      return false;
    }
    previousSequence = sequence;
  }

  return lines[count + 2] === `modvar hms_batch_commit "${id[1]}"`;
}

/**
 * The launch config is mutable only for its reviewed test-mode and offline-AI
 * settings. The inbox declarations are part of the BO3 transport contract and
 * must remain present, inert, and in their fixed order.
 */
export function isSafeBlackOps3LaunchConfigContent(content: string): boolean {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("//"));
  if (!/^modvar hms_safe_test_mode "[01]"$/.test(lines[0] ?? "")) return false;
  if (!/^modvar hms_offline_ai_limit "(?:2[4-9]|[3-5]\d|6[0-4])"$/.test(lines[1] ?? "")) return false;
  // v0.3.111's production launcher intentionally rewrote this file to only these two reviewed
  // settings. Keep accepting that exact legacy shape while customers migrate to the batch inbox
  // added in v0.3.112; arbitrary third lines remain rejected.
  if (lines.length === 2) return true;
  if (lines.length !== BLACK_OPS3_RELEASE_LAUNCH_LINES.length) return false;
  return BLACK_OPS3_LAUNCH_INBOX_LINES.every((line, index) => lines[index + 2] === line);
}

function matchesMutablePolicy(abs: string, policy: MutableContentPolicy | undefined): boolean {
  if (!policy) return false;
  try {
    const stat = fs.lstatSync(abs);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink > 1 || stat.size > 4096) return false;
    const content = fs.readFileSync(abs, "utf8").trim();
    if (policy === "bo3-event-envelope-v2") {
      return isSafeBlackOps3EventInboxContent(content);
    }
    return isSafeBlackOps3LaunchConfigContent(content);
  } catch {
    return false;
  }
}

/**
 * Re-hash the files we own on disk and compare them to the recorded footprint, surfacing local edits
 * or corruption since install (e.g. AV quarantined a DLL). Read-only — never writes or deletes.
 * `preexisted` files are skipped (not ours). Callers: GAME_CHECK_SETUP-era repair detection (on every
 * game-page open), bug-report diagnostics, and the dev mod-state panel. Async on purpose — it runs
 * on the Electron main process, and a synchronous hash pass over a cold multi-DLL footprint blocked
 * the window message pump for seconds.
 */
export async function verifyFootprint(appDataDir: string, gameId: string): Promise<FootprintVerification> {
  const install = getInstall(appDataDir, gameId);
  if (!install) {
    return { installed: false, hasFootprint: false, ownedFileCount: 0, modifiedFiles: [], missingFiles: [] };
  }
  const footprint = getFootprint(appDataDir, install.path, gameId);
  if (!footprint) {
    return { installed: true, hasFootprint: false, ownedFileCount: 0, modifiedFiles: [], missingFiles: [] };
  }
  const owned = footprint.files.filter((f) => !f.preexisted);
  const modifiedFiles: string[] = [];
  const missingFiles: string[] = [];
  for (const f of owned) {
    const onDisk = await hashFileAsync(path.resolve(install.path, f.rel));
    if (onDisk === null) missingFiles.push(f.rel);
    else if (onDisk !== f.sha256 && !matchesMutablePolicy(path.resolve(install.path, f.rel), f.mutablePolicy)) {
      modifiedFiles.push(f.rel);
    }
  }
  return { installed: true, hasFootprint: true, ownedFileCount: owned.length, modifiedFiles, missingFiles };
}

// ── hash-gated removal ───────────────────────────────────────────────────────

export type RemovalResult = { removed: string[]; skipped: string[]; failed: string[] };

/**
 * Remove the files in a footprint, but ONLY the ones still byte-identical to what we wrote and that
 * we didn't find pre-existing. Anything the user replaced/edited (hash mismatch) or that pre-existed
 * is left and reported in `skipped` — we never delete a file that isn't provably still ours.
 * Empty directories we vacated are pruned up to (but not including) the install root.
 */
export function removeOwnedFiles(installPath: string, footprint: Footprint): RemovalResult {
  const removed: string[] = [];
  const skipped: string[] = [];
  const failed: string[] = [];
  const touchedDirs = new Set<string>();
  const root = path.resolve(installPath) + path.sep;

  for (const f of footprint.files) {
    const abs = path.resolve(installPath, f.rel);
    if (!abs.startsWith(root)) {
      skipped.push(f.rel); // path-traversal guard — never escape the install root
      continue;
    }
    if (!fs.existsSync(abs)) continue; // already gone — nothing to do
    if (f.preexisted || hashFile(abs) !== f.sha256) {
      skipped.push(f.rel); // user replaced/edited it, or it pre-existed → not ours to delete
      continue;
    }
    try {
      fs.unlinkSync(abs);
      removed.push(f.rel);
      touchedDirs.add(path.dirname(abs));
    } catch {
      failed.push(f.rel);
    }
  }

  for (const dir of touchedDirs) pruneEmptyDirs(installPath, dir);
  return { removed, skipped, failed };
}

/**
 * `removeOwnedFiles` without blocking the main process: the hash gate runs in the hash worker
 * (bounded concurrency) and deletes go through fs.promises. Same rules and result order. Each file's
 * gate and delete run as ONE unit — gating everything first and deleting later would let a file the
 * user or game rewrote during the (long) hash pass be deleted on a stale "ours" verdict. Even within
 * a unit the hash is a worker round-trip, so the file is re-stat'ed right before unlink and left
 * (skipped, not provably ours) if its mtime/size moved since the gate. Duplicated rels are chained in
 * footprint order, so the first occurrence removes and later ones see "already gone" exactly like the
 * sync pass; an ENOENT at unlink is likewise nothing to do. Results are assembled in footprint order
 * afterwards. The sync variant stays for the Bun mod-doctor rig.
 */
export async function removeOwnedFilesAsync(installPath: string, footprint: Footprint): Promise<RemovalResult> {
  const removed: string[] = [];
  const skipped: string[] = [];
  const failed: string[] = [];
  const touchedDirs = new Set<string>();
  const root = path.resolve(installPath) + path.sep;
  const statOrNull = (abs: string): Promise<fs.Stats | null> => fs.promises.stat(abs).catch(() => null);

  type Outcome = "skipped" | "absent" | "removed" | "failed";
  const gateAndDelete = async (f: FootprintFile, abs: string): Promise<Outcome> => {
    const before = await statOrNull(abs);
    if (!before) return "absent"; // already gone — nothing to do
    if (f.preexisted || (await hashFileAsync(abs)) !== f.sha256) return "skipped"; // not provably ours
    const now = await statOrNull(abs);
    if (!now) return "absent";
    if (now.mtimeMs !== before.mtimeMs || now.size !== before.size) return "skipped"; // changed since the gate
    try {
      await fs.promises.unlink(abs);
      return "removed";
    } catch (err) {
      return (err as NodeJS.ErrnoException).code === "ENOENT" ? "absent" : "failed";
    }
  };

  const chains = new Map<string, Promise<unknown>>();
  const outcomes = await mapBounded(footprint.files, HASH_CONCURRENCY, (f): Promise<Outcome> => {
    const abs = path.resolve(installPath, f.rel);
    if (!abs.startsWith(root)) return Promise.resolve("skipped"); // path-traversal guard — never escape the install root
    const run = (chains.get(abs) ?? Promise.resolve()).then(() => gateAndDelete(f, abs));
    chains.set(
      abs,
      run.catch(() => undefined),
    );
    return run;
  });

  for (const [index, f] of footprint.files.entries()) {
    const outcome = outcomes[index];
    if (outcome === "skipped") skipped.push(f.rel);
    else if (outcome === "failed") failed.push(f.rel);
    else if (outcome === "removed") {
      removed.push(f.rel);
      touchedDirs.add(path.dirname(path.resolve(installPath, f.rel)));
    }
  }

  for (const dir of touchedDirs) pruneEmptyDirs(installPath, dir);
  return { removed, skipped, failed };
}

/**
 * The rels a new over-the-top install may keep OWNED: rel is in the result iff the prior footprint
 * owned it (`preexisted: false`) AND its bytes on disk right now still hash to what we recorded —
 * the same proof standard as hash-gated deletion, so a user's file can never be inherited. Without
 * this, every over-the-top update demotes still-ours files to `preexisted` (the extract's existence
 * sampling has no memory), ownership decays to nothing, and uninstall/Repair go blind.
 *
 * Async and called BEFORE extract: hashing inside the extract's synchronous onEntry callback would
 * block the main process mid-install (the freeze class verifyFootprint's async conversion removed).
 */
export async function computeInheritableRels(installPath: string, prior: Footprint | null): Promise<Set<string>> {
  const inheritable = new Set<string>();
  if (!prior) return inheritable;
  for (const f of prior.files) {
    if (f.preexisted) continue;
    const onDisk = await hashFileAsync(path.resolve(installPath, f.rel));
    if (onDisk !== null && onDisk === f.sha256) inheritable.add(f.rel);
  }
  return inheritable;
}

/**
 * Build the footprint entries for the rels an extract just wrote: dedupe + sort, hash off the bytes
 * actually on disk, skip anything not on disk (nothing we could later delete). A rel is `preexisted`
 * (not ours to delete) when it was on disk before its entry was written UNLESS the prior footprint
 * proves it was already ours (`inheritedRels`, from computeInheritableRels). Callers with no
 * sampling data (unreal/hms-internal, whose target trees are exclusively ours) pass no opts and get
 * `preexisted: false` throughout — their existing documented semantics.
 */
export function buildFootprintFiles(
  installPath: string,
  rels: Iterable<string>,
  opts: { preexistedRels?: ReadonlySet<string>; inheritedRels?: ReadonlySet<string> } = {},
): FootprintFile[] {
  const files: FootprintFile[] = [];
  for (const rel of Array.from(new Set(rels)).sort()) {
    const abs = path.resolve(installPath, ...rel.split("/"));
    // The extract just overwrote these paths, but computeInheritableRels may have hashed (and
    // cached) the PRE-extract bytes moments earlier. The cache is keyed on mtime+size, which a
    // same-size overwrite on a coarse-mtime filesystem can leave unchanged — so drop the entry and
    // hash the bytes actually on disk. Recording a stale hash would orphan the file (safe direction,
    // but wrong): verify would flag it modified forever and uninstall would refuse to delete it.
    // The invalidation bump also stops any hashFileAsync still in flight across this extract from
    // re-poisoning the entry when it resolves.
    hashCache.delete(abs);
    hashCacheInvalidations.set(abs, (hashCacheInvalidations.get(abs) ?? 0) + 1);
    const sha256 = hashFile(abs);
    if (sha256 === null) continue;
    const preexisted = (opts.preexistedRels?.has(rel) ?? false) && !(opts.inheritedRels?.has(rel) ?? false);
    files.push({ rel, sha256, preexisted });
  }
  return files;
}

/**
 * `buildFootprintFiles` without blocking the main process: identical output (sorted, deduped,
 * on-disk hashes, same preexisted rule), hashed in the hash worker with bounded concurrency. Every
 * cache entry is busted and its invalidation bumped up front, BEFORE the first await, so a hash
 * still in flight across the extract can't re-poison an entry, and our own hashFileAsync calls start
 * from an empty entry and read the real bytes. The sync variant stays for the Bun mod-doctor rig
 * and the hms-internal handler.
 */
export async function buildFootprintFilesAsync(
  installPath: string,
  rels: Iterable<string>,
  opts: { preexistedRels?: ReadonlySet<string>; inheritedRels?: ReadonlySet<string> } = {},
): Promise<FootprintFile[]> {
  const sorted = Array.from(new Set(rels)).sort();
  const absPaths = sorted.map((rel) => path.resolve(installPath, ...rel.split("/")));
  for (const abs of absPaths) {
    hashCache.delete(abs);
    hashCacheInvalidations.set(abs, (hashCacheInvalidations.get(abs) ?? 0) + 1);
  }
  const hashes = await mapBounded(absPaths, HASH_CONCURRENCY, (abs) => hashFileAsync(abs));
  const files: FootprintFile[] = [];
  for (const [index, rel] of sorted.entries()) {
    const sha256 = hashes[index];
    if (sha256 == null) continue;
    const preexisted = (opts.preexistedRels?.has(rel) ?? false) && !(opts.inheritedRels?.has(rel) ?? false);
    files.push({ rel, sha256, preexisted });
  }
  return files;
}

/**
 * Delete the prior install's owned files that the new install no longer ships (renamed/removed in
 * the new zip) — otherwise they stay on disk forever and, for loader-scanned dirs like
 * BepInEx/plugins, an old renamed DLL gets loaded ALONGSIDE its replacement. Deletion is hash-gated
 * via removeOwnedFiles (user-edited files are skipped, vacated dirs pruned).
 *
 * The superseded set is computed case-INsensitively on every platform: on Windows a case-only
 * rename in the new zip is the same file on disk, and an exact-match comparison would hash-gate
 * "delete" the file the install just wrote. On Linux the cost of insensitivity is at worst a stale
 * file left behind — the safe direction.
 *
 * `carryover` returns the prior entries whose deletion FAILED (e.g. a DLL locked by a running
 * game — nothing gates installing while playing). Callers fold them into the new footprint so the
 * next uninstall/update retries the hash-gated delete instead of orphaning them. `skipped`
 * (user-modified) entries are NOT carried over — they are no longer provably ours, and keeping them
 * would pin footprint verification at "modified" with no way for Repair to clear it.
 */
export function reapSupersededFiles(
  installPath: string,
  prior: Footprint | null,
  newFiles: FootprintFile[],
): { result: RemovalResult; carryover: FootprintFile[] } {
  if (!prior) return { result: { removed: [], skipped: [], failed: [] }, carryover: [] };
  const newRels = new Set(newFiles.map((f) => f.rel.toLowerCase()));
  const superseded = prior.files.filter((f) => !f.preexisted && !newRels.has(f.rel.toLowerCase()));
  if (superseded.length === 0) return { result: { removed: [], skipped: [], failed: [] }, carryover: [] };
  const result = removeOwnedFiles(installPath, { ...prior, files: superseded });
  const failed = new Set(result.failed);
  const carryover = superseded.filter((f) => failed.has(f.rel));
  return { result, carryover };
}

/** `reapSupersededFiles` on the non-blocking `removeOwnedFilesAsync` — same superseded set + carryover. */
export async function reapSupersededFilesAsync(
  installPath: string,
  prior: Footprint | null,
  newFiles: FootprintFile[],
): Promise<{ result: RemovalResult; carryover: FootprintFile[] }> {
  if (!prior) return { result: { removed: [], skipped: [], failed: [] }, carryover: [] };
  const newRels = new Set(newFiles.map((f) => f.rel.toLowerCase()));
  const superseded = prior.files.filter((f) => !f.preexisted && !newRels.has(f.rel.toLowerCase()));
  if (superseded.length === 0) return { result: { removed: [], skipped: [], failed: [] }, carryover: [] };
  const result = await removeOwnedFilesAsync(installPath, { ...prior, files: superseded });
  const failed = new Set(result.failed);
  const carryover = superseded.filter((f) => failed.has(f.rel));
  return { result, carryover };
}

/** Remove `dir` and its now-empty parents, stopping at (and never removing) `root`. */
export function pruneEmptyDirs(root: string, start: string): void {
  let current = start;
  const resolvedRoot = path.resolve(root);
  while (current.startsWith(resolvedRoot) && path.resolve(current) !== resolvedRoot) {
    try {
      if (fs.readdirSync(current).length > 0) return;
      fs.rmdirSync(current);
    } catch {
      return;
    }
    const parent = path.dirname(current);
    if (parent === current) return;
    current = parent;
  }
}

// ── runtimes.json — shared-runtime ownership (generic, open runtimeId) ───────

export function getRuntimeOwner(appDataDir: string, installPath: string, runtimeId: string): RuntimeOwner | null {
  return readJson<RuntimesFile>(appDataDir, "runtimes.json", {})[installPath]?.[runtimeId] ?? null;
}

export function setRuntimeOwner(appDataDir: string, installPath: string, runtimeId: string, owner: RuntimeOwner): void {
  const all = readJson<RuntimesFile>(appDataDir, "runtimes.json", {});
  all[installPath] = { ...(all[installPath] ?? {}), [runtimeId]: owner };
  writeJson(appDataDir, "runtimes.json", all);
}

export function clearRuntimeOwner(appDataDir: string, installPath: string, runtimeId: string): void {
  const all = readJson<RuntimesFile>(appDataDir, "runtimes.json", {});
  const forPath = all[installPath];
  if (forPath && runtimeId in forPath) {
    delete forPath[runtimeId];
    if (Object.keys(forPath).length === 0) delete all[installPath];
    writeJson(appDataDir, "runtimes.json", all);
  }
}

// ── startup reconcile ────────────────────────────────────────────────────────

/**
 * On launch, reconcile journalled installs that never completed (a crash between beginInstall and
 * completeInstall). Two cases:
 *
 * - The journal carries the PRIOR install's files (an over-the-top update crashed) and installs.json
 *   still points this game at this path → restore the footprint to "installed" with those files. The
 *   previous install is still (mostly) on disk; anything the partial extract overwrote or the crash
 *   lost now hash-mismatches and surfaces as modified/missing via footprint verification → the UI
 *   offers Repair. Crucially, uninstall keeps working hash-gated instead of removing nothing.
 * - Empty journal (a crashed FRESH install), or no matching install record → clear the footprint and
 *   install record as before; the user reinstalls cleanly.
 *
 * We never delete files here: the safety rule forbids deleting anything we can't prove is ours.
 * Returns the gameIds reconciled, for logging.
 */
export function reconcileOnStartup(appDataDir: string): string[] {
  const reconciled: string[] = [];
  for (const { installPath, gameId, footprint } of listInstallingFootprints(appDataDir)) {
    const install = getInstall(appDataDir, gameId);
    if (footprint.files.length > 0 && install?.path === installPath) {
      const all = readJson<FootprintsFile>(appDataDir, "footprints.json", {});
      all[footprintKey(installPath, gameId)] = { ...footprint, status: "installed" };
      writeJson(appDataDir, "footprints.json", all);
    } else {
      clearFootprint(appDataDir, installPath, gameId);
      clearInstall(appDataDir, gameId);
    }
    reconciled.push(gameId);
  }
  return reconciled;
}

// ── whole-ledger snapshot (read-only observers) ──────────────────────────────

export type LedgerSnapshot = {
  /** installs.json — gameId → { path, sourceHash }. */
  installs: InstallsFile;
  /** footprints.json — `${installPath}::${gameId}` → footprint (see footprintKey). */
  footprints: FootprintsFile;
  /** runtimes.json — installPath → runtimeId → owner. */
  runtimes: RuntimesFile;
};

/**
 * Read all three ledgers of one channel's app-data dir as a detached copy (safe to mutate). With
 * `fresh: true` the per-process parse cache for that dir is dropped first, so writes made by ANOTHER
 * process (the desktop app) since the last read are seen. Never writes.
 */
export function readLedger(appDataDir: string, options: { fresh?: boolean } = {}): LedgerSnapshot {
  if (options.fresh) invalidateLedgerCache(appDataDir);
  return structuredClone({
    installs: readJson<InstallsFile>(appDataDir, "installs.json", {}),
    footprints: readJson<FootprintsFile>(appDataDir, "footprints.json", {}),
    runtimes: readJson<RuntimesFile>(appDataDir, "runtimes.json", {}),
  });
}
