import { hmsInternalHandler } from "./hms-internal/handler";
import { hmsRemoteHandler } from "./hms-remote/handler";
import { minecraftHandler } from "./minecraft/handler";
import {
  unrealHandler,
  unityHandler,
  gtaHandler,
  insomniacHandler,
  callOfDutyZombiesHandler,
  godotHandler,
  robloxHandler,
  httpWebhookHandler,
  keyboardHandler,
} from "@hms/mod-engines";

const HANDLERS = {
  unreal: unrealHandler,
  unity: unityHandler,
  gta: gtaHandler,
  // Insomniac titles: winmm-proxy mod in the game root, root-path localhost bridge (see handler).
  insomniac: insomniacHandler,
  minecraft: minecraftHandler,
  call_of_duty_zombies: callOfDutyZombiesHandler,
  godot: godotHandler,
  roblox: robloxHandler,
  http_webhook: httpWebhookHandler,
  keyboard: keyboardHandler,
  // HMS-owned game hosted in-app: install/update/launch lifecycle + a hosted BrowserWindow. Command
  // delivery stays on the http_webhook-style outbound-url transport (descriptor in the handler).
  "hms-internal": hmsInternalHandler,
  "hms-remote": hmsRemoteHandler,
};

export function getEngineHandler(engine) {
  if (!engine) return null;
  return HANDLERS[engine] ?? null;
}
