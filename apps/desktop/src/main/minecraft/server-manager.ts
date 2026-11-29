import path from "node:path";
import fs from "node:fs";
import { app, net, shell, dialog } from "electron";
import { execFile, spawn } from "node:child_process";
import { readdir, mkdir, rm } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import AdmZip from "adm-zip";
import { GAME_META } from "../../shared/game-connection-types";
import { classifyServerLog } from "./error-classifier";
import {
  isZipUrl,
  readPack,
  extractOverlay,
  isPackPluginEntry,
  writePristineMap,
  PRISTINE_MAP_DIR,
} from "./plugin-package";
import { RconClient } from "./rcon";
import { packPropertyValues, applyPackProperties } from "./server-properties-v2";
import { buildServerProperties, setServerProperty } from "./server-properties";
import { createHash } from "node:crypto";
import {
  checksumMismatchError,
  hashFile,
  pruneEmptyDirs,
  hashFileAsync,
  resolveModDownloadUrl,
  splitExpectedSha256,
} from "@hms/mod-engines";

const PAPER_JAR_SHA256 = "ab9bb1afc3cea6978a0c03ce8448aa654fe8a9c4dddf341e7cbda1b0edaa73f5";
const PAPER_JAR_URL = `https://fill-data.papermc.io/v1/objects/${PAPER_JAR_SHA256}/paper-1.21-130.jar`;
const PAPER_JAR_NAME = "paper-1.21-130.jar";
const GRACEFUL_STOP_TIMEOUT_MS = 60000;
const MAX_LOG_LINES = 500;
const LIVENESS_INTERVAL_MS = 5000;
const CONFIG_FILE = "mc-server-configs.json";
function extractVersionFromJar(filename) {
  const match = filename.match(/(\d+\.\d+(?:\.\d+)?)\.jar$/i);
  return match?.[1] ?? null;
}
function detectPluginFromConfig(prior) {
  if (prior?.pluginInstalled) {
    return { installed: true, version: prior.pluginVersion, files: prior.pluginFiles ?? [] };
  }
  return { installed: false, version: null, files: [] };
}
function removeRecordedPluginFiles(config) {
  return removeRecordedFiles(config.serverDir, config.pluginFiles ?? [], config.pluginFileHashes);
}

export function removeRecordedFiles(serverDir, files, hashes) {
  const root = path.resolve(serverDir);
  const removed = [];
  const touchedDirs = new Set();
  for (const rel of files) {
    const abs = path.resolve(root, rel);
    if (abs === root || !abs.startsWith(root + path.sep)) continue;
    if (!fs.existsSync(abs)) continue;
    const recordedHash = hashes?.[rel];
    if (recordedHash && hashFile(abs) !== recordedHash) continue;
    try {
      fs.unlinkSync(abs);
      removed.push(rel);
      touchedDirs.add(path.dirname(abs));
    } catch {}
  }
  for (const dir2 of touchedDirs) {
    pruneEmptyDirs(path.join(root, "plugins"), dir2);
    pruneEmptyDirs(path.join(root, "config"), dir2);
  }
  return removed;
}

function configPath() {
  return path.join(app.getPath("userData"), CONFIG_FILE);
}
let configCache = null;
let configCachePath = null;
function loadAllConfigs() {
  const path2 = configPath();
  if (configCache && configCachePath === path2) return configCache;
  let loaded;
  try {
    loaded = JSON.parse(fs.readFileSync(path2, "utf-8"));
  } catch {
    loaded = {};
  }
  configCache = loaded;
  configCachePath = path2;
  return loaded;
}
function saveAllConfigs(configs) {
  configCache = configs;
  configCachePath = configPath();
  fs.writeFileSync(configPath(), JSON.stringify(configs, null, 2));
}

export function getServerConfig(gameId) {
  const config = loadAllConfigs()[gameId];
  if (!config) return null;
  if (typeof config.maxPlayers !== "number") config.maxPlayers = 10;
  return config;
}

export function setServerConfig(gameId, config) {
  const all = loadAllConfigs();
  all[gameId] = config;
  saveAllConfigs(all);
}

function redactMcConfig(config) {
  if (!config) return null;
  const { rconPassword: _secret, ...rest } = config;
  return rest;
}

export function redactMcResult(result) {
  if (!result.ok || !result.data || typeof result.data !== "object") return result;
  const data = result.data;
  if ("serverDir" in data) return { ok: true, data: redactMcConfig(data) };
  if ("config" in data && data.config && typeof data.config === "object") {
    return { ok: true, data: { ...data, config: redactMcConfig(data.config) } };
  }
  return result;
}

export function isV2Config(config) {
  return config?.stack === "v2";
}

function adminModeOf(config) {
  return config.admin ?? { mode: "first-join" };
}
const processes = new Map();
const lastIssues = new Map();
let appQuitting = false;
const worldBusy = new Set();

export function setWorldBusy(gameId, busy) {
  if (busy) worldBusy.add(gameId);
  else worldBusy.delete(gameId);
}

function getProcess(gameId) {
  return processes.get(gameId) ?? null;
}

