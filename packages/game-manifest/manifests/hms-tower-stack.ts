import type { GameManifest } from "../src/schema";

/**
 * Tower Stack — the first `hms-internal` game (HMS-owned, hosted inside the desktop app).
 *
 * Source game: `rarvibe/tower-stack-live` (Electron + Vite + Three.js). The desktop downloads the
 * game's static `vite build` `dist/` bundle (the catalog `mod_file_url` zip), extracts it under
 * app-data, and serves it to a sandboxed BrowserWindow. Commands keep flowing over the existing
 * outbound-webhook contract: each command's `webhook.path` is reflected to `game_commands.webhook_url`
 * as `http://127.0.0.1:<engineConfig.webhookPort><path>`; the desktop fires GETs there and the in-app
 * host (which binds the same port) translates path → LiveEvent and forwards it into the renderer.
 *
 * The `webhook.path` values are the game's OWN obfuscated routes (rarvibe/tower-stack-live
 * `electron/webhooks.cjs`) and MUST stay byte-identical so users on the standalone app keep working.
 * `webhook.giftName` (present ⇒ gift, absent ⇒ follow) is the wire token the game's renderer matches on.
 *
 * MANIFEST-FIRST CATALOG ROW: Tower Stack has no pre-existing catalog row, so `gameId` is the
 * deterministic `game-<slug>` id (like palworld/valheim) and the reflect CREATES the games row,
 * categories, and commands from this manifest on merge (landing as `coming_soon`). The bundle
 * (`dist.zip`) is uploaded as `mod_file_url` via admin, then an admin promotes the game to `released`.
 */

