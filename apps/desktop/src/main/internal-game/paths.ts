import * as path from "node:path";
import { app } from "electron";
export const INTERNAL_GAME_SCHEME = "hms-game";

export function internalGameDir(gameId) {
  const safe = path.basename(gameId);
  if (safe !== gameId || safe.length === 0 || safe.includes("..")) {
    throw new Error(`Unsafe game id for internal-game dir: ${gameId}`);
  }
  return path.join(app.getPath("userData"), "internal-games", safe);
}
