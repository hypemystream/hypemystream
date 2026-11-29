import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Resolve the PC executable an Xbox app (Game Pass) install registers in its
 * `MicrosoftGame.config`. Starting this exe directly — instead of the Xbox app's AppsFolder
 * launch — preserves Xbox Live while keeping local runtime injection (Doorstop/UE4SS proxies)
 * in play; validated with Wheel World, July 2026. Kept in its own module (not xbox/library.ts)
 * so tests can mock the drive-scan library without losing this pure-path helper.
 */
export function resolveXboxRegisteredExecutable(installPath: string): string | null {
  const configPath = path.join(installPath, "MicrosoftGame.config");
  let config: string;
  try {
    config = fs.readFileSync(configPath, "utf8");
  } catch {
    return null;
  }

  const match = config.match(/<Executable\b[^>]*\bName\s*=\s*"([^"]+)"/i);
  if (!match) return null;
  const relative = match[1]
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
  const root = path.resolve(installPath);
  const executable = path.resolve(root, relative);
  if (!executable.startsWith(root + path.sep)) return null;
  return fs.existsSync(executable) ? executable : null;
}
