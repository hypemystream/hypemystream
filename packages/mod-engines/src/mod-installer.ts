import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as http from "node:http";
import * as https from "node:https";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { getEngineHost } from "./host";

/**
 * Low-level mod-download helpers shared by every engine handler. Install/uninstall/detect now live in
 * the per-engine handlers under `engines/*` (driven by the hashed footprint + runtime ledger in
 * install-state.ts) — this module no longer writes any on-disk bookkeeping (the old
 * `mod-install-paths.json` / `mod-install-sources.json` and the on-disk
 * `*-version.txt` / `rarvibe-install-manifest.json` / `.shv*-manifest.json` markers are gone; see
 * MOD-NORMALIZATION.md §3,§4). The mod-source identity hash (`hashSourceUrl`) lives in install-state.
 */

/** Marker of a mods-bucket public-form URL — an identity string, not fetchable (the bucket is private). */
const PUBLIC_MODS_URL_MARKER = "/object/public/mods/";

/**
 * Resolve the URL a game's mod is actually downloaded from. Catalog `mod_file_url` values point into
 * the private `mods` bucket, so they are exchanged for a short-lived signed URL via the API (session-
 * cookie authed; the server checks the user's `game.access` grant). Anything else — dev sideload zips,
 * legacy externally-hosted binaries — passes through unchanged. The exchange never changes the
 * IDENTITY of the source: update checks keep hashing `game.modFileUrl` (install-state `hashSourceUrl`),
 * and so must every caller-recorded sourceHash.
 */
export async function resolveModDownloadUrl(game: { id: string; modFileUrl: string | null }): Promise<string> {
  const host = getEngineHost();
  // Bench/artifact installs redirect the download without changing the identity URL (sourceHash).
  if (host.resolveModDownloadUrl) return host.resolveModDownloadUrl(game);
  if (!game.modFileUrl) throw new Error(`No mod file URL configured for ${game.id}`);
  if (!game.modFileUrl.includes(PUBLIC_MODS_URL_MARKER)) return game.modFileUrl;
  // The signed exchange is session-authed, so it belongs to the host (desktop: api-client GET
  // /api/games/:id/mod-download; throws "Mod download not authorized for <id>: …" on refusal).
  return host.signModDownloadUrl(game.id);
}

/**
 * A resolved download URL may carry the package's expected sha256 as a `#sha256=<hex>` fragment (the
 * self-hosted desktop resolves catalog mods to GitHub release URLs this way). Fragments are never sent
 * over the wire; the download helpers strip it and verify the finished file against it.
 */
const EXPECTED_SHA256_FRAGMENT = /#sha256=([0-9a-f]{64})$/i;

export function withExpectedSha256(url: string, sha256: string): string {
  return `${url.split("#")[0]}#sha256=${sha256.toLowerCase()}`;
}

export function splitExpectedSha256(url: string): { url: string; sha256: string | null } {
  const match = url.match(EXPECTED_SHA256_FRAGMENT);
  return match ? { url: url.slice(0, match.index), sha256: match[1].toLowerCase() } : { url, sha256: null };
}

export function checksumMismatchError(actual: string, expected: string): Error {
  return new Error(
    `The downloaded mod does not match its published checksum (sha256 ${actual}, expected ${expected}). ` +
      "Try again; if it keeps failing, the release file was changed.",
  );
}

async function verifyDownloadedSha256(dest: string, expected: string): Promise<void> {
  const hash = createHash("sha256");
  await pipeline(fs.createReadStream(dest), hash);
  const actual = hash.digest("hex");
  if (actual === expected) return;
  await fs.promises.unlink(dest).catch(() => {});
  throw checksumMismatchError(actual, expected);
}

/** Prompt the user to choose a game install folder. Returns the chosen path, or null if cancelled. */
export async function pickInstallDir(defaultPath: string | null): Promise<string | null> {
  const result = await getEngineHost().showOpenDialog({
    title: "Select Game Install Folder",
    properties: ["openDirectory"],
    defaultPath: defaultPath ?? undefined,
  });
  return result.canceled ? null : (result.filePaths[0] ?? null);
}

/** `file:` sources are honoured only when the host opts in (`allowFileUrls`) — never in the desktop. */
function isAllowedFileUrl(parsed: URL): boolean {
  return parsed.protocol === "file:" && getEngineHost().allowFileUrls === true;
}

async function copyLocalArtifact(parsed: URL, dest: string): Promise<void> {
  await fs.promises.copyFile(fileURLToPath(parsed), dest);
}

/** No bytes for this long (connecting, or mid-body) = the download is dead, not slow. */
const DOWNLOAD_IDLE_TIMEOUT_MS = 60_000;

type DownloadFileOptions = {
  /** Injectable for a fast stall regression test. */
  idleTimeoutMs?: number;
};

/**
 * Stream a download to `dest`, following up to 5 redirects. Production is HTTPS-only.
 *
 * The promise MUST always settle: an install IPC awaits it, and a promise nothing can settle is
 * garbage-collected along with Electron's pending reply — the renderer then sees "Error invoking
 * remote method 'game:install-mod': reply was never sent". So besides request errors this fails on
 * a response cut off mid-body (Node destroys such a response SILENTLY when it has no 'error'
 * listener — no error, no 'finish'), on a write error, and on an idle stall.
 */
