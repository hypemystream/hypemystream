import * as fs from "node:fs";
import { join } from "node:path";

type FileHandle = fs.promises.FileHandle;

/** Non-PE fixtures carry a tiny VERSIONINFO blob up front; never read a corrupt/stub DLL in full. */
const NON_PE_SCAN_BYTES = 16 * 1024;

function findUtf16ValueAfterKey(buf: Buffer, key: string): string | null {
  const needle = Buffer.from(`${key}\0`, "utf16le");
  const idx = buf.indexOf(needle);
  if (idx < 0) return null;
  let i = idx + needle.length;
  if (i % 4 !== 0) i += 4 - (i % 4);
  const chars: string[] = [];
  while (i + 1 < buf.length) {
    const c = buf.readUInt16LE(i);
    i += 2;
    if (c === 0) break;
    chars.push(String.fromCharCode(c));
  }
  const value = chars.join("").trim();
  return value.length > 0 ? value : null;
}

async function readAt(fh: FileHandle, buffer: Buffer, length: number, position: number): Promise<number> {
  return (await fh.read(buffer, 0, length, position)).bytesRead;
}

async function readRsrcSection(fh: FileHandle): Promise<Buffer | null> {
  const dos = Buffer.alloc(64);
  if ((await readAt(fh, dos, 64, 0)) < 64) return null;
  if (dos.toString("ascii", 0, 2) !== "MZ") return null;
  const peOff = dos.readUInt32LE(60);
  const pe = Buffer.alloc(264);
  if ((await readAt(fh, pe, pe.length, peOff)) < 24) return null;
  if (pe.toString("ascii", 0, 4) !== "PE\0\0") return null;
  const coff = 4;
  const numSections = pe.readUInt16LE(coff + 2);
  const optSize = pe.readUInt16LE(coff + 16);
  const optOff = 24;
  const magic = pe.readUInt16LE(optOff);
  const ddOff = magic === 0x20b ? optOff + 112 : magic === 0x10b ? optOff + 96 : -1;
  if (ddOff < 0) return null;
  const resRva = pe.readUInt32LE(ddOff + 16);
  const resSize = pe.readUInt32LE(ddOff + 20);
  if (resRva === 0 || resSize === 0) return null;

  const sectionTableOff = peOff + 24 + optSize;
  const section = Buffer.alloc(40);
  for (let s = 0; s < numSections; s++) {
    if ((await readAt(fh, section, 40, sectionTableOff + s * 40)) < 40) return null;
    const name = section.toString("ascii", 0, 8).replace(/\0+$/, "");
    if (name !== ".rsrc") continue;
    const rawSize = section.readUInt32LE(16);
    const rawPtr = section.readUInt32LE(20);
    const size = Math.min(rawSize, resSize + 4096, 8 * 1024 * 1024);
    if (rawPtr === 0 || size === 0) return null;
    const rsrc = Buffer.alloc(size);
    await readAt(fh, rsrc, size, rawPtr);
    return rsrc;
  }
  return null;
}

/**
 * ProductVersion from a Windows PE (UnityPlayer.dll), falling back to FileVersion.
 * Non-PE fixtures (unit tests) are scanned as a UTF-16 VERSIONINFO blob (first 16KB only).
 * Async: Unity's inspect path calls this on game-page open in the Electron main process.
 */
export async function readPeProductVersion(filePath: string): Promise<string | null> {
  try {
    const fh = await fs.promises.open(filePath, "r");
    try {
      const head = Buffer.alloc(NON_PE_SCAN_BYTES);
      const headBytes = await readAt(fh, head, head.length, 0);
      if (headBytes < 2) return null;
      const buf = head.toString("ascii", 0, 2) === "MZ" ? await readRsrcSection(fh) : head.subarray(0, headBytes);
      if (!buf) return null;
      return findUtf16ValueAfterKey(buf, "ProductVersion") ?? findUtf16ValueAfterKey(buf, "FileVersion");
    } finally {
      await fh.close();
    }
  } catch {
    return null;
  }
}

// UnityPlayer.dll only changes when the game updates, so the parsed version is memoized per path and
// re-read only when its mtime or size changes (inspect re-checks it on every game-page open).
const versionCache = new Map<string, { mtimeMs: number; size: number; version: string | null }>();

export async function readUnityPlayerVersion(installPath: string): Promise<string | null> {
  const dll = join(installPath, "UnityPlayer.dll");
  let stats: fs.Stats;
  try {
    stats = await fs.promises.stat(dll);
  } catch {
    return null; // missing
  }
  if (!stats.isFile()) return null;
  const cached = versionCache.get(dll);
  if (cached && cached.mtimeMs === stats.mtimeMs && cached.size === stats.size) return cached.version;
  const version = await readPeProductVersion(dll);
  versionCache.set(dll, { mtimeMs: stats.mtimeMs, size: stats.size, version });
  return version;
}