export function stopAllServers() {
  appQuitting = true;
  for (const sp of processes.values()) {
    teardownRcon(sp);
    try {
      sp.proc.kill("SIGKILL");
    } catch {}
  }
  processes.clear();
}

export async function stopAllServersGracefully(timeoutMs = 20000) {
  appQuitting = true;
  const running = [...processes.entries()];
  if (running.length === 0) return;
  await Promise.all(
    running.map(([gameId, sp]) => {
      beginGracefulStop(gameId, sp, "[server-manager] App is quitting, stopping server...");
      return waitForExit(sp, timeoutMs);
    }),
  );
  stopAllServers();
}

function waitForExit(sp, timeoutMs) {
  if (sp.proc.exitCode !== null || sp.proc.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolve2) => {
    const timer = setTimeout(() => {
      sp.proc.off("close", onClose);
      resolve2(false);
    }, timeoutMs);
    const onClose = () => {
      clearTimeout(timer);
      resolve2(true);
    };
    sp.proc.once("close", onClose);
  });
}
function stopOverStdin(sp) {
  if (sp.proc.stdin?.writable) {
    sp.proc.stdin.write("save-all\n");
    sp.proc.stdin.write("stop\n");
  }
}
function beginGracefulStop(gameId, sp, logLine) {
  if (sp.status === "stopping") return;
  sp.status = "stopping";
  appendLog(sp, logLine);
  stopLiveness(sp);
  const rcon = sp.rcon;
  if (rcon?.connected) {
    rcon
      .send("save-all")
      .then(() => rcon.send("stop"))
      .catch(() => {
        if (sp.proc.exitCode === null && sp.proc.signalCode === null) stopOverStdin(sp);
      });
  } else {
    stopOverStdin(sp);
  }
  const timer = setTimeout(() => {
    if (processes.get(gameId) !== sp) return;
    appendLog(sp, "[server-manager] Server did not stop in time, force killing...");
    sp.proc.kill("SIGKILL");
  }, GRACEFUL_STOP_TIMEOUT_MS);
  timer.unref?.();
  sp.proc.once("close", () => clearTimeout(timer));
}
const ANSI_SGR_RE = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
function cleanLogLine(raw) {
  return raw.replace(ANSI_SGR_RE, "").replace(/\r$/, "");
}
function appendLog(sp, line) {
  sp.logs.push(line);
  if (sp.logs.length > MAX_LOG_LINES) {
    sp.logs = sp.logs.slice(-MAX_LOG_LINES);
  }
}
function execPromise(cmd, args, opts) {
  return new Promise((resolve2, reject) => {
    execFile(cmd, args, { timeout: opts?.timeout ?? 10000 }, (err, stdout, stderr) => {
      if (err) reject(err);
      else resolve2({ stdout, stderr });
    });
  });
}
function parseJavaVersion(output) {
  const match = output.match(/version "(\d+[\d._-]*)"/);
  return match?.[1] ?? null;
}
function isJava21Plus(version) {
  const major = Number.parseInt(version.split(/[._-]/)[0], 10);
  return major >= 21;
}
async function tryJavaAt(javaPath) {
  try {
    const { stderr } = await execPromise(javaPath, ["-version"]);
    const version = parseJavaVersion(stderr);
    if (version && isJava21Plus(version)) {
      return { path: javaPath, version };
    }
  } catch {}
  return null;
}

export async function detectJava() {
  if (process.env.JAVA_HOME) {
    const javaHome = path.join(process.env.JAVA_HOME, "bin", process.platform === "win32" ? "java.exe" : "java");
    const result = await tryJavaAt(javaHome);
    if (result) return { installed: true, path: result.path, version: result.version };
  }
  const systemJava = process.platform === "win32" ? "java.exe" : "java";
  const sysResult = await tryJavaAt(systemJava);
  if (sysResult) return { installed: true, path: sysResult.path, version: sysResult.version };
  const candidates2 = [];
  if (process.platform === "win32") {
    for (const pf of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"]]) {
      if (pf) candidates2.push(path.join(pf, "BellSoft", "LibericaJDK-21", "bin", "java.exe"));
    }
    try {
      const pfDir = process.env.ProgramFiles;
      if (pfDir) {
        const bellsoftDir = path.join(pfDir, "BellSoft");
        if (fs.existsSync(bellsoftDir)) {
          const entries = await readdir(bellsoftDir);
          for (const entry of entries) {
            if (entry.toLowerCase().startsWith("libericajdk-21")) {
              candidates2.push(path.join(bellsoftDir, entry, "bin", "java.exe"));
            }
          }
        }
      }
    } catch {}
  } else if (process.platform === "darwin") {
    try {
      const jvmDir = "/Library/Java/JavaVirtualMachines";
      if (fs.existsSync(jvmDir)) {
        const entries = await readdir(jvmDir);
        for (const entry of entries) {
          if (entry.toLowerCase().includes("liberica") && entry.includes("21")) {
            candidates2.push(path.join(jvmDir, entry, "Contents", "Home", "bin", "java"));
          }
        }
      }
    } catch {}
  } else {
    try {
      const jvmDir = "/usr/lib/jvm";
      if (fs.existsSync(jvmDir)) {
        const entries = await readdir(jvmDir);
        for (const entry of entries) {
          if (entry.includes("bellsoft") && entry.includes("21")) {
            candidates2.push(path.join(jvmDir, entry, "bin", "java"));
          }
        }
      }
    } catch {}
    const userLocal = path.join(app.getPath("userData"), "liberica-jdk-21", "bin", "java");
    candidates2.push(userLocal);
  }
  for (const candidate of candidates2) {
    const result = await tryJavaAt(candidate);
    if (result) return { installed: true, path: result.path, version: result.version };
  }
  return { installed: false, path: null, version: null };
}

