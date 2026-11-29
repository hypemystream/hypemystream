import legacy from "./gta-v-mt-chiliad-v2";
import { gtaVEnhancedTwin } from "./shared/gta-v-enhanced-twin";

/**
 * GTA V Enhanced: Mt Chiliad V2 — the Enhanced-edition catalog entry for `gta-v-mt-chiliad-v2`. Same mod, commands,
 * categories and ChaosMod pin as the Legacy twin (inherited by reference); own gameId, bridge port and
 * install ledger, and the Legacy lockfile's exact binary via `mod.artifactFrom`. See
 * shared/gta-v-enhanced-twin.ts.
 */
export default gtaVEnhancedTwin(legacy, {
  slug: "gta-v-enhanced-mt-chiliad-v2",
  gameId: "game-gta-v-enhanced-mt-chiliad-v2",
  name: "GTA V Enhanced: Mt Chiliad V2",
  port: 9886,
});