// "blocks" (add/remove count) and "seconds" (timed effects) are EXPLICIT effect-size overrides: the
// webhook server reads `?blocks=` / `?seconds=` into the LiveEvent's `amount`, which the game uses
// directly. They are NOT the gift `count` (the combo multiplier, default 1) — naming a block field
// `count` makes the game compute `per × count`, squaring the effect (rainbow 12 → 12×12 = 144).
// The viewer-name field MUST be keyed `nickname` (not `userName`): the in-app webhook bridge
// (apps/desktop/.../internal-webhook-server.ts) reads the name from `?nickname=`/`?name=` only. A field
// named `userName` fires `?userName=`, which the bridge ignores → the game shows the literal "viewer".
const viewerName = { name: "nickname", type: "both", defaultValue: "{nickname}" } as const;
const verify = { kind: "none", reason: "stub — hosted bundle; verify pending" } as const;

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hms-tower-stack",
  // Deterministic manifest-first id (no pre-existing catalog row); the reflect creates the row from this.
  gameId: "game-hms-tower-stack",
  name: "Tower Stack",
  engine: "hms-internal",
  footprint: { archetype: "no-physical" },
  mod: {
    // In-app hosted game: no localhost mod bridge. ModSchema requires a port; 1024 is filler.
    port: 1024,
    pathPrefix: "",
    hmacRequired: false,
    handlerSources: [],
  },
  engineConfig: {
    engine: "hms-internal",
    entry: "index.html",
    webhookPort: 7311,
    window: { width: 1280, height: 720 },
  },
  commands: [
    // ── Build (add blocks) ──────────────────────────────────────────────────
    {
      code: "add_block",
      name: "Add Block",
      description: "Add a block to the tower.",
      category: "Build",
      fields: [{ name: "blocks", type: "number", defaultValue: "1" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/q7vd83kzp1", giftName: "Add Block" },
    },
    {
      code: "block_pack",
      name: "Block Pack",
      description: "Add a pack of blocks to the tower.",
      category: "Build",
      fields: [{ name: "blocks", type: "number", defaultValue: "5" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/b5tn21wqe8", giftName: "Block Pack" },
    },
    {
      code: "updraft",
      name: "Updraft",
      description: "A gust of wind adds blocks.",
      category: "Build",
      fields: [{ name: "blocks", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/u2qp66ndy3", giftName: "Updraft" },
    },
    {
      code: "rainbow",
      name: "Rainbow",
      description: "Rainbow blocks rain down.",
      category: "Build",
      fields: [{ name: "blocks", type: "number", defaultValue: "12" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/y7rb35qkd2", giftName: "Rainbow" },
    },
    {
      code: "gold_rush",
      name: "Gold Rush",
      description: "Golden blocks pile on.",
      category: "Build",
      fields: [{ name: "blocks", type: "number", defaultValue: "15" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/p4ke81vzn6", giftName: "Gold Rush" },
    },
    {
      code: "star_shower",
      name: "Star Shower",
      description: "A shower of star blocks.",
      category: "Build",
      fields: [{ name: "blocks", type: "number", defaultValue: "50" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/e3wm68tjs9", giftName: "Star Shower" },
    },
    {
      code: "sky_hook",
      name: "Sky Hook",
      description: "A sky hook drops blocks in.",
      category: "Build",
      fields: [{ name: "blocks", type: "number", defaultValue: "20" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/h7mv42kcd8", giftName: "Sky Hook" },
    },
    {
      code: "ufo_drop",
      name: "UFO Drop",
      description: "A UFO drops blocks onto the tower.",
      category: "Build",
      fields: [{ name: "blocks", type: "number", defaultValue: "25" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/u8kd17szq4", giftName: "UFO Drop" },
    },
    {
      code: "rocket_add",
      name: "Rocket Add",
      description: "Rocket-boost the next placement.",
      category: "Build",
      fields: [{ name: "blocks", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/r9qm14svb7", giftName: "Rocket Add" },
    },
    // ── Destroy (remove blocks) ─────────────────────────────────────────────
    {
      code: "remove_block",
      name: "Remove Block",
      description: "Remove a block from the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "1" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/n2qf57hxk9", giftName: "Remove Block" },
    },
    {
      code: "cannon",
      name: "Cannon",
      description: "Fire a cannon at the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "15" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/a8dn46xrv1", giftName: "Cannon" },
    },
    {
      code: "laser",
      name: "Laser",
      description: "Slice blocks off with a laser.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "30" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/l5xq84jnr7", giftName: "Laser" },
    },
    {
      code: "tornado",
      name: "Tornado",
      description: "A tornado tears blocks away.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "20" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/t2gv58pfm4", giftName: "Tornado" },
    },
    {
      code: "wrecking_ball",
      name: "Wrecking Ball",
      description: "Swing a wrecking ball.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "25" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/wb9c31mzk6", giftName: "Wrecking Ball" },
    },
    {
      code: "ufo_steal",
      name: "UFO Steal",
      description: "A UFO steals blocks.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "15" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/x3pn92vbt5", giftName: "UFO Steal" },
    },
    {
      code: "foot",
      name: "Foot",
      description: "A giant foot stomps the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "25" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/f6tk29wqh3", giftName: "Foot" },
    },
    {
      code: "tnt",
      name: "TNT",
      description: "Blow up blocks with TNT.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/z3hk77rmc4", giftName: "TNT" },
    },
    {
      code: "lightning",
      name: "Lightning",
      description: "Strike the tower with lightning.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/k4rg59hsa2", giftName: "Lightning" },
    },
    {
      code: "wipe_out",
      name: "Wipe Out",
      description: "Wipe out a huge chunk of the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "100" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/w6pj35xdn8", giftName: "Wipe Out" },
    },
    {
      code: "meteor",
      name: "Meteor",
      description: "Crash a meteor into the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "50" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/fe2r23rf2r", giftName: "Meteor" },
    },
    // ── Effects ─────────────────────────────────────────────────────────────
    {
      code: "lucky_spin",
      name: "Lucky Spin",
      description: "Spin for a 2x–10x score multiplier.",
      category: "Effects",
      fields: [{ name: "seconds", type: "number", defaultValue: "30" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/v9sl04xjt6", giftName: "Lucky Spin" },
    },
    {
      code: "hyper_speed",
      name: "Hyper Speed",
      description: "Crank the game to 2.5x speed.",
      category: "Effects",
      fields: [{ name: "seconds", type: "number", defaultValue: "15" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/h3xc72qel5", giftName: "Hyper Speed" },
    },
    {
      code: "snow_mo",
      name: "Snow Mo",
      description: "Slow everything to 0.5x speed.",
      category: "Effects",
      fields: [{ name: "seconds", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/m8wc35bvf7", giftName: "Snow Mo" },
    },
    {
      code: "volcano",
      name: "Volcano",
      description: "Trigger an earthquake.",
      category: "Effects",
      fields: [{ name: "seconds", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/o5dk91tyg3", giftName: "Volcano" },
    },
    {
      code: "disco_ball",
      name: "Disco Ball",
      description: "Disco mode!",
      category: "Effects",
      fields: [{ name: "seconds", type: "number", defaultValue: "20" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/d3xb87qiw0", giftName: "Disco Ball" },
    },
    {
      code: "mega_block",
      name: "Mega Block",
      description: "Drop one giant block.",
      category: "Effects",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/t6yj18ozl5", giftName: "Mega Block" },
    },
    {
      code: "shield",
      name: "Shield",
      description: "Grant a shield (max 3).",
      category: "Effects",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/c1ne42pgu9", giftName: "Shield" },
    },
    {
      code: "save_me",
      name: "Save Me",
      description: "Rescue a toppling tower.",
      category: "Effects",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/s5mv29ckr1", giftName: "Save Me" },
    },
    // ── Game ────────────────────────────────────────────────────────────────
    {
      code: "game_over",
      name: "Game Over",
      description: "Start a 60s game-over countdown.",
      category: "Game",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/g8fz63tlh4", giftName: "Game Over" },
    },
    {
      code: "reset",
      name: "Reset",
      description: "Instantly reset the tower to zero.",
      category: "Game",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/x3jb59rkp2", giftName: "Reset" },
    },
    {
      code: "add_wins",
      name: "Add Wins",
      description: "Add to the win streak.",
      category: "Game",
      fields: [{ name: "amount", type: "number", defaultValue: "1" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/i7wq60adn3", giftName: "Add Wins" },
    },
    {
      code: "remove_wins",
      name: "Remove Wins",
      description: "Remove from the win streak.",
      category: "Game",
      fields: [{ name: "amount", type: "number", defaultValue: "1" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/o2vx84rmk7", giftName: "Remove Wins" },
    },
    {
      // Follower event (no giftName ⇒ the host emits a `follow` LiveEvent → name on an upcoming block).
      code: "follow",
      name: "Follow",
      description: "Put a new follower's name on an upcoming block.",
      category: "Game",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/jx92mfa41q" },
    },
  ],
};

export default manifest;