function getLibericaDownloadUrl() {
  const base = "https://github.com/bell-sw/Liberica/releases/download/21.0.10+10/bellsoft-jdk21.0.10+10";
  switch (process.platform) {
    case "win32":
      return process.arch === "arm64"
        ? { url: `${base}-windows-aarch64.msi`, ext: "msi" }
        : { url: `${base}-windows-amd64.msi`, ext: "msi" };
    case "darwin":
      return process.arch === "arm64"
        ? { url: `${base}-macos-aarch64.pkg`, ext: "pkg" }
        : { url: `${base}-macos-amd64.pkg`, ext: "pkg" };
    default:
      return process.arch === "arm64"
        ? { url: `${base}-linux-aarch64.tar.gz`, ext: "tar.gz" }
        : { url: `${base}-linux-amd64.tar.gz`, ext: "tar.gz" };
  }
}

export async function installJava() {
  try {
    const { url, ext } = getLibericaDownloadUrl();
    const tmpDir = app.getPath("temp");
    const installerPath = path.join(tmpDir, `liberica-jdk-21.${ext}`);
    const response = await net.fetch(url);
    if (!response.ok || !response.body) {
      return {
        ok: false,
        code: "DOWNLOAD_FAILED",
        message: `Failed to download Liberica JDK: HTTP ${response.status}`,
      };
    }
    const nodeStream = Readable.fromWeb(response.body);
    await pipeline(nodeStream, fs.createWriteStream(installerPath));
    if (process.platform === "win32") {
      await execPromise(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          `Start-Process -FilePath 'msiexec' -ArgumentList '/i "${installerPath}" /passive /norestart' -Verb RunAs -Wait`,
        ],
        { timeout: 300000 },
      );
    } else if (process.platform === "darwin") {
      await execPromise(
        "osascript",
        ["-e", `do shell script "installer -pkg '${installerPath}' -target /" with administrator privileges`],
        { timeout: 300000 },
      );
    } else {
      const targetDir = path.join(app.getPath("userData"), "liberica-jdk-21");
      await mkdir(targetDir, { recursive: true });
      await execPromise("tar", ["-xzf", installerPath, "-C", targetDir, "--strip-components=1"], { timeout: 120000 });
    }
    const detected = await detectJava();
    if (detected.installed && detected.path) {
      return { ok: true, data: { javaPath: detected.path } };
    }
    return {
      ok: false,
      code: "INSTALL_VERIFY_FAILED",
      message: "Java was installed but could not be detected. You may need to restart the application.",
    };
  } catch (err) {
    return { ok: false, code: "INSTALL_FAILED", message: String(err) };
  }
}

export function getServerState(gameId) {
  const config = getServerConfig(gameId);
  const sp = getProcess(gameId);
  return {
    status: sp?.status ?? "stopped",
    logs: sp?.logs ?? [],
    error: sp?.error ?? null,
    pid: sp?.proc.pid ?? null,
    config: redactMcConfig(config),
    issue: sp ? sp.issue : (lastIssues.get(gameId) ?? null),
    players: sp?.players ?? [],
    giftsConnected: sp && config ? computeGiftsConnected(config, sp) : false,
    startedAt: sp?.startedAt ?? null,
    readyAt: sp?.readyAt ?? null,
  };
}

