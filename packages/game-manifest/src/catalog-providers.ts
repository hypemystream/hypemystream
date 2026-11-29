export const CATALOG_PROVIDERS = ["Steam", "Epic", "Xbox", "HypeMyStream", "Minecraft", "Roblox"] as const;
export type CatalogProvider = (typeof CATALOG_PROVIDERS)[number];

/** Only label evidence declared by a game. Missing storefront metadata is not a claim of incompatibility. */
export function catalogProviders(game: {
  engine: string;
  steamAppId?: string | null;
  engineConfig?: Record<string, unknown> | null;
  desktop?: { detector?: string };
}): CatalogProvider[] {
  if (game.engine === "hms-internal" || game.engine === "hms-remote") return ["HypeMyStream"];
  if (game.engine === "minecraft") return ["Minecraft"];
  if (game.engine === "roblox") return ["Roblox"];
  const config = game.engineConfig ?? {};
  const stores = config.stores as Record<string, unknown> | undefined;
  const providers: CatalogProvider[] = [];
  if (game.steamAppId || Object.values((config.steamAppIds as Record<string, unknown>) ?? {}).some(Boolean))
    providers.push("Steam");
  if (stores?.epic || config.epicAppName || game.desktop?.detector?.startsWith("epic:")) providers.push("Epic");
  if (stores?.xbox) providers.push("Xbox");
  return providers;
}
