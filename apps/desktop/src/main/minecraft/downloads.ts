import { app, net } from "electron";
import path from "node:path";
import { createHash } from "node:crypto";
import { pipeline } from "node:stream/promises";
import fs from "node:fs";
import { stat, mkdir, rm, rename, readFile, writeFile, readdir, chmod } from "node:fs/promises";
import { Transform, Readable } from "node:stream";
import { execFile } from "node:child_process";
import AdmZip from "adm-zip";

const FILL_BASE = "https://fill.papermc.io/v3/projects/paper";
const ADOPTIUM_BASE = "https://api.adoptium.net/v3/assets/latest";
const HANGAR_BASE = "https://hangar.papermc.io/api/v1/projects/ViaVersion";
const PROGRESS_INTERVAL_MS = 100;
function fail(code, message) {
  return { ok: false, code, message };
}
function minecraftUserAgent() {
  return `HypeMyStream-Desktop/${app.getVersion()} (+https://github.com/hypemystream/hypemystream)`;
}
function minecraftCacheDir() {
  return path.join(app.getPath("userData"), "minecraft", "cache");
}

export function minecraftRuntimesDir() {
  return path.join(app.getPath("userData"), "minecraft", "runtimes");
}

async function fetchJson(url) {
  try {
    const response = await net.fetch(url, {
      headers: { "User-Agent": minecraftUserAgent(), Accept: "application/json" },
    });
    if (response.status === 404) return fail("NOT_FOUND", `${url} returned 404`);
    if (!response.ok) return fail("RESOLVE_FAILED", `${url} returned HTTP ${response.status}`);
    return { ok: true, data: await response.json() };
  } catch (err) {
    return fail("RESOLVE_FAILED", `${url} failed: ${err.message}`);
  }
}
async function fetchText(url) {
  try {
    const response = await net.fetch(url, { headers: { "User-Agent": minecraftUserAgent() } });
    if (response.status === 404) return fail("NOT_FOUND", `${url} returned 404`);
    if (!response.ok) return fail("RESOLVE_FAILED", `${url} returned HTTP ${response.status}`);
    return { ok: true, data: await response.text() };
  } catch (err) {
    return fail("RESOLVE_FAILED", `${url} failed: ${err.message}`);
  }
}
const SHA256_RE = /^[a-f0-9]{64}$/i;
function isRecord(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export async function resolvePaperBuild(mcVersion) {
  const res = await fetchJson(`${FILL_BASE}/versions/${encodeURIComponent(mcVersion)}/builds`);
  if (!res.ok) return res;
  if (!Array.isArray(res.data)) return fail("RESOLVE_FAILED", "Fill builds response is not an array");
  const stable = res.data
    .filter((b) => isRecord(b) && b.channel === "STABLE" && typeof b.id === "number")
    .sort((a, b) => b.id - a.id);
  for (const build of stable) {
    const download = isRecord(build.downloads) ? build.downloads["server:default"] : undefined;
    if (!isRecord(download) || !isRecord(download.checksums)) continue;
    const { url, name, size } = download;
    const sha256 = download.checksums.sha256;
    if (typeof url !== "string" || typeof name !== "string" || typeof size !== "number") continue;
    if (typeof sha256 !== "string" || !SHA256_RE.test(sha256)) continue;
    return { ok: true, data: { build: build.id, url, name, sha256: sha256.toLowerCase(), size } };
  }
  return fail("NOT_FOUND", `No STABLE Paper build for Minecraft ${mcVersion}`);
}

export async function resolvePaperVersionInfo(mcVersion) {
  const res = await fetchJson(`${FILL_BASE}/versions/${encodeURIComponent(mcVersion)}`);
  if (!res.ok) return res;
  const java = isRecord(res.data) && isRecord(res.data.version) ? res.data.version.java : undefined;
  const minimum = isRecord(java) && isRecord(java.version) ? java.version.minimum : undefined;
  const recommended = isRecord(java) && isRecord(java.flags) ? java.flags.recommended : undefined;
  if (typeof minimum !== "number") return fail("RESOLVE_FAILED", "Fill version response has no java.version.minimum");
  const recommendedFlags = Array.isArray(recommended) ? recommended.filter((f) => typeof f === "string") : [];
  return { ok: true, data: { javaMinimum: minimum, recommendedFlags } };
}

const ADOPTIUM_OS = { win32: "windows", darwin: "mac", linux: "linux" };
const ADOPTIUM_ARCH = { x64: "x64", arm64: "aarch64" };

export async function resolveJavaRuntime(major, platform = process.platform, arch = process.arch) {
  const os = ADOPTIUM_OS[platform];
  const adoptiumArch = ADOPTIUM_ARCH[arch];
  if (!os || !adoptiumArch) return fail("NOT_FOUND", `No Java runtime for ${platform}/${arch}`);
  const first = await fetchAdoptiumJre(major, os, adoptiumArch);
  if (!first.ok && first.code === "NOT_FOUND" && platform === "win32" && adoptiumArch === "aarch64") {
    return fetchAdoptiumJre(major, os, "x64");
  }
  return first;
}

async function fetchAdoptiumJre(major, os2, arch) {
  const query = new URLSearchParams({ os: os2, architecture: arch, image_type: "jre", vendor: "eclipse" });
  const res = await fetchJson(`${ADOPTIUM_BASE}/${major}/hotspot?${query}`);
  if (!res.ok) return res;
  if (!Array.isArray(res.data)) return fail("RESOLVE_FAILED", "Adoptium response is not an array");
  for (const asset of res.data) {
    if (!isRecord(asset) || !isRecord(asset.binary) || !isRecord(asset.binary.package)) continue;
    const pkg = asset.binary.package;
    const { link, checksum, size, name } = pkg;
    if (typeof link !== "string" || typeof name !== "string" || typeof size !== "number") continue;
    if (typeof checksum !== "string" || !SHA256_RE.test(checksum)) continue;
    const archiveType = name.endsWith(".zip") ? "zip" : name.endsWith(".tar.gz") ? "tar.gz" : null;
    if (!archiveType) continue;
    const releaseName = typeof asset.release_name === "string" ? asset.release_name : name;
    return {
      ok: true,
      data: { vendor: "temurin", url: link, sha256: checksum.toLowerCase(), size, name, archiveType, releaseName },
    };
  }
  return fail("NOT_FOUND", `No Java ${major} JRE for ${os2}/${arch}`);
}
const MICROSOFT_JDK_BASE = "https://aka.ms/download-jdk";
const MICROSOFT_OS = { win32: "windows", darwin: "macos", linux: "linux" };
const MICROSOFT_ARCH = { x64: "x64", arm64: "aarch64" };
async function resolveMicrosoftJdk(major, platform = process.platform, arch = process.arch) {
  const os = MICROSOFT_OS[platform];
  const msArch = MICROSOFT_ARCH[arch];
  if (!os || !msArch) return fail("NOT_FOUND", `No Microsoft OpenJDK for ${platform}/${arch}`);
  const ext = os === "windows" ? "zip" : "tar.gz";
  const checksumUrl = `${MICROSOFT_JDK_BASE}/microsoft-jdk-${major}-${os}-${msArch}.${ext}.sha256sum.txt`;
  const res = await fetchText(checksumUrl);
  if (!res.ok) return res;
  const escapedExt = ext.replace(".", "\\.");
  const line = new RegExp(
    `^([a-f0-9]{64})\\s+\\*?(microsoft-jdk-(${major}(?:\\.\\d+)*)-${os}-${msArch}\\.${escapedExt})\\s*$`,
    "im",
  ).exec(res.data);
  if (!line) return fail("NOT_FOUND", `No Microsoft OpenJDK ${major} for ${os}/${msArch}`);
  const [, sha256, name, version] = line;
  return {
    ok: true,
    data: {
      vendor: "microsoft",
      url: `${MICROSOFT_JDK_BASE}/${name}`,
      sha256: sha256.toLowerCase(),
      name,
      archiveType: ext,
      releaseName: `microsoft-jdk-${version}`,
    },
  };
}

export async function resolveViaPlugin(name, mcVersion) {
  const query = new URLSearchParams({
    platform: "PAPER",
    channel: "Release",
    platformVersion: mcVersion,
    limit: "10",
    offset: "0",
  });
  const res = await fetchJson(`${HANGAR_BASE}/${name}/versions?${query}`);
  if (!res.ok) return res;
  if (!isRecord(res.data) || !Array.isArray(res.data.result)) {
    return fail("RESOLVE_FAILED", "Hangar versions response has no result array");
  }
  const candidates2 = res.data.result
    .filter(isRecord)
    .filter((v) => isRecord(v.channel) && v.channel.name === "Release")
    .filter((v) => {
      const paper = isRecord(v.platformDependencies) ? v.platformDependencies.PAPER : undefined;
      return Array.isArray(paper) && paper.includes(mcVersion);
    })
    .sort((a, b) => Date.parse(String(b.createdAt)) - Date.parse(String(a.createdAt)));
  for (const version of candidates2) {
    const paper = isRecord(version.downloads) ? version.downloads.PAPER : undefined;
    if (!isRecord(paper) || !isRecord(paper.fileInfo)) continue;
    const { downloadUrl } = paper;
    const { name: fileName, sizeBytes, sha256Hash } = paper.fileInfo;
    if (typeof downloadUrl !== "string" || typeof fileName !== "string" || typeof sizeBytes !== "number") continue;
    if (typeof sha256Hash !== "string" || !SHA256_RE.test(sha256Hash)) continue;
    return {
      ok: true,
      data: {
        url: downloadUrl,
        sha256: sha256Hash.toLowerCase(),
        size: sizeBytes,
        fileName,
        version: String(version.name),
      },
    };
  }
  return fail("NOT_FOUND", `No ${name} release on Hangar supports Paper ${mcVersion}`);
}

async function sha256File(path2) {
  const hash = createHash("sha256");
  await pipeline(fs.createReadStream(path2), hash);
  return hash.digest("hex");
}

export async function isVerifiedFile(path2, sha256, size) {
  try {
    const info = await stat(path2);
    if (!info.isFile() || (size !== undefined && info.size !== size)) return false;
    return (await sha256File(path2)) === sha256.toLowerCase();
  } catch {
    return false;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const RETRY_AFTER_STATUS = new Set([429, 503]);
let retryDelaysMs = [5000, 15000, 45000];
const MAX_RETRY_AFTER_MS = 120000;
const MAX_TOTAL_RETRY_WAIT_MS = 180000;
function parseRetryAfterMs(header, now = Date.now()) {
  const value = header?.trim();
  if (!value) return null;
  if (/^\d+(\.\d+)?$/.test(value)) {
    const ms = Number(value) * 1000;
    return ms > 0 ? ms : null;
  }
  const date = Date.parse(value);
  if (Number.isNaN(date)) return null;
  return date > now ? date - now : null;
}
const wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
async function fetchRetrying(url, init, onWait) {
  let waited = 0;
  const pause = async (ms, status, attempt) => {
    if (waited + ms > MAX_TOTAL_RETRY_WAIT_MS) return false;
    waited += ms;
    onWait?.({ url, status, waitMs: ms, attempt: attempt + 1 });
    await wait(ms, init.signal);
    return true;
  };
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await net.fetch(url, init);
    } catch (err) {
      if (init.signal?.aborted || attempt >= retryDelaysMs.length) throw err;
      if (!(await pause(retryDelaysMs[attempt], null, attempt))) throw err;
      continue;
    }
    if (!RETRYABLE_STATUS.has(response.status) || attempt >= retryDelaysMs.length) return response;
    const retryAfter = RETRY_AFTER_STATUS.has(response.status)
      ? parseRetryAfterMs(response.headers?.get?.("retry-after"))
      : null;
    const delay = retryAfter !== null ? Math.min(retryAfter, MAX_RETRY_AFTER_MS) : retryDelaysMs[attempt];
    if (waited + delay > MAX_TOTAL_RETRY_WAIT_MS) return response;
    await response.body?.cancel().catch(() => {});
    await pause(delay, response.status, attempt);
  }
}
async function downloadVerified(input) {
  const { url, dest, onProgress, onWait, signal } = input;
  const expected = input.sha256.toLowerCase();
  if (!SHA256_RE.test(expected)) return fail("CHECKSUM_MISMATCH", `Refusing to download ${url} without a valid sha256`);
  if (await isVerifiedFile(dest, expected, input.size)) {
    onProgress?.({ bytesDone: input.size ?? 0, bytesTotal: input.size ?? null });
    return { ok: true, data: { path: dest, reused: true } };
  }
  const part = `${dest}.part`;
  await mkdir(path.dirname(dest), { recursive: true });
  let response;
  try {
    response = await fetchRetrying(url, { headers: { "User-Agent": minecraftUserAgent() }, signal }, onWait);
  } catch (err) {
    return fail("DOWNLOAD_FAILED", `Download of ${url} failed: ${err.message}`);
  }
  if (!response.ok || !response.body) {
    return fail("DOWNLOAD_FAILED", `Download of ${url} returned HTTP ${response.status}`);
  }
  const headerLength = Number(response.headers?.get?.("content-length"));
  const bytesTotal = input.size ?? (Number.isFinite(headerLength) && headerLength > 0 ? headerLength : null);
  const hash = createHash("sha256");
  let bytesDone = 0;
  let lastReport = 0;
  const meter = new Transform({
    transform(chunk, _enc, cb) {
      hash.update(chunk);
      bytesDone += chunk.length;
      const now = Date.now();
      if (onProgress && now - lastReport >= PROGRESS_INTERVAL_MS) {
        lastReport = now;
        onProgress({ bytesDone, bytesTotal });
      }
      cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(response.body), meter, fs.createWriteStream(part));
  } catch (err) {
    await rm(part, { force: true });
    return fail("DOWNLOAD_FAILED", `Download of ${url} failed: ${err.message}`);
  }
  onProgress?.({ bytesDone, bytesTotal });
  if (input.size !== undefined && bytesDone !== input.size) {
    await rm(part, { force: true });
    return fail("DOWNLOAD_FAILED", `Download of ${url} was ${bytesDone} bytes, expected ${input.size}`);
  }
  const actual = hash.digest("hex");
  if (actual !== expected) {
    await rm(part, { force: true });
    return fail("CHECKSUM_MISMATCH", `Checksum mismatch for ${url}: expected ${expected}, got ${actual}`);
  }
  try {
    await rename(part, dest);
  } catch (err) {
    await rm(part, { force: true });
    return fail("DOWNLOAD_FAILED", `Could not move the download into place: ${err.message}`);
  }
  return { ok: true, data: { path: dest, reused: false } };
}

export function downloadToCache(input) {
  const { fileName, ...rest } = input;
  if (!/^[A-Za-z0-9._+-]+$/.test(fileName)) {
    return Promise.resolve(fail("DOWNLOAD_FAILED", `Unsafe cache file name: ${fileName}`));
  }
  return downloadVerified({ ...rest, dest: path.join(minecraftCacheDir(), fileName) });
}

const JAVA_SOURCES = [
  { vendor: "temurin", label: "Adoptium", resolve: resolveJavaRuntime },
  { vendor: "microsoft", label: "Microsoft", resolve: resolveMicrosoftJdk },
];
function javaCacheFileName(asset) {
  if (asset.vendor === "temurin") return asset.name;
  return asset.name.toLowerCase().startsWith(`${asset.vendor}-`) ? asset.name : `${asset.vendor}-${asset.name}`;
}
function javaCacheRecordPath(major, platform, arch) {
  return path.join(minecraftCacheDir(), `java-${major}-${platform}-${arch}.json`);
}
async function cachedJavaArchive(major, platform, arch) {
  try {
    const record = JSON.parse(await readFile(javaCacheRecordPath(major, platform, arch), "utf8"));
    if (!isRecord(record) || !isRecord(record.asset)) return null;
    const asset = record.asset;
    if (
      (asset.vendor !== "temurin" && asset.vendor !== "microsoft") ||
      typeof asset.name !== "string" ||
      typeof asset.sha256 !== "string" ||
      !SHA256_RE.test(asset.sha256) ||
      (asset.archiveType !== "zip" && asset.archiveType !== "tar.gz")
    ) {
      return null;
    }
    const fileName = javaCacheFileName(asset);
    if (!/^[A-Za-z0-9._+-]+$/.test(fileName)) return null;
    const path$1 = path.join(minecraftCacheDir(), fileName);
    return (await isVerifiedFile(path$1, asset.sha256, asset.size)) ? { path: path$1, asset } : null;
  } catch {
    return null;
  }
}

export async function downloadJavaRuntime(major, options = {}) {
  const { platform = process.platform, arch = process.arch, onProgress, onWait, onSource, signal } = options;
  const cached = await cachedJavaArchive(major, platform, arch);
  if (cached) {
    onProgress?.({ bytesDone: cached.asset.size ?? 0, bytesTotal: cached.asset.size ?? null });
    return { ok: true, data: { ...cached, reused: true } };
  }
  const failures = [];
  for (const source of JAVA_SOURCES) {
    const resolved = await source.resolve(major, platform, arch);
    if (!resolved.ok) {
      failures.push({ label: source.label, code: resolved.code, message: resolved.message });
      continue;
    }
    const asset = resolved.data;
    onSource?.(asset);
    const download = await downloadToCache({
      url: asset.url,
      sha256: asset.sha256,
      size: asset.size,
      fileName: javaCacheFileName(asset),
      onProgress,
      onWait,
      signal,
    });
    if (download.ok) {
      await writeFile(javaCacheRecordPath(major, platform, arch), JSON.stringify({ asset }, null, 2)).catch(
        () => undefined,
      );
      return { ok: true, data: { path: download.data.path, asset, reused: download.data.reused } };
    }
    if (signal?.aborted) return download;
    failures.push({ label: source.label, code: download.code, message: download.message });
  }
  const details = failures.map((f) => `${f.label}: ${f.message}`).join("; ");
  if (failures.some((f) => f.code === "CHECKSUM_MISMATCH")) {
    return fail(
      "CHECKSUM_MISMATCH",
      `The Java ${major} download didn't match its published checksum, so nothing was installed. Try again in a few minutes. (${details})`,
    );
  }
  if (failures.length > 0 && failures.every((f) => f.code === "NOT_FOUND")) {
    return fail("NOT_FOUND", `No Java ${major} runtime is published for ${platform}/${arch}. (${details})`);
  }
  return fail(
    "DOWNLOAD_BUSY",
    `The Java download servers are busy right now. Try again in a few minutes. (${details})`,
  );
}

function javaExecutableName(platform = process.platform) {
  return platform === "win32" ? "java.exe" : "java";
}
function locateJavaExecutable(root, platform = process.platform) {
  const exe = javaExecutableName(platform);
  for (const candidate of [path.join(root, "bin", exe), path.join(root, "Contents", "Home", "bin", exe)]) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}
function execPromise(cmd, args, timeout = 10000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout }, (err, stdout, stderr) => {
      if (err) reject(err);
      else resolve({ stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

export async function extractJavaRuntime(archive, destDir, archiveType = archive.endsWith(".zip") ? "zip" : "tar.gz") {
  const staging = `${destDir}.extracting`;
  try {
    await rm(staging, { recursive: true, force: true });
    await mkdir(staging, { recursive: true });
    if (archiveType === "zip") {
      new AdmZip(archive).extractAllTo(staging, true);
    } else {
      await execPromise("tar", ["-xzf", archive, "-C", staging], 120000);
    }
    const entries = (await readdir(staging, { withFileTypes: true })).filter(
      (e) => !e.name.startsWith("._") && e.name !== "__MACOSX" && e.name !== ".DS_Store",
    );
    const root = entries.length === 1 && entries[0].isDirectory() ? path.join(staging, entries[0].name) : staging;
    if (!locateJavaExecutable(root)) {
      return fail("EXTRACT_FAILED", `No ${javaExecutableName()} found in ${archive}`);
    }
    await rm(destDir, { recursive: true, force: true });
    await mkdir(path.dirname(destDir), { recursive: true });
    await rename(root, destDir);
    const javaPath = locateJavaExecutable(destDir);
    if (!javaPath) return fail("EXTRACT_FAILED", `No ${javaExecutableName()} found after extracting ${archive}`);
    if (process.platform !== "win32") await chmod(javaPath, 493);
    return { ok: true, data: { javaPath } };
  } catch (err) {
    return fail("EXTRACT_FAILED", `Could not extract ${archive}: ${err.message}`);
  } finally {
    await rm(staging, { recursive: true, force: true }).catch(() => undefined);
  }
}

function parseJavaMajor(output) {
  const match = output.match(/version "(\d+)(?:\.(\d+))?[^"]*"/);
  if (!match) return null;
  const first = Number.parseInt(match[1], 10);
  if (first === 1 && match[2] !== undefined) return Number.parseInt(match[2], 10);
  return first;
}

export async function probeJava(javaPath) {
  try {
    const { stdout, stderr } = await execPromise(javaPath, ["-version"]);
    return parseJavaMajor(stderr) ?? parseJavaMajor(stdout);
  } catch {
    return null;
  }
}

async function runtimeCandidates(minMajor) {
  const dir2 = minecraftRuntimesDir();
  let names;
  try {
    names = await readdir(dir2);
  } catch {
    return [];
  }
  return names
    .map((name) => ({ name, major: Number(/^java-(\d+)$/.exec(name)?.[1]) }))
    .filter((r) => Number.isInteger(r.major) && r.major >= minMajor)
    .sort((a, b) => b.major - a.major)
    .map((r) => locateJavaExecutable(path.join(dir2, r.name)))
    .filter((p) => p !== null);
}

export async function findUsableJava(minMajor, sources = ["runtime", "JAVA_HOME", "PATH"]) {
  for (const source of sources) {
    const candidates2 =
      source === "runtime"
        ? await runtimeCandidates(minMajor)
        : source === "JAVA_HOME"
          ? process.env.JAVA_HOME
            ? [path.join(process.env.JAVA_HOME, "bin", javaExecutableName())]
            : []
          : [javaExecutableName()];
    for (const path2 of candidates2) {
      const major = await probeJava(path2);
      if (major !== null && major >= minMajor) return { path: path2, major, source };
    }
  }
  return null;
}