function computeGiftsConnected(config, sp) {
  if (!isV2Config(config) || !sp.rcon?.connected || sp.players.length === 0) return false;
  const admin = adminModeOf(config);
  if (admin.mode === "username" && admin.username) {
    const wanted = admin.username.toLowerCase();
    return sp.players.some((p) => p.toLowerCase() === wanted);
  }
  return true;
}
function parseListReply(reply) {
  const colon = reply.indexOf(":");
  if (colon === -1) return [];
  return reply
    .slice(colon + 1)
    .split(",")
    .map((name) => name.replace(/\u00a7./g, "").trim())
    .filter((name) => /^[A-Za-z0-9_]{1,16}$/.test(name));
}
const ISSUE_MESSAGES = {
  OUT_OF_MEMORY: "The server ran out of memory.",
  PORT_IN_USE: "Another program is using the server's port.",
  WRONG_JAVA: "The server needs a newer version of Java.",
  EULA_NOT_ACCEPTED: "The Minecraft EULA has not been accepted.",
  PLUGIN_FAILED: "A server plugin failed to start.",
};
function toMcServerIssue(issue) {
  const detail = {};
  if (issue.code === "WRONG_JAVA") {
    if (issue.requiredMajor !== undefined) detail.requiredMajor = issue.requiredMajor;
    if (issue.currentMajor !== undefined) detail.currentMajor = issue.currentMajor;
  } else if (issue.code === "PORT_IN_USE" && issue.port !== undefined) {
    detail.port = issue.port;
  } else if (issue.code === "OUT_OF_MEMORY" && issue.kind) {
    detail.kind = issue.kind;
  } else if (issue.code === "PLUGIN_FAILED" && issue.plugin) {
    detail.plugin = issue.plugin;
  }
  return {
    code: issue.code,
    message: ISSUE_MESSAGES[issue.code],
    ...(Object.keys(detail).length > 0 ? { detail } : {}),
  };
}
function classifyNewLines(gameId, sp, newLines) {
  if (classifyServerLog(newLines).length === 0) return;
  const top = classifyServerLog(sp.logs)[0];
  if (!top) return;
  sp.issue = toMcServerIssue(top);
  lastIssues.set(gameId, sp.issue);
}
function stopLiveness(sp) {
  if (sp.livenessTimer) clearInterval(sp.livenessTimer);
  sp.livenessTimer = null;
}
function teardownRcon(sp) {
  stopLiveness(sp);
  sp.rcon?.close();
  sp.rcon = null;
  sp.players = [];
}
async function pollPlayers(sp) {
  if (!sp.rcon || sp.status !== "running") return;
  try {
    sp.players = parseListReply(await sp.rcon.send("list"));
  } catch {
    sp.players = [];
  }
}
async function onV2Ready(gameId, sp, config) {
  if (!config.rconPort || !config.rconPassword) {
    appendLog(sp, "[server-manager] RCON is not configured for this server; gifts can't be delivered.");
    return;
  }
  const rcon = new RconClient();
  sp.rcon = rcon;
  const { rconPort, rconPassword } = config;
  let everConnected = false;
  const ensureConnected = async () => {
    if (everConnected) return true;
    try {
      await rcon.connect("127.0.0.1", rconPort, rconPassword);
      everConnected = true;
      appendLog(sp, "[server-manager] RCON connected");
      return true;
    } catch (err) {
      appendLog(sp, `[server-manager] RCON connect failed: ${err.message}`);
      return false;
    }
  };
  const tick = async () => {
    if (processes.get(gameId) !== sp || sp.rcon !== rcon) return;
    if (await ensureConnected()) await pollPlayers(sp);
  };
  sp.livenessTimer = setInterval(() => void tick(), LIVENESS_INTERVAL_MS);
  sp.livenessTimer.unref?.();
  if (!(await ensureConnected())) return;
  const admin = adminModeOf(config);
  if (admin.mode === "username" && admin.username && /^[A-Za-z0-9_]{1,16}$/.test(admin.username)) {
    try {
      await rcon.send(`op ${admin.username}`);
      appendLog(sp, `[server-manager] Gave ${admin.username} operator`);
    } catch (err) {
      appendLog(sp, `[server-manager] Could not op ${admin.username}: ${err.message}`);
    }
  }
  await pollPlayers(sp);
}

export async function sendRconCommand(gameId, command) {
  const sp = getProcess(gameId);
  if (!sp || sp.status !== "running") return { ok: false, code: "NOT_RUNNING", message: "Server is not running" };
  if (!sp.rcon) return { ok: false, code: "RCON_NOT_CONNECTED", message: "The server's RCON is not connected yet" };
  try {
    return { ok: true, data: await sp.rcon.send(command) };
  } catch (err) {
    return { ok: false, code: "RCON_NOT_CONNECTED", message: err.message };
  }
}

