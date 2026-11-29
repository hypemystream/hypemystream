import { existsSync, promises as fsp } from "node:fs";
import { join } from "node:path";
import { findSteamInstallDir } from "./library-folders";

/**
 * Reading a Steam app's launch options out of `localconfig.vdf`, for anti-cheat games whose
 * protection is a persistent launcher flag (e.g. `-nobattleye`). A flag set here covers EVERY
 * launch — including an accidental "Play" from Steam — so a verified flag lets the app skip the
 * pre-launch confirmation. This module only READS/verifies; writing the flag (a guarded
 * read-modify-write that requires Steam to be closed) is wired separately at launch time.
 *
 * The vdf nests app blocks under UserLocalConfigStore→Software→Valve→Steam→apps→"<appId>".
 */

/**
 * Pull the "LaunchOptions" string out of a localconfig.vdf body for one app. Pure + exported for
 * testing. Finds the "<appId>" key that actually opens an object (skipping same-line binary blobs
 * that share the id text), walks its braces, and reads the LaunchOptions value inside. Returns null
 * when the app block or the key is absent — so the caller can tell "no flag" from "couldn't read".
 */
export function findLaunchOptionsInVdf(content: string, appId: string): string | null {
  const appIdStr = `"${appId}"`;
  let searchFrom = 0;
  let openBrace = -1;
  while (searchFrom < content.length) {
    const idx = content.indexOf(appIdStr, searchFrom);
    if (idx === -1) break;
    const afterKey = content.slice(idx + appIdStr.length).match(/^\s*\{/);
    if (afterKey) {
      openBrace = idx + appIdStr.length + afterKey[0].indexOf("{");
      break;
    }
    searchFrom = idx + appIdStr.length;
  }
  if (openBrace === -1) return null;

  let depth = 1;
  let blockEnd = openBrace + 1;
  while (blockEnd < content.length && depth > 0) {
    if (content[blockEnd] === "{") depth++;
    else if (content[blockEnd] === "}") depth--;
    blockEnd++;
  }

  const block = content.slice(openBrace, blockEnd);
  const launchMatch = block.match(/"LaunchOptions"\s*"([^"]*)"/);
  return launchMatch ? launchMatch[1] : null;
}

/**
 * Tri-state on purpose: we must never treat "couldn't read Steam's config" as "protected".
 *   - "present": the flag is set in at least one profile's launch options for this app.
 *   - "absent":  we read a profile config but the flag isn't there → prompt the user to add it.
 *   - "unknown": Steam / userdata / configs couldn't be read → can't verify, treat as unprotected.
 */
export type LaunchFlagState = "present" | "absent" | "unknown";

/** Whether `flag` is set in `appId`'s Steam launch options, scanning every Steam user profile. */
export async function getLaunchFlagState(appId: string, flag: string): Promise<LaunchFlagState> {
  const steamDir = await findSteamInstallDir();
  if (!steamDir) return "unknown";
  const userdataDir = join(steamDir, "userdata");
  if (!existsSync(userdataDir)) return "unknown";

  const needle = flag.toLowerCase();
  let sawAnyConfig = false;
  try {
    for (const userId of await fsp.readdir(userdataDir)) {
      const configPath = join(userdataDir, userId, "config", "localconfig.vdf");
      if (!existsSync(configPath)) continue;
      sawAnyConfig = true;
      const opts = findLaunchOptionsInVdf(await fsp.readFile(configPath, "utf8"), appId);
      if (opts?.toLowerCase().includes(needle)) return "present";
    }
  } catch {
    return "unknown";
  }
  return sawAnyConfig ? "absent" : "unknown";
}

/** Convenience: true only when the flag is verifiably present (preverified ⇒ skip the prompt). */
export async function hasLaunchFlag(appId: string, flag: string): Promise<boolean> {
  return (await getLaunchFlagState(appId, flag)) === "present";
}
