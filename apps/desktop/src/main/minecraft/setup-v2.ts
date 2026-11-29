import path from "node:path";
import { rm, link, copyFile, mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { getFlag } from "../feature-flags";
import { detectMinecraftInstalls } from "./detector";
import {
  probeJava,
  findUsableJava,
  downloadJavaRuntime,
  extractJavaRuntime,
  minecraftRuntimesDir,
  resolvePaperBuild,
  isVerifiedFile,
  downloadToCache,
  resolveViaPlugin,
  resolvePaperVersionInfo,
  resolveJavaRuntime,
} from "./downloads";
import { getDefaultLocationInfo } from "./location";
import {
  getServerState,
  installPlugin,
  getServerConfig,
  setServerConfig,
  removeRecordedFiles,
  isV2Config,
  setWorldBusy,
} from "./server-manager";
import {
  escapePropertyValue,
  findFreePort,
  generateRconPassword,
  buildServerPropertiesV2,
} from "./server-properties-v2";
import { setServerProperty } from "./server-properties";
import { ensureServerEntry } from "./servers-dat";
import {
  hasPristineMap,
  worldExists,
  copyMapIntoWorld,
  writeLevelName,
  backupWorlds,
  readLevelName,
  deleteWorld,
} from "./world";
import { hashFile } from "@hms/mod-engines";

function setupSteps(game) {
  return ["java", "server", "plugin", ...(game.map ? ["map"] : []), "via", "serversDat"];
}
const VIA_PLUGINS = ["ViaVersion", "ViaBackwards"];
const DEFAULT_RCON_PORT = 25575;
const SERVER_PORT = 25565;
const USERNAME_RE = /^[A-Za-z0-9_]{1,16}$/;
const runs = new Map();
let listener = null;

export function setSetupProgressListener(fn) {
  listener = fn;
}

function snapshot(progress) {
  return structuredClone(progress);
}
function emit(progress) {
  listener?.(snapshot(progress));
}

export function getSetupProgress(gameId) {
  const run = runs.get(gameId);
  return run ? snapshot(run) : null;
}

function isInFlight(gameId) {
  const run = runs.get(gameId);
  return Boolean(run && !run.done);
}
function serverDisplayName(gameName) {
  return `HMS · ${gameName}`;
}
class StepError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
function unwrap(result) {
  if (result.ok) return result.data;
  throw new StepError(result.code, result.message);
}
class ProgressReporter {
  constructor(progress) {
    this.progress = progress;
  }
  /** The retry countdown in progress, if any: which step and the ticking timer. */
  waitState = null;
  step(key) {
    const step = this.progress.steps.find((s) => s.key === key);
    if (!step) throw new Error(`Unknown setup step ${key}`);
    return step;
  }
  /** End a retry countdown (the download resumed, or the step moved on). */
  endWait() {
    if (!this.waitState) return;
    clearInterval(this.waitState.timer);
    this.step(this.waitState.key).busyRetryInSeconds = undefined;
    this.waitState = null;
  }
  active(key, detail) {
    this.endWait();
    const step = this.step(key);
    step.state = "active";
    step.detail = detail;
    emit(this.progress);
  }
  bytes(key, bytesDone, bytesTotal) {
    this.endWait();
    const step = this.step(key);
    step.bytesDone = bytesDone;
    if (bytesTotal !== null) step.bytesTotal = bytesTotal;
    emit(this.progress);
  }
  /**
   * A download host is busy and we wait `waitMs` before retrying: publish a seconds countdown
   * (`busyRetryInSeconds`, worded and localized by the renderer) instead of a frozen byte bar. The byte
   * counts are cleared for the wait and come back with the next `bytes` call.
   */
  waiting(key, waitMs) {
    this.endWait();
    const step = this.step(key);
    const until = Date.now() + waitMs;
    const tick = () => {
      step.busyRetryInSeconds = Math.max(1, Math.ceil((until - Date.now()) / 1000));
      emit(this.progress);
    };
    step.bytesDone = undefined;
    step.bytesTotal = undefined;
    const timer = setInterval(() => {
      if (Date.now() >= until) clearInterval(timer);
      else tick();
    }, 1000);
    timer.unref?.();
    this.waitState = { key, timer };
    tick();
  }
  finish(key, state, detail) {
    this.endWait();
    const step = this.step(key);
    step.state = state;
    step.detail = detail;
    emit(this.progress);
  }
  fail(code, message) {
    this.endWait();
    const active = this.progress.steps.find((s) => s.state === "active");
    if (active) {
      active.state = "error";
      active.detail = message;
    }
    this.progress.error = { code, message };
    this.progress.done = true;
    emit(this.progress);
  }
  complete() {
    this.progress.done = true;
    emit(this.progress);
  }
}
function newProgress(gameId, kind, steps) {
  return {
    gameId,
    kind,
    steps: steps.map((key) => ({ key, state: "waiting" })),
    done: false,
    error: null,
    startedAt: Date.now(),
  };
}
function flagOff() {
  return {
    ok: false,
    code: "FLAG_OFF",
    message: "The new Minecraft server setup isn't enabled for this account yet.",
  };
}
function isServerActive(gameId) {
  const status = getServerState(gameId).status;
  return status === "running" || status === "starting" || status === "stopping";
}
function launch(game, kind, work) {
  const gameId = game.id;
  const progress = newProgress(gameId, kind, setupSteps(game));
  runs.set(gameId, progress);
  const reporter = new ProgressReporter(progress);
  emit(progress);
  void work(reporter).then(
    () => reporter.complete(),
    (err) => {
      const code = err instanceof StepError ? err.code : "SETUP_FAILED";
      reporter.fail(code, err instanceof Error ? err.message : String(err));
    },
  );
  return { ok: true, data: snapshot(progress) };
}
async function stepJava(reporter, choice, javaMinimum) {
  reporter.active("java", `Java ${javaMinimum}`);
  if (choice.kind === "manual") {
    const major = await probeJava(choice.path);
    if (major === null) throw new StepError("JAVA_NOT_FOUND", `No Java runs at ${choice.path}`);
    if (major < javaMinimum) {
      throw new StepError("WRONG_JAVA", `That Java is version ${major}; this server needs Java ${javaMinimum}.`);
    }
    reporter.finish("java", "done", `Java ${major}`);
    return { javaPath: choice.path, javaSource: "manual" };
  }
  if (choice.kind === "system") {
    const found = await findUsableJava(javaMinimum, ["JAVA_HOME", "PATH"]);
    if (!found) throw new StepError("JAVA_NOT_FOUND", `No Java ${javaMinimum} or newer found on this PC.`);
    reporter.finish("java", "done", `Java ${found.major}`);
    return { javaPath: found.path, javaSource: "system" };
  }
  const existing = await findUsableJava(javaMinimum, ["runtime"]);
  if (existing) {
    reporter.finish("java", "done", `Java ${existing.major}`);
    return { javaPath: existing.path, javaSource: "runtime" };
  }
  const { path: archivePath, asset } = unwrap(
    await downloadJavaRuntime(javaMinimum, {
      onSource: (a) => reporter.bytes("java", 0, a.size ?? null),
      onProgress: (p) => reporter.bytes("java", p.bytesDone, p.bytesTotal),
      onWait: (w) => reporter.waiting("java", w.waitMs),
    }),
  );
  const { javaPath } = unwrap(
    await extractJavaRuntime(archivePath, path.join(minecraftRuntimesDir(), `java-${javaMinimum}`), asset.archiveType),
  );
  reporter.finish("java", "done", asset.releaseName);
  return { javaPath, javaSource: "runtime" };
}
async function placeFromCache(cached, dest) {
  await rm(dest, { force: true });
  try {
    await link(cached, dest);
  } catch {
    await copyFile(cached, dest);
  }
}
async function stepServerJar(reporter, serverDir, serverVersion) {
  reporter.active("server", `Paper ${serverVersion}`);
  const build = unwrap(await resolvePaperBuild(serverVersion));
  reporter.bytes("server", 0, build.size);
  const dest = path.join(serverDir, build.name);
  const preexisted = await isVerifiedFile(dest, build.sha256, build.size);
  if (!preexisted) {
    const cached = unwrap(
      await downloadToCache({
        url: build.url,
        sha256: build.sha256,
        size: build.size,
        fileName: build.name,
        onProgress: (p) => reporter.bytes("server", p.bytesDone, p.bytesTotal),
        onWait: (w) => reporter.waiting("server", w.waitMs),
      }),
    );
    await mkdir(serverDir, { recursive: true });
    await placeFromCache(cached.path, dest);
  } else {
    reporter.bytes("server", build.size, build.size);
  }
  return { serverJar: build.name, paperBuild: build.build, preexisted };
}
async function stepPlugin(reporter, game) {
  if (!game.modFileUrl) {
    reporter.finish("plugin", "skipped", "No game mode published yet");
    return;
  }
  reporter.active("plugin", game.modVersion);
  unwrap(await installPlugin(game.id, game.modFileUrl, game.modVersion));
  reporter.finish("plugin", "done", game.modVersion);
}
async function stepMap(reporter, game) {
  if (!game.map) return;
  if (!game.modFileUrl) {
    reporter.finish("map", "skipped", "No game mode published yet");
    return;
  }
  reporter.active("map");
  const config = getServerConfig(game.id);
  if (!config) throw new StepError("NO_SERVER", "The server config disappeared during setup");
  const { serverDir } = config;
  if (!config.pack?.hasMap || !(await hasPristineMap(serverDir))) {
    throw new StepError("MAP_MISSING", `The ${game.name} download doesn't include its map yet. Try again later.`);
  }
  const { levelName, mapVersion } = config.pack;
  const placed = !(await worldExists(serverDir, levelName));
  if (placed) await copyMapIntoWorld(serverDir, levelName);
  await writeLevelName(serverDir, levelName);
  if (placed) {
    const latest = getServerConfig(game.id) ?? config;
    latest.installedMapVersion = mapVersion;
    latest.dismissedMapVersion = undefined;
    setServerConfig(game.id, latest);
  }
  reporter.finish("map", "done", placed ? "Map installed" : "Kept your existing world");
}
async function stepVia(reporter, gameId, serverVersion) {
  reporter.active("via");
  const assets = await Promise.all(
    VIA_PLUGINS.map(async (name) => unwrap(await resolveViaPlugin(name, serverVersion))),
  );
  const total = assets.reduce((sum, a) => sum + a.size, 0);
  reporter.bytes("via", 0, total);
  const config = getServerConfig(gameId);
  if (!config) throw new StepError("NO_SERVER", "The server config disappeared during setup");
  removeRecordedFiles(config.serverDir, config.viaFiles ?? [], config.viaFileHashes);
  const pluginsDir = path.join(config.serverDir, "plugins");
  await mkdir(pluginsDir, { recursive: true });
  const files = [];
  const hashes = {};
  let finishedBytes = 0;
  for (const asset of assets) {
    const cached = unwrap(
      await downloadToCache({
        url: asset.url,
        sha256: asset.sha256,
        size: asset.size,
        fileName: asset.fileName,
        onProgress: (p) => reporter.bytes("via", finishedBytes + p.bytesDone, total),
        onWait: (w) => reporter.waiting("via", w.waitMs),
      }),
    );
    finishedBytes += asset.size;
    await placeFromCache(cached.path, path.join(pluginsDir, asset.fileName));
    const rel = `plugins/${asset.fileName}`;
    files.push(rel);
    const sha = hashFile(path.join(pluginsDir, asset.fileName));
    if (sha) hashes[rel] = sha;
  }
  const latest = getServerConfig(gameId) ?? config;
  latest.viaFiles = files;
  latest.viaFileHashes = hashes;
  setServerConfig(gameId, latest);
  reporter.finish("via", "done", assets.map((a) => `${a.fileName}`).join(", "));
}
async function stepServersDat(reporter, game) {
  reporter.active("serversDat");
  const installs = await detectMinecraftInstalls().catch(() => []);
  const vanilla = installs.find((i) => i.launcher === "vanilla");
  if (!vanilla) {
    reporter.finish("serversDat", "skipped", "No Minecraft launcher folder found");
    return;
  }
  const result = await ensureServerEntry(vanilla.path, {
    name: serverDisplayName(game.name),
    ip: `localhost:${SERVER_PORT}`,
  });
  if (!result.ok) reporter.finish("serversDat", "skipped", result.message);
  else reporter.finish("serversDat", "done", result.data.added ? "Added" : "Already listed");
}
async function rewriteRconProperties(serverDir, rconPort, rconPassword) {
  const path$1 = path.join(serverDir, "server.properties");
  let existing = "";
  try {
    existing = await readFile(path$1, "utf-8");
  } catch {}
  let next = existing;
  for (const [key, value] of [
    ["server-ip", "127.0.0.1"],
    ["enable-rcon", "true"],
    ["rcon.port", String(rconPort)],
    ["rcon.password", escapePropertyValue(rconPassword)],
  ]) {
    next = setServerProperty(next, key, value);
  }
  if (!next.endsWith("\n")) next += "\n";
  await writeFile(path$1, next);
}
function normalizeAdmin(admin) {
  if (admin?.mode === "username") {
    const username = admin.username?.trim();
    if (!username || !USERNAME_RE.test(username)) {
      throw new StepError("INVALID_USERNAME", "Enter a Minecraft username (letters, numbers, _).");
    }
    return { mode: "username", username };
  }
  return { mode: admin?.mode ?? "first-join" };
}
async function runSharedSteps(reporter, game, javaChoice, beforePlugin) {
  const config = getServerConfig(game.id);
  if (!config) throw new StepError("NO_SERVER", "No server configured");
  const info = unwrap(await resolvePaperVersionInfo(game.serverVersion));
  const java = await stepJava(reporter, javaChoice, info.javaMinimum);
  const jar = await stepServerJar(reporter, config.serverDir, game.serverVersion);
  await beforePlugin(jar, java, info.recommendedFlags);
  reporter.finish("server", "done", `Paper ${game.serverVersion} #${jar.paperBuild}`);
  await stepPlugin(reporter, game);
  await stepMap(reporter, game);
  await stepVia(reporter, game.id, game.serverVersion);
  await stepServersDat(reporter, game);
}

export async function setupServerV2(input, game) {
  if (getFlag("minecraft.local-server-v2") !== true) return flagOff();
  const { gameId } = input;
  const inFlight = runs.get(gameId);
  if (inFlight && !inFlight.done) return { ok: true, data: snapshot(inFlight) };
  const prior = getServerConfig(gameId);
  if (prior && !isV2Config(prior)) {
    return {
      ok: false,
      code: "LEGACY_SERVER",
      message: "This game already has a server. Update it to the new version instead.",
    };
  }
  if (isServerActive(gameId)) {
    return { ok: false, code: "SERVER_RUNNING", message: "Stop the server before setting it up again." };
  }
  let admin;
  try {
    admin = normalizeAdmin(input.admin);
  } catch (err) {
    return { ok: false, code: err.code, message: err.message };
  }
  const location = await getDefaultLocationInfo(game.name);
  const serverDir = input.targetDir ?? prior?.serverDir ?? location.recommendedPath;
  const ramGb = input.ramGb ?? prior?.ramGb ?? location.recommendedRamGb;
  return launch(game, "setup", async (reporter) => {
    await mkdir(serverDir, { recursive: true });
    const base = {
      ...(prior ?? {}),
      serverDir,
      serverJar: prior?.serverJar ?? "",
      pluginInstalled: prior?.pluginInstalled ?? false,
      pluginVersion: prior?.pluginVersion ?? null,
      pluginFiles: prior?.pluginFiles ?? [],
      eulaAccepted: prior?.eulaAccepted ?? false,
      ramGb,
      maxPlayers: 2,
      adminAssigned: prior?.adminAssigned ?? false,
      javaPath: prior?.javaPath ?? null,
      installJava: false,
      stack: "v2",
      serverVersion: game.serverVersion,
      admin,
    };
    setServerConfig(gameId, base);
    await runSharedSteps(reporter, game, input.java, async (jar, java, jvmFlags) => {
      const rconPort = prior?.rconPort ?? (await findFreePort(DEFAULT_RCON_PORT));
      const rconPassword = prior?.rconPassword ?? generateRconPassword();
      const propsPath = path.join(serverDir, "server.properties");
      const propsExist = await stat(propsPath).then(
        () => true,
        () => false,
      );
      if (propsExist) {
        await rewriteRconProperties(serverDir, rconPort, rconPassword);
      } else {
        await writeFile(
          propsPath,
          buildServerPropertiesV2({ motd: serverDisplayName(game.name), rconPort, rconPassword }),
        );
      }
      if (input.acceptEula) await writeFile(path.join(serverDir, "eula.txt"), "eula=true\n");
      const config = getServerConfig(gameId) ?? base;
      config.serverJar = jar.serverJar;
      config.paperBuild = jar.paperBuild;
      config.paperJarManaged = !jar.preexisted || prior?.paperJarManaged === true;
      config.jvmFlags = jvmFlags;
      config.javaPath = java.javaPath;
      config.javaSource = java.javaSource;
      config.rconPort = rconPort;
      config.rconPassword = rconPassword;
      config.eulaAccepted = config.eulaAccepted || input.acceptEula;
      setServerConfig(gameId, config);
    });
  });
}

export async function migrateServerToV2(game) {
  if (getFlag("minecraft.local-server-v2") !== true) return flagOff();
  const gameId = game.id;
  if (isInFlight(gameId)) return { ok: true, data: getSetupProgress(gameId) };
  const prior = getServerConfig(gameId);
  if (!prior) return { ok: false, code: "NO_SERVER", message: "No server configured" };
  if (isV2Config(prior)) return { ok: false, code: "ALREADY_V2", message: "This server is already up to date." };
  if (isServerActive(gameId)) {
    return { ok: false, code: "SERVER_RUNNING", message: "Stop the server before updating it." };
  }
  return launch(game, "migrate", async (reporter) => {
    const { serverDir } = prior;
    try {
      await backupWorlds(serverDir);
    } catch (err) {
      throw new StepError("BACKUP_FAILED", `Could not back up the world: ${err.message}`);
    }
    const legacyJar = prior.serverJar;
    const legacyJarManaged = prior.paperJarManaged === true;
    await runSharedSteps(reporter, game, { kind: "auto" }, async (jar, java, jvmFlags) => {
      const rconPort = await findFreePort(DEFAULT_RCON_PORT);
      const rconPassword = generateRconPassword();
      await rewriteRconProperties(serverDir, rconPort, rconPassword);
      if (legacyJarManaged && legacyJar && legacyJar !== jar.serverJar) {
        await rm(path.join(serverDir, legacyJar), { force: true });
      }
      const config = getServerConfig(gameId) ?? prior;
      config.serverJar = jar.serverJar;
      config.paperBuild = jar.paperBuild;
      config.paperJarManaged = !jar.preexisted || legacyJarManaged;
      config.jvmFlags = jvmFlags;
      config.javaPath = java.javaPath;
      config.javaSource = java.javaSource;
      config.installJava = false;
      config.rconPort = rconPort;
      config.rconPassword = rconPassword;
      config.serverVersion = game.serverVersion;
      config.admin = config.admin ?? { mode: "first-join" };
      config.stack = "v2";
      setServerConfig(gameId, config);
    });
  });
}

async function sizeOr(promise, pick) {
  try {
    const res = await promise;
    return res.ok ? (pick(res.data) ?? null) : null;
  } catch {
    return null;
  }
}

export async function getSetupPlan(game) {
  const v = game.serverVersion;
  const [location, installs, versionInfo, paperSize, viaSizes] = await Promise.all([
    getDefaultLocationInfo(game.name),
    detectMinecraftInstalls().catch(() => []),
    resolvePaperVersionInfo(v).catch(() => null),
    sizeOr(resolvePaperBuild(v), (b) => b.size),
    Promise.all(VIA_PLUGINS.map((name) => sizeOr(resolveViaPlugin(name, v), (a) => a.size))),
  ]);
  const javaMinimum = versionInfo?.ok ? versionInfo.data.javaMinimum : null;
  const [javaFound, runtimeFound, javaSize] = javaMinimum
    ? await Promise.all([
        findUsableJava(javaMinimum, ["JAVA_HOME", "PATH"]),
        findUsableJava(javaMinimum, ["runtime"]),
        sizeOr(resolveJavaRuntime(javaMinimum), (a) => a.size),
      ])
    : [null, null, null];
  const minecraftDirFound = installs.some((i) => i.launcher === "vanilla");
  const viaTotal = viaSizes.every((s) => s !== null) ? viaSizes.reduce((a, b) => (a ?? 0) + (b ?? 0), 0) : null;
  const items = [
    {
      key: "java",
      label: javaMinimum ? `Java ${javaMinimum}` : "Java",
      sizeBytes: runtimeFound ? 0 : javaSize,
      ...(runtimeFound ? { note: "Already downloaded" } : {}),
    },
    { key: "server", label: `Minecraft server ${v}`, sizeBytes: paperSize },
    {
      key: "plugin",
      label: `${game.name} game mode`,
      sizeBytes: null,
      ...(game.modFileUrl ? {} : { note: "Not published yet" }),
    },
    ...(game.map
      ? [
          {
            key: "map",
            label: `${game.name} map`,
            sizeBytes: null,
            ...(game.modFileUrl ? {} : { note: "Not published yet" }),
          },
        ]
      : []),
    { key: "via", label: "Any-version support", sizeBytes: viaTotal },
    {
      key: "serversDat",
      label: "Add to your Minecraft server list",
      sizeBytes: null,
      ...(minecraftDirFound ? {} : { note: "Minecraft launcher folder not found" }),
    },
  ];
  return {
    gameId: game.id,
    serverVersion: v,
    items,
    javaFound: javaFound ? { version: String(javaFound.major), path: javaFound.path } : null,
    recommendedRamGb: location.recommendedRamGb,
    systemRamGb: location.systemRamGb,
    defaultDir: location.recommendedPath,
    minecraftDirFound,
  };
}

const worldOps = new Set();
async function withIdleServer(gameId, work) {
  const config = getServerConfig(gameId);
  if (!config) return { ok: false, code: "NO_SERVER", message: "No server configured" };
  if (isServerActive(gameId)) return { ok: false, code: "SERVER_RUNNING", message: "Stop the server first." };
  if (isInFlight(gameId)) return { ok: false, code: "SETUP_RUNNING", message: "Wait for the server setup to finish." };
  if (worldOps.has(gameId)) return { ok: false, code: "WORLD_BUSY", message: "Another world change is still running." };
  worldOps.add(gameId);
  setWorldBusy(gameId, true);
  try {
    return { ok: true, data: await work(config) };
  } catch (err) {
    return {
      ok: false,
      code: err instanceof StepError ? err.code : "WORLD_ACTION_FAILED",
      message: err instanceof Error ? err.message : String(err),
    };
  } finally {
    worldOps.delete(gameId);
    setWorldBusy(gameId, false);
  }
}
async function backupOrThrow(serverDir, levelName) {
  try {
    return await backupWorlds(serverDir, levelName);
  } catch (err) {
    throw new StepError("BACKUP_FAILED", `Could not back up the world, so nothing was changed: ${err.message}`);
  }
}

export function backupWorldNow(gameId) {
  return withIdleServer(gameId, async (config) => ({
    backupPath: await backupOrThrow(config.serverDir, await readLevelName(config.serverDir)),
  }));
}

export function resetWorld(gameId) {
  return withIdleServer(gameId, async (config) => {
    if (config.pack?.hasMap) {
      throw new StepError("MAP_GAME", "This game has its own map. Use Reinstall map instead.");
    }
    const levelName = await readLevelName(config.serverDir);
    const backupPath = await backupOrThrow(config.serverDir, levelName);
    await deleteWorld(config.serverDir, levelName);
    return { backupPath };
  });
}

export function reinstallMap(gameId) {
  return withIdleServer(gameId, async (config) => {
    const { serverDir } = config;
    if (!config.pack?.hasMap || !(await hasPristineMap(serverDir))) {
      throw new StepError("MAP_MISSING", "The map isn't downloaded. Reinstall the game mode first.");
    }
    const { levelName, mapVersion } = config.pack;
    const backupPath = await backupOrThrow(serverDir, levelName);
    await deleteWorld(serverDir, levelName);
    await copyMapIntoWorld(serverDir, levelName);
    await writeLevelName(serverDir, levelName);
    const latest = getServerConfig(gameId) ?? config;
    latest.installedMapVersion = mapVersion;
    latest.dismissedMapVersion = undefined;
    setServerConfig(gameId, latest);
    return { backupPath };
  });
}

export function dismissMapUpdate(gameId) {
  const config = getServerConfig(gameId);
  if (!config) return { ok: false, code: "NO_SERVER", message: "No server configured" };
  if (config.pack?.mapVersion !== undefined) config.dismissedMapVersion = config.pack.mapVersion;
  setServerConfig(gameId, config);
  return { ok: true, data: config };
}
