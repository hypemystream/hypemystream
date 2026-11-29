import * as path from "node:path";
import * as fs from "node:fs";

export function unblockOwnedFiles(installPath, relFiles) {
  const root = path.resolve(installPath) + path.sep;
  let cleared = 0;
  for (const rel of relFiles) {
    const abs = path.resolve(installPath, rel);
    if (!abs.startsWith(root)) continue;
    const ads = `${abs}:Zone.Identifier`;
    try {
      if (fs.existsSync(ads)) {
        fs.unlinkSync(ads);
        cleared++;
      }
    } catch {}
  }
  return cleared;
}