export function downloadFile(url: string, dest: string, depth = 0, options: DownloadFileOptions = {}): Promise<void> {
  const expected = depth === 0 ? splitExpectedSha256(url) : null;
  if (expected?.sha256) {
    const sha256 = expected.sha256;
    return downloadFile(expected.url, dest, 0, options).then(() => verifyDownloadedSha256(dest, sha256));
  }
  return new Promise((resolve, reject) => {
    if (depth > 5) {
      reject(new Error("Too many redirects"));
      return;
    }
    const parsed = new URL(url);
    if (isAllowedFileUrl(parsed)) {
      copyLocalArtifact(parsed, dest).then(resolve, reject);
      return;
    }
    const isHttps = parsed.protocol === "https:";
    const isDevLoopback =
      getEngineHost().isDev &&
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost" || parsed.hostname === "[::1]");
    if (!isHttps && !isDevLoopback) {
      reject(new Error("Only HTTPS URLs are allowed for mod downloads"));
      return;
    }
    const file = fs.createWriteStream(dest);
    let request: http.ClientRequest | undefined;
    let settled = false;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;

    /** Settle exactly once. On failure, close + unlink BEFORE rejecting: retrying callers (UE4SS
     *  acquire) reuse the same dest path, so an open fd + partial file must not outlive the attempt
     *  (close() waits for the stream's async open, which is what actually creates dest on disk). */
    const settle = (err?: Error): void => {
      if (settled) return;
      settled = true;
      clearTimeout(idleTimer);
      if (!err) {
        resolve();
        return;
      }
      request?.destroy?.();
      file.close(() => fs.unlink(dest, () => reject(err)));
    };
    const armIdle = (): void => {
      if (settled) return; // a buffered chunk after a failure must not hold the event loop for a minute
      clearTimeout(idleTimer);
      idleTimer = setTimeout(
        () => settle(new Error("The mod download stalled. Check your connection and try again.")),
        options.idleTimeoutMs ?? DOWNLOAD_IDLE_TIMEOUT_MS,
      );
    };

    const onResponse = (res: http.IncomingMessage) => {
      // Follow redirects (up to 5)
      if ((res.statusCode === 301 || res.statusCode === 302) && res.headers.location) {
        settled = true;
        clearTimeout(idleTimer);
        res.resume();
        file.close(() =>
          fs.unlink(dest, () => {
            downloadFile(res.headers.location as string, dest, depth + 1, options).then(resolve, reject);
          }),
        );
        return;
      }
      if (res.statusCode !== 200) {
        res.resume(); // drain the unconsumed body so the socket is freed
        settle(new Error(`Download failed with status ${res.statusCode}`));
        return;
      }
      armIdle();
      res.on("data", armIdle);
      // Having an 'error' listener is also what makes Node surface a mid-body reset at all
      // (as a bare "aborted"/ECONNRESET, so it is reworded for the setup wizard).
      const interrupted = (cause?: unknown) =>
        settle(new Error("The mod download was interrupted. Check your connection and try again.", { cause }));
      res.on("error", interrupted);
      res.on("close", () => {
        if (!res.readableEnded) interrupted();
      });
      res.pipe(file);
    };

    file.on("error", (err) => settle(err));
    file.on("finish", () => file.close(() => settle()));
    try {
      request = isHttps ? https.get(url, onResponse) : http.get(url, onResponse);
      request.on("error", (err) => settle(err));
    } catch (err) {
      settle(err instanceof Error ? err : new Error(String(err)));
      return;
    }
    armIdle();
  });
}

const NET_DOWNLOAD_TIMEOUT_MS = 60_000;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

type NetDownloadOptions = {
  /** Injectable for a fast timeout regression test. */
  timeoutMs?: number;
  /** Internal redirect counter. */
  depth?: number;
};

/**
 * Stream a download through Electron's Chromium network stack.
 *
 * GTA's runtime already downloads this way. Keeping its mod archive on the same transport matters on
 * Windows machines where a proxy, VPN, or security product is configured for the OS/Chromium stack
 * but a raw Node HTTPS socket never finishes connecting. The timeout is deliberately bounded so an
 * IPC install request always settles instead of leaving the setup wizard on "Hang tight" forever.
 */
export async function downloadFileWithNet(url: string, dest: string, options: NetDownloadOptions = {}): Promise<void> {
  const depth = options.depth ?? 0;
  if (depth > 5) throw new Error("Too many redirects");
  const expected = depth === 0 ? splitExpectedSha256(url) : null;
  if (expected?.sha256) {
    await downloadFileWithNet(expected.url, dest, options);
    return verifyDownloadedSha256(dest, expected.sha256);
  }

  const parsed = new URL(url);
  if (isAllowedFileUrl(parsed)) return copyLocalArtifact(parsed, dest);
  const isHttps = parsed.protocol === "https:";
  const isDevLoopback =
    getEngineHost().isDev &&
    parsed.protocol === "http:" &&
    (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost" || parsed.hostname === "[::1]");
  if (!isHttps && !isDevLoopback) throw new Error("Only HTTPS URLs are allowed for mod downloads");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? NET_DOWNLOAD_TIMEOUT_MS);
  try {
    const response = await getEngineHost().fetch(url, { redirect: "manual", signal: controller.signal });
    if (REDIRECT_STATUSES.has(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error(`Download redirect (${response.status}) did not include a location`);
      await response.body?.cancel().catch(() => {});
      return downloadFileWithNet(new URL(location, url).toString(), dest, {
        ...options,
        depth: depth + 1,
      });
    }
    if (!response.ok) throw new Error(`Download failed with status ${response.status}`);

    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
      await pipeline(nodeStream, fs.createWriteStream(dest), { signal: controller.signal });
    } else {
      fs.writeFileSync(dest, Buffer.from(await response.arrayBuffer()));
    }
  } catch (err) {
    try {
      fs.unlinkSync(dest);
    } catch {
      /* the destination may not have been created yet */
    }
    if (controller.signal.aborted) {
      throw new Error("The mod download timed out. Check your connection and try again.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
