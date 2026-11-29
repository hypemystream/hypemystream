import { callOfDutyZombiesHandler } from "./engines/call-of-duty-zombies/handler";
import { godotHandler } from "./engines/godot/handler";
import { gtaHandler } from "./engines/gta/handler";
import { insomniacHandler } from "./engines/insomniac/handler";
import { httpWebhookHandler, keyboardHandler, robloxHandler } from "./engines/no-physical";
import type { EngineHandler } from "./engines/types";
import { unityHandler } from "./engines/unity/handler";
import { unrealHandler } from "./engines/unreal/handler";
import type { GameEngine } from "./shared/game-connection-types";

/**
 * The Electron-free engine handlers. minecraft (Paper server-manager), hms-internal (in-app hosted
 * BrowserWindow) and hms-remote (remote Game Host window + session cookie) stay in the desktop app,
 * whose registry (apps/desktop/src/main/engines/registry.ts) composes these with its own three.
 */
export const MOD_ENGINE_HANDLERS: Partial<Record<GameEngine, EngineHandler>> = {
  unreal: unrealHandler,
  unity: unityHandler,
  gta: gtaHandler,
  // Insomniac titles: winmm-proxy mod in the game root, root-path localhost bridge (see handler).
  insomniac: insomniacHandler,
  call_of_duty_zombies: callOfDutyZombiesHandler,
  godot: godotHandler,
  roblox: robloxHandler,
  http_webhook: httpWebhookHandler,
  keyboard: keyboardHandler,
};

export function getModEngineHandler(engine: string | null | undefined): EngineHandler | null {
  if (!engine) return null;
  return MOD_ENGINE_HANDLERS[engine as GameEngine] ?? null;
}