export async function setupNewServer(input) {
  const { gameId, targetDir, ramGb, maxPlayers, acceptEula: acceptEula2 } = input;
  try {
    await mkdir(targetDir, { recursive: true });
    const existingConfig = await adoptExistingServer(gameId, targetDir);
    if (existingConfig) return { ok: true, data: existingConfig };
    const jarPath = path.join(targetDir, PAPER_JAR_NAME);
    const jarPreexisted = fs.existsSync(jarPath);
    if (!jarPreexisted) {
      const response = await net.fetch(PAPER_JAR_URL);
      if (!response.ok || !response.body) {
        return { ok: false, code: "DOWNLOAD_FAILED", message: `Failed to download Paper JAR: HTTP ${response.status}` };
      }
      const partPath = `${jarPath}.part`;
      try {
        const nodeStream = Readable.fromWeb(response.body);
        await pipeline(nodeStream, fs.createWriteStream(partPath));
        const sha = await hashFileAsync(partPath, { bypassCache: true });
        if (sha !== PAPER_JAR_SHA256) {
          fs.rmSync(partPath, { force: true });
          return {
            ok: false,
            code: "CHECKSUM_MISMATCH",
            message: "The downloaded Paper JAR failed its checksum check. Please try again.",
          };
        }
        fs.renameSync(partPath, jarPath);
      } catch (err) {
        fs.rmSync(partPath, { force: true });
        throw err;
      }
    }
    await mkdir(path.join(targetDir, "plugins"), { recursive: true });
    const label = GAME_META[gameId]?.label ?? gameId;
    const motd = `${label} · Hype My Stream`;
    fs.writeFileSync(path.join(targetDir, "server.properties"), buildServerProperties({ maxPlayers, motd }));
    if (acceptEula2) {
      fs.writeFileSync(path.join(targetDir, "eula.txt"), "eula=true\n");
    }
    const plugin = detectPluginFromConfig(getServerConfig(gameId));
    const java = await detectJava();
    const config = {
      serverDir: targetDir,
      serverJar: PAPER_JAR_NAME,
      pluginInstalled: plugin.installed,
      pluginVersion: plugin.version,
      pluginFiles: plugin.files,
      paperJarManaged: !jarPreexisted,
      eulaAccepted: acceptEula2,
      ramGb,
      maxPlayers,
      adminAssigned: false,
      javaPath: java.path,
      installJava: false,
    };
    setServerConfig(gameId, config);
    return { ok: true, data: config };
  } catch (err) {
    return { ok: false, code: "SETUP_FAILED", message: String(err) };
  }
}

async function adoptExistingServer(gameId, targetDir) {
  const jarPath = path.join(targetDir, PAPER_JAR_NAME);
  const prior = getServerConfig(gameId);
  if (!(prior && prior.serverDir === targetDir && fs.existsSync(jarPath))) return null;
  return prior;
}

export function acceptEula(gameId) {
  const config = getServerConfig(gameId);
  if (!config) return { ok: false, code: "NO_SERVER", message: "No server configured" };
  fs.writeFileSync(path.join(config.serverDir, "eula.txt"), "eula=true\n");
  config.eulaAccepted = true;
  setServerConfig(gameId, config);
  return { ok: true, data: config };
}

export async function openServerFolder(gameId) {
  const config = getServerConfig(gameId);
  if (!config) return { ok: false, code: "NO_SERVER", message: "No server configured" };
  if (!fs.existsSync(config.serverDir))
    return { ok: false, code: "NOT_FOUND", message: "The server folder is missing" };
  const error = await shell.openPath(config.serverDir);
  return error ? { ok: false, code: "OPEN_FAILED", message: error } : { ok: true, data: { success: true } };
}

export async function browseForServer(gameId) {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: "Select Minecraft Server JAR",
    filters: [{ name: "JAR Files", extensions: ["jar"] }],
    properties: ["openFile"],
  });
  if (canceled || filePaths.length === 0) {
    return { ok: false, code: "CANCELLED", message: "No file selected" };
  }
  const jarPath = filePaths[0];
  const serverDir = path.dirname(jarPath);
  const serverJar = path.basename(jarPath);
  const pluginsDir = path.join(serverDir, "plugins");
  if (!fs.existsSync(pluginsDir)) {
    await mkdir(pluginsDir, { recursive: true });
  }
  const eulaPath = path.join(serverDir, "eula.txt");
  let eulaAccepted = false;
  if (fs.existsSync(eulaPath)) {
    const content = fs.readFileSync(eulaPath, "utf-8");
    eulaAccepted = content.includes("eula=true");
  }
  const prior = getServerConfig(gameId);
  const plugin = detectPluginFromConfig(prior);
  const java = await detectJava();
  let maxPlayers = 10;
  try {
    const propsPath = path.join(serverDir, "server.properties");
    const m = fs.readFileSync(propsPath, "utf-8").match(/^max-players=(\d+)/m);
    if (m) maxPlayers = Number.parseInt(m[1], 10);
  } catch {}
  const config = {
    serverDir,
    serverJar,
    pluginInstalled: plugin.installed,
    pluginVersion: plugin.version,
    pluginFiles: plugin.files,
    pluginFileHashes: prior?.pluginFileHashes,
    // The streamer pointed us at an existing server JAR — we did NOT download it, so never delete it.
    paperJarManaged: false,
    eulaAccepted,
    ramGb: prior?.ramGb ?? 4,
    maxPlayers,
    // adminAssigned is an app-data fact (an action we took); a browsed server we've never run has not
    // had us promote anyone. Preserve any prior value; default false — never recompute from ops.json.
    adminAssigned: prior?.adminAssigned ?? false,
    javaPath: java.path,
    installJava: false,
  };
  setServerConfig(gameId, config);
  return { ok: true, data: config };
}

export async function pickServerDirectory() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: "Choose folder to install Minecraft server",
    properties: ["openDirectory", "createDirectory"],
  });
  if (canceled || filePaths.length === 0) {
    return { ok: false, code: "CANCELLED", message: "No folder selected" };
  }
  return { ok: true, data: filePaths[0] };
}

