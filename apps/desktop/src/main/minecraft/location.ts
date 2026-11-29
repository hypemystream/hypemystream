import { statfs } from "node:fs/promises";
import { app } from "electron";
import fs from "node:fs";
import os from "node:os";
import { resolveDefaultServerPath, LOW_SPACE_THRESHOLD_GB } from "./paths";

function recommendRamGb(systemRamGb) {
  return Math.max(2, Math.min(4, Math.floor(systemRamGb / 2)));
}
function chooseDefaultLocation(input) {
  const recommendedPath = resolveDefaultServerPath(input.documentsDir, input.gameName);
  const lowSpace = input.documentsFreeGb < LOW_SPACE_THRESHOLD_GB;
  let alternativeDrivePath = null;
  let alternativeDriveFreeGb = null;
  if (lowSpace && input.drives.length > 0) {
    const docDriveLetter = input.documentsDir.slice(0, 1).toUpperCase();
    const roomier = input.drives
      .filter((d) => d.letter.toUpperCase() !== docDriveLetter && d.freeGb > input.documentsFreeGb)
      .sort((a, b) => b.freeGb - a.freeGb)[0];
    if (roomier) {
      alternativeDrivePath = resolveDefaultServerPath(roomier.root, input.gameName);
      alternativeDriveFreeGb = roomier.freeGb;
    }
  }
  return {
    recommendedPath,
    recommendedDriveFreeGb: input.documentsFreeGb,
    lowSpace,
    alternativeDrivePath,
    alternativeDriveFreeGb,
    recommendedRamGb: recommendRamGb(input.systemRamGb),
    systemRamGb: input.systemRamGb,
  };
}
const BYTES_PER_GB = 1024 ** 3;
async function freeGbAt(path) {
  try {
    const s = await statfs(path);
    return Math.floor((Number(s.bsize) * Number(s.bavail)) / BYTES_PER_GB);
  } catch {
    return 0;
  }
}

export async function getDefaultLocationInfo(gameName) {
  const documentsDir = app.getPath("documents");
  const documentsFreeGb = await freeGbAt(documentsDir);
  const drives = [];
  if (process.platform === "win32") {
    for (const letter of ["C", "D"]) {
      const root = `${letter}:\\`;
      if (fs.existsSync(root)) {
        drives.push({ letter, root, freeGb: await freeGbAt(root) });
      }
    }
  }
  const systemRamGb = Math.round(os.totalmem() / BYTES_PER_GB);
  return chooseDefaultLocation({ documentsDir, documentsFreeGb, drives, systemRamGb, gameName });
}
