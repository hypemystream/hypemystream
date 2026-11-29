import { stat, readFile, writeFile, readdir, mkdir, rm, cp, rename } from "node:fs/promises";
import path from "node:path";
import AdmZip from "adm-zip";
import { PRISTINE_MAP_DIR } from "./plugin-package";
import { getServerProperty, setServerProperty } from "./server-properties";

const DEFAULT_LEVEL = "world";
const RESERVED = new Set(["plugins", "config", "libraries", "logs", "cache", "versions", "backups", PRISTINE_MAP_DIR]);
const LEVEL_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,63}$/;
function isSafeLevelName(name) {
  return LEVEL_NAME_RE.test(name) && !name.includes("..") && !RESERVED.has(name.toLowerCase());
}
async function exists(path2) {
  return stat(path2).then(
    () => true,
    () => false,
  );
}

export async function readLevelName(serverDir) {
  let body = "";
  try {
    body = await readFile(path.join(serverDir, "server.properties"), "utf-8");
  } catch {
    return DEFAULT_LEVEL;
  }
  const name = getServerProperty(body, "level-name")?.trim() ?? "";
  return name && isSafeLevelName(name) ? name : DEFAULT_LEVEL;
}

export async function writeLevelName(serverDir, levelName) {
  const path$1 = path.join(serverDir, "server.properties");
  let body = "";
  try {
    body = await readFile(path$1, "utf-8");
  } catch {}
  let next = setServerProperty(body, "level-name", levelName);
  if (!next.endsWith("\n")) next += "\n";
  await writeFile(path$1, next);
}

function worldFolders(levelName) {
  return [levelName, `${levelName}_nether`, `${levelName}_the_end`];
}

export async function worldExists(serverDir, levelName) {
  return exists(path.join(serverDir, levelName));
}

function backupStamp(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, "-");
}

export async function backupWorlds(serverDir, levelName = DEFAULT_LEVEL) {
  const entries = await readdir(serverDir, { withFileTypes: true });
  const named = new Set(worldFolders(levelName));
  const worlds = entries.filter((e) => e.isDirectory() && (e.name.startsWith("world") || named.has(e.name)));
  if (worlds.length === 0) return null;
  const zip = new AdmZip();
  for (const world of worlds) zip.addLocalFolder(path.join(serverDir, world.name), world.name);
  const backupsDir = path.join(serverDir, "backups");
  await mkdir(backupsDir, { recursive: true });
  let dest = path.join(backupsDir, `${backupStamp()}.zip`);
  for (let n = 2; await exists(dest); n++) dest = path.join(backupsDir, `${backupStamp()}-${n}.zip`);
  await zip.writeZipPromise(dest);
  return dest;
}

export async function deleteWorld(serverDir, levelName) {
  if (!isSafeLevelName(levelName)) throw new Error(`Refusing to delete an unsafe world folder: ${levelName}`);
  for (const folder of worldFolders(levelName)) {
    await rm(path.join(serverDir, folder), { recursive: true, force: true });
  }
}

export async function hasPristineMap(serverDir) {
  return exists(path.join(serverDir, PRISTINE_MAP_DIR, "level.dat"));
}

export async function copyMapIntoWorld(serverDir, levelName) {
  if (!isSafeLevelName(levelName)) throw new Error(`Unsafe world folder name: ${levelName}`);
  const dest = path.join(serverDir, levelName);
  if (await exists(dest)) throw new Error(`A world already exists at ${dest}`);
  const staging = path.join(serverDir, `.${levelName}.hms-copying`);
  await rm(staging, { recursive: true, force: true });
  await cp(path.join(serverDir, PRISTINE_MAP_DIR), staging, { recursive: true, errorOnExist: true, force: false });
  await rename(staging, dest);
}