function activeServerGameId(excludeGameId) {
  for (const [gid, sp] of processes) {
    if (gid === excludeGameId) continue;
    if (sp.status === "running" || sp.status === "starting" || sp.status === "stopping") return gid;
  }
  return null;
}

export function getRunningServer(excludeGameId) {
  const gid = activeServerGameId(excludeGameId);
  if (!gid) return null;
  return { gameId: gid, name: GAME_META[gid]?.label ?? gid };
}

async function stopServerAndWait(gameId, timeoutMs = GRACEFUL_STOP_TIMEOUT_MS + 5000) {
  const sp = getProcess(gameId);
  if (!sp) return;
  stopServer(gameId);
  await waitForExit(sp, timeoutMs);
}

export async function switchToServer(gameId) {
  const other = activeServerGameId(gameId);
  if (other) {
    await stopServerAndWait(other);
  }
  return startServer(gameId);
}

export function startServer(gameId) {
  const config = getServerConfig(gameId);
  if (!config) return { ok: false, code: "NO_SERVER", message: "No server configured" };
  if (!config.eulaAccepted) return { ok: false, code: "EULA_NOT_ACCEPTED", message: "Minecraft EULA not accepted" };
  if (appQuitting) return { ok: false, code: "APP_QUITTING", message: "The app is quitting" };
  if (worldBusy.has(gameId)) {
    return { ok: false, code: "WORLD_BUSY", message: "The world is being changed. Try again in a moment." };
  }
  const existing = getProcess(gameId);
  if (existing && existing.status === "running") {
    return { ok: true, data: getServerState(gameId) };
  }
  const otherActive = activeServerGameId(gameId);
  if (otherActive) {
    return {
      ok: false,
      code: "ANOTHER_SERVER_RUNNING",
      message: `${GAME_META[otherActive]?.label ?? otherActive} server is already running. Stop it before starting this one.`,
    };
  }
  const jarPath = path.join(config.serverDir, config.serverJar);
  if (!fs.existsSync(jarPath)) {
    return { ok: false, code: "JAR_MISSING", message: `Server JAR not found: ${jarPath}` };
  }
  const javaPath =
    config.javaPath ?? (process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, "bin", "java") : "java");
  const ram = config.ramGb ?? 4;
  const xms = Math.min(1, ram);
  const jvmFlags = isV2Config(config) ? (config.jvmFlags ?? []).filter((f) => !/^-Xm[sx]/.test(f)) : [];
  const proc = spawn(javaPath, [...jvmFlags, `-Xmx${ram}G`, `-Xms${xms}G`, "-jar", config.serverJar, "nogui"], {
    cwd: config.serverDir,
    stdio: ["pipe", "pipe", "pipe"],
  });
  const sp = {
    proc,
    status: "starting",
    logs: [],
    error: null,
    issue: null,
    startedAt: Date.now(),
    readyAt: null,
    rcon: null,
    players: [],
    livenessTimer: null,
  };
  processes.set(gameId, sp);
  lastIssues.delete(gameId);
  appendLog(sp, `[server-manager] Starting server (PID ${proc.pid})...`);
  let stdoutCarry = "";
  let autoOpDone = false;
  proc.stdout?.on("data", (chunk) => {
    const text2 = stdoutCarry + chunk.toString();
    const parts = text2.split("\n");
    stdoutCarry = parts.pop() ?? "";
    const newLines = [];
    for (const rawLine of parts) {
      const line = cleanLogLine(rawLine);
      if (!line) continue;
      appendLog(sp, line);
      newLines.push(line);
      if (sp.status === "starting" && line.includes("Done (") && line.includes(")!")) {
        sp.status = "running";
        sp.readyAt = Date.now();
        const readyConfig = getServerConfig(gameId);
        if (readyConfig && isV2Config(readyConfig)) void onV2Ready(gameId, sp, readyConfig);
      }
      if (!autoOpDone && sp.status === "running" && line.includes("joined the game")) {
        const currentConfig = getServerConfig(gameId);
        if (currentConfig && adminModeOf(currentConfig).mode !== "first-join") {
          autoOpDone = true;
        } else if (currentConfig?.adminAssigned) {
          autoOpDone = true;
        } else if (currentConfig) {
          const joinMatch = line.match(/\]: (?:System chat: )?(\S+) joined the game$/);
          if (joinMatch) {
            const playerName = joinMatch[1];
            if (!/^[a-zA-Z0-9_]{1,16}$/.test(playerName)) continue;
            if (sp.proc.stdin?.writable) {
              sp.proc.stdin.write(`op ${playerName}
`);
              appendLog(sp, `[server-manager] Auto-promoted ${playerName} to operator (first player)`);
              currentConfig.adminAssigned = true;
              setServerConfig(gameId, currentConfig);
              autoOpDone = true;
            } else {
              appendLog(sp, `[server-manager] Could not auto-op ${playerName}: stdin not writable`);
            }
          }
        }
      }
      if (line.includes("You need to agree to the EULA")) {
        sp.status = "error";
        sp.error = "EULA not accepted. Please accept the Minecraft EULA first.";
      }
    }
    if (newLines.length > 0) classifyNewLines(gameId, sp, newLines);
  });
  proc.stderr?.on("data", (chunk) => {
    const lines = chunk.toString().split("\n").map(cleanLogLine).filter(Boolean);
    for (const line of lines) {
      appendLog(sp, `[stderr] ${line}`);
    }
    if (lines.length > 0) classifyNewLines(gameId, sp, lines);
  });
  proc.on("error", (err) => {
    sp.status = "error";
    sp.error = err.message;
    appendLog(sp, `[server-manager] Error: ${err.message}`);
  });
  proc.on("close", (code) => {
    teardownRcon(sp);
    if (sp.status !== "error") {
      sp.status = "stopped";
    }
    appendLog(sp, `[server-manager] Server exited with code ${code}`);
    if (processes.get(gameId) === sp) processes.delete(gameId);
  });
  return { ok: true, data: getServerState(gameId) };
}

