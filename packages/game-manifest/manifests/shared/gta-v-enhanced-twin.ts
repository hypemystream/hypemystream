import type { GtaVEngineConfig } from "../../src/engine-config";
import type { GameManifest } from "../../src/schema";

/** Identity of a GTA V Enhanced catalog entry; everything else comes from its Legacy twin. */
export type GtaVEnhancedTwinIdentity = {
  slug: string;
  gameId: string;
  name: string;
  /** Enhanced bridge port. Distinct from the Legacy twin's so both copies can run on one PC. */
  port: number;
};

/**
 * Derive the GTA V **Enhanced** catalog entry for a Legacy GTA V manifest. Enhanced and Legacy are
 * separate catalog entries (own gameId, own port, own install ledger, `engineConfig.edition`), but the
 * mod is the same: one `.asi` per SKU — the plugin picks its bridge port from the host executable —
 * on the one ScriptHookV.dll both editions share, with the same pinned ChaosMod V. So the Enhanced
 * entry inherits the Legacy commands, categories, command banners, handler sources, ChaosMod pin and
 * modPlugin filename BY REFERENCE (no copy-paste drift), and declares `mod.artifactFrom` so staging
 * publishes the Legacy lockfile's exact bytes to it (docs/mod-staging-autopublish.md § "Mirrored
 * catalog entries").
 */
export function gtaVEnhancedTwin(legacy: GameManifest, identity: GtaVEnhancedTwinIdentity): GameManifest {
  const config = legacy.engineConfig as GtaVEngineConfig | undefined;
  if (legacy.engine !== "gta" || !config || config.engine !== "gta" || "binariesPath" in config) {
    throw new Error(`${legacy.slug} is not a GTA V manifest; it has no Enhanced twin`);
  }
  if (config.edition && config.edition !== "legacy") {
    throw new Error(`${legacy.slug} is not a Legacy GTA V manifest`);
  }
  const enhancedConfig: GtaVEngineConfig = {
    ...config,
    edition: "enhanced",
    port: identity.port,
    // Steam's launch options (-nobattleye) live on the Enhanced app, not the Legacy one.
    antiCheat: config.antiCheat ? { ...config.antiCheat, steamAppId: config.steamAppIds.enhanced } : null,
  };
  return {
    ...legacy,
    slug: identity.slug,
    gameId: identity.gameId,
    name: identity.name,
    mod: { ...legacy.mod, port: identity.port, artifactFrom: legacy.gameId },
    engineConfig: enhancedConfig,
  };
}
