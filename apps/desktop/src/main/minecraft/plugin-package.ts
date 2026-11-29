import path from "node:path";
import AdmZip from "adm-zip";
import fs from "node:fs";
import { rm, mkdir, writeFile, rename } from "node:fs/promises";
import {
  MINECRAFT_PACK_FILE,
  MINECRAFT_PACK_MAP_DIR,
  checkMinecraftPack,
  MINECRAFT_PACK_PLUGINS_DIR,
} from "@hms/game-manifest";

function toPosix(p) {
  return p.split(path.sep).join("/");
}

export function isZipUrl(url) {
  return /\.zip(?:$|[?#])/i.test(url);
}

function isProtectedPath(relPosixPath, serverJar) {
  const lower = relPosixPath.toLowerCase();
  return lower === "eula.txt" || lower === "server.properties" || lower === path.basename(serverJar).toLowerCase();
}
function resolveSafeTarget(serverDir, entryName2) {
  const root = path.resolve(serverDir);
  const target = path.resolve(root, entryName2);
  if (target === root || !target.startsWith(root + path.sep)) return null;
  return target;
}
function isPackOnlyEntry(entryName2) {
  return entryName2 === MINECRAFT_PACK_FILE || entryName2.startsWith(MINECRAFT_PACK_MAP_DIR);
}

export function extractOverlay(zipInput, serverDir, serverJar, include) {
  const zip = Buffer.isBuffer(zipInput) ? new AdmZip(zipInput) : zipInput;
  const root = path.resolve(serverDir);
  const files = [];
  const skipped = [];
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory || entry.entryName.endsWith("/")) continue;
    if (isPackOnlyEntry(entry.entryName) || (include && !include(entry.entryName))) {
      skipped.push(entry.entryName);
      continue;
    }
    const target = resolveSafeTarget(root, entry.entryName);
    if (!target) {
      skipped.push(entry.entryName);
      continue;
    }
    const relPosix = toPosix(path.relative(root, target));
    if (isProtectedPath(relPosix, serverJar)) {
      skipped.push(entry.entryName);
      continue;
    }
    try {
      const data = entry.getData();
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, data);
      files.push(relPosix);
    } catch {
      skipped.push(entry.entryName);
    }
  }
  files.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { files, skipped };
}

export const PRISTINE_MAP_DIR = "hms-map-original";

export function readPack(zip) {
  const entry = zip.getEntry(MINECRAFT_PACK_FILE);
  if (!entry) return { kind: "legacy" };
  let json;
  try {
    json = JSON.parse(entry.getData().toString("utf-8"));
  } catch {
    return { kind: "invalid", errors: [`${MINECRAFT_PACK_FILE} is not valid JSON`] };
  }
  const names = zip.getEntries().map((e) => e.entryName);
  const hasMap = names.some((n) => n.startsWith(MINECRAFT_PACK_MAP_DIR) && !n.endsWith("/"));
  const check = checkMinecraftPack(names, json, hasMap);
  if (!check.ok) return { kind: "invalid", errors: check.errors };
  return { kind: "pack", pack: check.pack, hasMap: check.hasMap };
}

export const isPackPluginEntry = (entryName2) => entryName2.startsWith(MINECRAFT_PACK_PLUGINS_DIR);

export async function writePristineMap(zip, serverDir) {
  const root = path.resolve(serverDir);
  const dest = path.join(root, PRISTINE_MAP_DIR);
  const staging = path.join(root, `${PRISTINE_MAP_DIR}.partial`);
  await rm(staging, { recursive: true, force: true });
  await mkdir(staging, { recursive: true });
  let count = 0;
  for (const entry of zip.getEntries()) {
    const name = entry.entryName;
    if (entry.isDirectory || name.endsWith("/") || !name.startsWith(MINECRAFT_PACK_MAP_DIR)) continue;
    const target = resolveSafeTarget(staging, name.slice(MINECRAFT_PACK_MAP_DIR.length));
    if (!target) continue;
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, entry.getData());
    count++;
  }
  await rm(dest, { recursive: true, force: true });
  await rename(staging, dest);
  return count;
}