export function stopServer(gameId) {
  const sp = getProcess(gameId);
  if (!sp) return { ok: true, data: getServerState(gameId) };
  beginGracefulStop(gameId, sp, "[server-manager] Stopping server...");
  return { ok: true, data: getServerState(gameId) };
}

export function restartServer(gameId) {
  const sp = getProcess(gameId);
  if (sp) {
    sp.proc.once("close", () => {
      if (processes.get(gameId) === sp) processes.delete(gameId);
      startServer(gameId);
    });
    beginGracefulStop(gameId, sp, "[server-manager] Restarting server...");
  } else {
    return startServer(gameId);
  }
  return { ok: true, data: getServerState(gameId) };
}

export function sendConsoleCommand(gameId, command) {
  const sp = getProcess(gameId);
  if (!sp || sp.status !== "running") {
    return { ok: false, code: "NOT_RUNNING", message: "Server is not running" };
  }
  if (sp.proc.stdin?.writable) {
    sp.proc.stdin.write(`${command}
`);
    appendLog(sp, `> ${command}`);
    return { ok: true, data: { success: true } };
  }
  return { ok: false, code: "STDIN_CLOSED", message: "Cannot write to server stdin" };
}

export async function installPlugin(gameId, url, version) {
  const config = getServerConfig(gameId);
  if (!config) return { ok: false, code: "NO_SERVER", message: "No server configured" };
  if (!url.startsWith("https://")) {
    return { ok: false, code: "INSECURE_URL", message: "Plugin downloads must use HTTPS" };
  }
  try {
    const { url: downloadUrl, sha256 } = splitExpectedSha256(
      await resolveModDownloadUrl({ id: gameId, modFileUrl: url }),
    );
    return isZipUrl(url)
      ? await installZipPackage(gameId, config, downloadUrl, version, sha256)
      : await installLegacyJar(gameId, config, url, downloadUrl);
  } catch (err) {
    return { ok: false, code: "INSTALL_FAILED", message: String(err) };
  }
}

export async function reinstallPlugin(gameId, url, version) {
  return installPlugin(gameId, url, version);
}

