import os from "node:os";
import path from "node:path";
import { access, stat, readdir, readFile } from "node:fs/promises";
import fs from "node:fs";

function getCandidatePaths() {
  const home = os.homedir();
  const os$1 = os.platform();
  const candidates2 = [];
  if (os$1 === "darwin") {
    candidates2.push(
      { path: path.join(home, "Library/Application Support/minecraft"), launcher: "vanilla" },
      { path: path.join(home, "Library/Application Support/PrismLauncher/instances"), launcher: "prism" },
      { path: path.join(home, "Library/Application Support/MultiMC/instances"), launcher: "multimc" },
      { path: path.join(home, "Library/Application Support/curseforge/minecraft/Install"), launcher: "curseforge" },
      { path: path.join(home, "Library/Application Support/com.modrinth.theseus/profiles"), launcher: "modrinth" },
    );
  } else if (os$1 === "win32") {
    const appData = process.env.APPDATA ?? path.join(home, "AppData/Roaming");
    candidates2.push(
      { path: path.join(appData, ".minecraft"), launcher: "vanilla" },
      { path: path.join(appData, "PrismLauncher/instances"), launcher: "prism" },
      { path: path.join(appData, "MultiMC/instances"), launcher: "multimc" },
      { path: path.join(home, "curseforge/minecraft/Install"), launcher: "curseforge" },
      { path: path.join(appData, "com.modrinth.theseus/profiles"), launcher: "modrinth" },
    );
  } else {
    candidates2.push(
      { path: path.join(home, ".minecraft"), launcher: "vanilla" },
      { path: path.join(home, ".local/share/PrismLauncher/instances"), launcher: "prism" },
      { path: path.join(home, ".local/share/multimc/instances"), launcher: "multimc" },
      { path: path.join(home, ".local/share/com.modrinth.theseus/profiles"), launcher: "modrinth" },
    );
  }
  return candidates2;
}
async function exists(p) {
  try {
    await access(p, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}
async function isDirectory(p) {
  try {
    return (await stat(p)).isDirectory();
  } catch {
    return false;
  }
}
async function listVersions(mcDir) {
  const versionsDir = path.join(mcDir, "versions");
  if (!(await isDirectory(versionsDir))) return [];
  try {
    const entries = await readdir(versionsDir);
    const results = [];
    for (const entry of entries) {
      if (await isDirectory(path.join(versionsDir, entry))) {
        results.push(entry);
      }
    }
    return results;
  } catch {
    return [];
  }
}
async function detectModLoader(mcDir) {
  const versionsDir = path.join(mcDir, "versions");
  if (!(await isDirectory(versionsDir))) return null;
  try {
    const entries = await readdir(versionsDir);
    for (const entry of entries) {
      const jsonPath = path.join(versionsDir, entry, `${entry}.json`);
      try {
        const content = await readFile(jsonPath, "utf-8");
        const lower = content.toLowerCase();
        if (lower.includes("neoforge") || lower.includes("net.neoforged")) return "neoforge";
        if (lower.includes("quilt") || lower.includes("org.quiltmc")) return "quilt";
        if (lower.includes("fabric") || lower.includes("net.fabricmc")) return "fabric";
        if (lower.includes("forge") || lower.includes("net.minecraftforge")) return "forge";
      } catch {}
    }
  } catch {}
  return "vanilla";
}
async function countMods(mcDir) {
  const modsDir = path.join(mcDir, "mods");
  if (!(await isDirectory(modsDir))) return 0;
  try {
    const entries = await readdir(modsDir);
    return entries.filter((e) => e.endsWith(".jar")).length;
  } catch {
    return 0;
  }
}
async function isValidMcDir(mcDir) {
  return (await exists(path.join(mcDir, "versions"))) || (await exists(path.join(mcDir, "launcher_profiles.json")));
}
async function scanMcDir(mcDir, launcher) {
  if (!(await isValidMcDir(mcDir))) return null;
  const [versions, modLoader, modsCount, hasWorlds] = await Promise.all([
    listVersions(mcDir),
    detectModLoader(mcDir),
    countMods(mcDir),
    isDirectory(path.join(mcDir, "saves")),
  ]);
  return { path: mcDir, launcher, versions, modLoader, modsCount, hasWorlds };
}
async function scanInstanceLauncher(instancesDir, launcher) {
  if (!(await isDirectory(instancesDir))) return [];
  const results = [];
  try {
    const entries = await readdir(instancesDir);
    for (const entry of entries) {
      const mcDir = path.join(instancesDir, entry, ".minecraft");
      const result = await scanMcDir(mcDir, launcher);
      if (result) results.push(result);
    }
  } catch {}
  return results;
}
async function scanModrinthProfile(profileDir) {
  const profileJsonPath = path.join(profileDir, "profile.json");
  if (!(await exists(profileJsonPath))) return null;
  let gameVersion = null;
  let modLoader = null;
  try {
    const content = await readFile(profileJsonPath, "utf-8");
    const profile = JSON.parse(content);
    const metadata = profile.metadata ?? profile;
    gameVersion = metadata.game_version ?? null;
    const loader = (metadata.loader ?? "").toLowerCase();
    if (loader === "fabric") modLoader = "fabric";
    else if (loader === "forge") modLoader = "forge";
    else if (loader === "neoforge") modLoader = "neoforge";
    else if (loader === "quilt") modLoader = "quilt";
    else modLoader = "vanilla";
  } catch {
    return null;
  }
  const [modsCount, hasWorlds] = await Promise.all([
    countMods(profileDir),
    isDirectory(path.join(profileDir, "saves")),
  ]);
  return {
    path: profileDir,
    launcher: "modrinth",
    versions: gameVersion ? [gameVersion] : [],
    modLoader,
    modsCount,
    hasWorlds,
  };
}
async function scanModrinthLauncher(profilesDir) {
  if (!(await isDirectory(profilesDir))) return [];
  const results = [];
  try {
    const entries = await readdir(profilesDir);
    for (const entry of entries) {
      const profileDir = path.join(profilesDir, entry);
      if (!(await isDirectory(profileDir))) continue;
      const result = await scanModrinthProfile(profileDir);
      if (result) results.push(result);
    }
  } catch {}
  return results;
}

export async function detectMinecraftInstalls() {
  const candidates2 = getCandidatePaths();
  const results = [];
  for (const { path: path2, launcher } of candidates2) {
    if (launcher === "prism" || launcher === "multimc") {
      const installs = await scanInstanceLauncher(path2, launcher);
      results.push(...installs);
    } else if (launcher === "modrinth") {
      const installs = await scanModrinthLauncher(path2);
      results.push(...installs);
    } else {
      const install = await scanMcDir(path2, launcher);
      if (install) results.push(install);
    }
  }
  return results;
}
