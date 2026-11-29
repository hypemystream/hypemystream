import { z } from "zod";

/**
 * The Minecraft **game pack**: what `mod:ship` publishes for a `minecraft` game and what the desktop
 * installs into the streamer's local server. Shared by the publish scripts (validation) and the desktop
 * (install), so both read the format from here.
 *
 * A pack is a zip:
 *
 *   hms-pack.json            required: this format's metadata (see `minecraftPackSchema`)
 *   plugins/<Name>.jar       one or more plugin jars, installed into the server's plugins/ folder
 *   plugins/<Name>/...       optional plugin config/data shipped with the jar
 *   hms-map/...              optional: the game's custom world, as saved by Minecraft (level.dat at its root)
 *
 * Only games whose manifest sets `engineConfig.map: true` ship `hms-map/`, and every such game must.
 * Plugin-only games (most of them) ship no map: the server generates a normal world.
 *
 * The map lives under `hms-map/`, never `world/`: a desktop build from before packs existed extracts a
 * zip onto the server folder as-is, and an `hms-map/` folder there is inert, where `world/` would
 * overwrite the streamer's world.
 *
 * The desktop never overwrites a world on its own. It copies `hms-map/` into place on first setup, keeps
 * a pristine copy for "Reinstall map", and offers (never forces) a newer `mapVersion`, backing the
 * current world up first.
 */

export const MINECRAFT_PACK_FILE = "hms-pack.json";
export const MINECRAFT_PACK_PLUGINS_DIR = "plugins/";
export const MINECRAFT_PACK_MAP_DIR = "hms-map/";
export const MINECRAFT_PACK_FORMAT = 1;

/**
 * server.properties keys a pack may set (the game mode's rules). Everything the desktop owns (address,
 * ports, RCON, online mode, players, whitelist, the world name) is deliberately absent.
 */
export const MINECRAFT_PACK_PROPERTY_KEYS = [
  "gamemode",
  "force-gamemode",
  "difficulty",
  "hardcore",
  "pvp",
  "allow-nether",
  "allow-flight",
  "generate-structures",
  "spawn-monsters",
  "spawn-animals",
  "spawn-npcs",
  "level-type",
  "level-seed",
  "view-distance",
  "simulation-distance",
] as const;
export type MinecraftPackPropertyKey = (typeof MINECRAFT_PACK_PROPERTY_KEYS)[number];

const propertyValue = z.union([z.string().max(200), z.number(), z.boolean()]);

export const minecraftPackSchema = z
  .object({
    format: z.literal(MINECRAFT_PACK_FORMAT),
    /** Bump whenever `hms-map/` changes; the desktop offers the update to streamers on an older one. */
    mapVersion: z.number().int().positive().optional(),
    /** The world folder name on the server (server.properties `level-name`). Defaults to `world`. */
    levelName: z
      .string()
      .regex(/^[a-z0-9][a-z0-9_-]{0,39}$/, "levelName must be 1-40 chars of a-z, 0-9, _ or -")
      .optional(),
    properties: z
      .record(propertyValue)
      .refine((p) => Object.keys(p).every((k) => (MINECRAFT_PACK_PROPERTY_KEYS as readonly string[]).includes(k)), {
        message: `properties may only set: ${MINECRAFT_PACK_PROPERTY_KEYS.join(", ")}`,
      })
      .optional(),
  })
  .strict();
export type MinecraftPack = z.infer<typeof minecraftPackSchema>;

export type MinecraftPackCheck = { ok: true; pack: MinecraftPack; hasMap: boolean } | { ok: false; errors: string[] };

/**
 * Validate a pack from its zip entry names (directories may or may not be listed) and the parsed
 * `hms-pack.json`. `expectMap` is the manifest's `engineConfig.map`: a map game must ship one and a
 * plugin-only game must not. Pure, so `mod:ship`, CI and the desktop all apply the same rules.
 */
export function checkMinecraftPack(entryNames: string[], packJson: unknown, expectMap: boolean): MinecraftPackCheck {
  const errors: string[] = [];
  const files = entryNames.filter((n) => !n.endsWith("/"));

  const parsed = minecraftPackSchema.safeParse(packJson);
  if (!parsed.success) {
    errors.push(
      ...parsed.error.issues.map((i) => `${MINECRAFT_PACK_FILE}: ${i.path.join(".") || "(root)"} ${i.message}`),
    );
  }

  for (const name of files) {
    if (name.includes("\\") || name.startsWith("/") || name.split("/").includes("..")) {
      errors.push(`unsafe path in pack: ${name}`);
      continue;
    }
    const allowed =
      name === MINECRAFT_PACK_FILE ||
      name.startsWith(MINECRAFT_PACK_PLUGINS_DIR) ||
      name.startsWith(MINECRAFT_PACK_MAP_DIR);
    if (!allowed)
      errors.push(`unexpected file at the pack root: ${name} (only ${MINECRAFT_PACK_FILE}, plugins/, hms-map/)`);
  }
  if (!files.includes(MINECRAFT_PACK_FILE)) errors.push(`missing ${MINECRAFT_PACK_FILE}`);

  const jars = files.filter((n) => /^plugins\/[^/]+\.jar$/i.test(n));
  if (jars.length === 0) errors.push("no plugin jar at plugins/<Name>.jar");

  const mapFiles = files.filter((n) => n.startsWith(MINECRAFT_PACK_MAP_DIR));
  const hasMap = mapFiles.length > 0;
  if (hasMap && !mapFiles.includes(`${MINECRAFT_PACK_MAP_DIR}level.dat`)) {
    errors.push("hms-map/ has no level.dat at its root (zip the world folder's contents, not the folder)");
  }
  if (expectMap && !hasMap) errors.push("the manifest sets engineConfig.map but the pack has no hms-map/");
  if (!expectMap && hasMap) errors.push("the pack ships hms-map/ but the manifest does not set engineConfig.map: true");
  if (parsed.success && hasMap && parsed.data.mapVersion === undefined) {
    errors.push(`${MINECRAFT_PACK_FILE}: a pack with a map must set mapVersion`);
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, pack: (parsed as { data: MinecraftPack }).data, hasMap };
}
