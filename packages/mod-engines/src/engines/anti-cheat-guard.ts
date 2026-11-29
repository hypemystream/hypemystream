import { findEpicAppByInstallPath } from "../epic/library";
import type { Game } from "../shared/game-types";
import { isXboxInstallPath } from "../xbox/library";
import { epicStoreOverlay, xboxStoreOverlay } from "./store-overlay";
import { EpicAntiCheatUnsupportedError, XboxAntiCheatUnsupportedError } from "./types";

/**
 * Read `engine_config.antiCheat` defensively, engine-agnostic (mirrors the renderer's
 * `getAntiCheat`). Truthy means the game needs anti-cheat handling at launch — which today is
 * always Steam-shaped (launch flags / direct-exe + SteamAppId env).
 */
export function configuredAntiCheat(game: Game): { type: string; label?: string } | null {
  const cfg = game.engineConfig;
  if (!cfg || typeof cfg !== "object") return null;
  const antiCheat = (cfg as { antiCheat?: unknown }).antiCheat;
  if (!antiCheat || typeof antiCheat !== "object") return null;
  const type = (antiCheat as { type?: unknown }).type;
  return type === "launch-flag" || type === "direct-exe" ? (antiCheat as { type: string; label?: string }) : null;
}

/**
 * The load-bearing non-Steam-store safety gate: refuse when an anti-cheat game resolves to a path
 * under an Xbox gaming root or an Epic launcher install. Called from install
 * (ensureRuntime/installMod) as well as launch — the real harm isn't our launch button, it's
 * loader DLLs sitting inside an EAC-protected build when the user later starts the game normally
 * from the store's own app. Path-derived on purpose (`isXboxInstallPath` /
 * `findEpicAppByInstallPath`, which also catch manually-picked folders), never the display-only
 * `installSource`. Data-driven via `engine_config.stores.<store>` (issue #1004): a declared,
 * real-hardware-validated SKU (whose block states `antiCheat: null`) passes this gate. "No
 * anti-cheat obstacle" includes SKUs whose anti-cheat is a user-set launcher opt-out (GTA V on
 * Epic: `-nobattleye` in the Epic launcher) — the renderer keeps the disclosure/confirmation UI
 * for those as profile-keyed policy, not gate data.
 */
export async function assertNoStoreAntiCheatConflict(installPath: string, game: Game): Promise<void> {
  if (!configuredAntiCheat(game)) return;
  if (!xboxStoreOverlay(game) && (await isXboxInstallPath(installPath))) {
    throw new XboxAntiCheatUnsupportedError(game.name);
  }
  if (!epicStoreOverlay(game) && (await findEpicAppByInstallPath(installPath))) {
    throw new EpicAntiCheatUnsupportedError(game.name);
  }
}
