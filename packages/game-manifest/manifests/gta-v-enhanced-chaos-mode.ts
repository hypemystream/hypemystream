import legacy from "./gta-v-chaos-mode";
import { gtaVEnhancedTwin } from "./shared/gta-v-enhanced-twin";

/**
 * GTA V Enhanced: Chaos Mode — the Enhanced-edition catalog entry for `gta-v-chaos-mode`. Same mod, commands,
 * categories and ChaosMod pin as the Legacy twin (inherited by reference); own gameId, bridge port and
 * install ledger, and the Legacy lockfile's exact binary via `mod.artifactFrom`. See
 * shared/gta-v-enhanced-twin.ts.
 */
export default gtaVEnhancedTwin(legacy, {
  slug: "gta-v-enhanced-chaos-mode",
  gameId: "game-gta-v-enhanced-chaos-mode",
  name: "GTA V Enhanced: Chaos Mode",
  port: 9884,
});
