import { z } from "zod";

export const STORE_LINK_KEYS = ["steam", "epic", "xbox", "website"] as const;
export const storeUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .url()
  .regex(/^https:\/\/[^/?#@\\\s]+(?:[/?#]|$)/i, "Store links must be HTTPS URLs without credentials.");
export const storeLinksSchema = z
  .object({
    steam: storeUrlSchema.optional(),
    epic: storeUrlSchema.optional(),
    xbox: storeUrlSchema.optional(),
    website: storeUrlSchema.optional(),
  })
  .strict();
export type StoreLinks = z.infer<typeof storeLinksSchema>;

/** Manual links override Steam's automatic app-ID URL. Installation metadata never implies a non-Steam shop URL. */
export function resolveStoreLinks(game: {
  engine: string;
  steamAppId?: string | null;
  engineConfig?: Record<string, unknown> | null;
  storeLinks?: StoreLinks | null;
}): StoreLinks {
  const links: StoreLinks = {};
  const configIds = game.engineConfig?.steamAppIds;
  const idsByEdition: Record<string, unknown> = typeof configIds === "object" && configIds ? { ...configIds } : {};
  // A GTA V entry links its own edition's store page (Enhanced → 3240220); others keep declared order.
  const edition = game.engineConfig?.edition;
  const editionId = typeof edition === "string" ? idsByEdition[edition] : undefined;
  const appId = [game.steamAppId, editionId, ...Object.values(idsByEdition)].find(
    (id): id is string => typeof id === "string" && /^[1-9]\d*$/.test(id),
  );
  if (appId && game.engine !== "hms-internal" && game.engine !== "hms-remote") {
    links.steam = `https://store.steampowered.com/app/${appId}/`;
  }
  for (const key of STORE_LINK_KEYS) {
    const parsed = storeUrlSchema.safeParse(game.storeLinks?.[key]);
    if (parsed.success) links[key] = parsed.data;
  }
  return links;
}