async function installZipPackage(gameId, config, url, version, sha256 = null) {
  const response = await net.fetch(url);
  if (!response.ok || !response.body) {
    return {
      ok: false,
      code: "DOWNLOAD_FAILED",
      message: `Failed to download plugin package: HTTP ${response.status}`,
    };
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (sha256) {
    const actual = createHash("sha256").update(buffer).digest("hex");
    if (actual !== sha256) {
      return { ok: false, code: "CHECKSUM_MISMATCH", message: checksumMismatchError(actual, sha256).message };
    }
  }
  return installZipBuffer(gameId, config, buffer, version);
}
async function installZipBuffer(gameId, config, buffer, version) {
  let zip;
  try {
    zip = new AdmZip(buffer);
  } catch (err) {
    return { ok: false, code: "INVALID_PACK", message: `The game mode download is not a valid zip: ${String(err)}` };
  }
  const read = readPack(zip);
  if (read.kind === "invalid") {
    return { ok: false, code: "INVALID_PACK", message: `The game mode download is broken: ${read.errors.join("; ")}` };
  }
  removeRecordedPluginFiles(config);
  const { files } = extractOverlay(
    zip,
    config.serverDir,
    config.serverJar,
    read.kind === "pack" ? isPackPluginEntry : undefined,
  );
  if (read.kind === "pack") {
    const { pack, hasMap } = read;
    const properties = packPropertyValues(pack.properties);
    const propsPath = path.join(config.serverDir, "server.properties");
    const existing = fs.existsSync(propsPath) ? fs.readFileSync(propsPath, "utf-8") : "";
    const next = applyPackProperties(existing, properties, config.pack?.properties);
    if (next !== existing) fs.writeFileSync(propsPath, next);
    if (hasMap) {
      await writePristineMap(zip, config.serverDir);
    } else if (config.pack?.hasMap) {
      await rm(path.join(config.serverDir, PRISTINE_MAP_DIR), { recursive: true, force: true });
    }
    config.pack = {
      hasMap,
      ...(pack.mapVersion !== undefined ? { mapVersion: pack.mapVersion } : {}),
      levelName: pack.levelName ?? "world",
      ...(Object.keys(properties).length > 0 ? { properties } : {}),
    };
  } else {
    config.pack = undefined;
  }
  config.pluginInstalled = true;
  config.pluginVersion = version;
  config.pluginFiles = files;
  config.pluginFileHashes = hashRecordedFiles(config.serverDir, files);
  setServerConfig(gameId, config);
  return { ok: true, data: config };
}
function hashRecordedFiles(serverDir, files) {
  const root = path.resolve(serverDir);
  const hashes = {};
  for (const rel of files) {
    const abs = path.resolve(root, ...rel.split("/"));
    const sha = hashFile(abs);
    if (sha) hashes[rel] = sha;
  }
  return hashes;
}
async function installLegacyJar(gameId, config, jarUrl, downloadUrl) {
  const pluginsDir = path.join(config.serverDir, "plugins");
  await mkdir(pluginsDir, { recursive: true });
  removeRecordedPluginFiles(config);
  config.pack = undefined;
  const response = await net.fetch(downloadUrl);
  if (!response.ok || !response.body) {
    return { ok: false, code: "DOWNLOAD_FAILED", message: `Failed to download plugin: HTTP ${response.status}` };
  }
  const urlParts = jarUrl.split("/");
  const rawName = urlParts[urlParts.length - 1] || "plugin-1.0.0.jar";
  const fileName = path.basename(decodeURIComponent(rawName));
  if (!fileName || fileName === "." || fileName === ".." || /[<>:"|?*]/.test(fileName)) {
    return { ok: false, code: "INVALID_FILENAME", message: "Plugin filename contains invalid characters" };
  }
  const targetPath = path.join(pluginsDir, fileName);
  const nodeStream = Readable.fromWeb(response.body);
  await pipeline(nodeStream, fs.createWriteStream(targetPath));
  const rel = `plugins/${fileName}`;
  config.pluginInstalled = true;
  config.pluginVersion = extractVersionFromJar(fileName);
  config.pluginFiles = [rel];
  config.pluginFileHashes = hashRecordedFiles(config.serverDir, [rel]);
  setServerConfig(gameId, config);
  return { ok: true, data: config };
}

export function updateServerConfig(gameId, patch) {
  const config = getServerConfig(gameId);
  if (!config) return { ok: false, code: "NO_SERVER", message: "No server configured" };
  if (patch.admin !== undefined) {
    const { mode, username } = patch.admin;
    if (mode === "username" && !(username && /^[A-Za-z0-9_]{1,16}$/.test(username))) {
      return { ok: false, code: "INVALID_USERNAME", message: "Enter a Minecraft username (letters, numbers, _)." };
    }
    config.admin = mode === "username" ? { mode, username } : { mode };
  }
  if (patch.autoStartOnLive !== undefined) config.autoStartOnLive = patch.autoStartOnLive;
  if (patch.ramGb !== undefined) config.ramGb = patch.ramGb;
  if (patch.installJava !== undefined) config.installJava = patch.installJava;
  if (patch.javaPath !== undefined) config.javaPath = patch.javaPath;
  if (patch.maxPlayers !== undefined) {
    config.maxPlayers = patch.maxPlayers;
    const propsPath = path.join(config.serverDir, "server.properties");
    try {
      const existing = fs.existsSync(propsPath) ? fs.readFileSync(propsPath, "utf-8") : "";
      fs.writeFileSync(propsPath, setServerProperty(existing, "max-players", String(patch.maxPlayers)));
    } catch {}
  }
  setServerConfig(gameId, config);
  return { ok: true, data: config };
}

function removeServerConfig(gameId) {
  const all = loadAllConfigs();
  delete all[gameId];
  saveAllConfigs(all);
}

export async function removeServer(gameId, deleteFiles) {
  const config = getServerConfig(gameId);
  let filesDeleted = false;
  if (deleteFiles && config) {
    const proc = getProcess(gameId);
    if (proc && (proc.status === "running" || proc.status === "starting" || proc.status === "stopping")) {
      return { ok: false, code: "SERVER_RUNNING", message: "Stop the server before deleting its files." };
    }
    try {
      const removed = [
        ...removeRecordedPluginFiles(config),
        ...removeRecordedFiles(config.serverDir, config.viaFiles ?? [], config.viaFileHashes),
      ];
      filesDeleted = removed.length > 0;
      const pristine = path.join(config.serverDir, PRISTINE_MAP_DIR);
      if (fs.existsSync(pristine)) {
        fs.rmSync(pristine, { recursive: true, force: true });
        filesDeleted = true;
      }
      if (config.paperJarManaged) {
        const jarPath = path.join(config.serverDir, config.serverJar);
        if (fs.existsSync(jarPath)) {
          fs.unlinkSync(jarPath);
          filesDeleted = true;
        }
      }
    } catch (err) {
      return { ok: false, code: "DELETE_FAILED", message: String(err) };
    }
  }
  removeServerConfig(gameId);
  return { ok: true, data: { filesDeleted } };
}
