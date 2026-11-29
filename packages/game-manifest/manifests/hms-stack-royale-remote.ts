import type { Field, GameManifest } from "../src/schema";

/**
 * Stack Royale — an `hms-remote` web game (bundle served from a remote URL; in dev, the game's own Vite
 * dev server). A separate game from Tower Stack Live (distinct slug/gameId/gameKey/webhookPort) so the
 * two coexist in the catalog. The `webhook.path` values MUST stay byte-identical to the game's own routes
 * (rarvibe/tower-stack-live-v2 `electron/webhooks.cjs`) and the `webhook.giftName` values must match the
 * game's CONFIG.gifts keys exactly, so the standalone build and the hosted build fire the same effects.
 *
 * Category prefixes ([-] destroy, [+] multiplier) are display-name conventions for the streamer's command
 * list only — they are NOT part of giftName/code, so they never affect routing or the in-game effect.
 */
// "blocks" (add/remove count), "seconds" (timed effects), and "amount" (the multiplier) are EXPLICIT
// effect-size overrides: the host webhook bridge (apps/desktop/.../internal-webhook-server.ts) reads
// `?blocks=` / `?seconds=` / `?amount=` into the LiveEvent's `amount`, which the game uses directly. They
// are NOT the gift `count` (the combo multiplier, default 1) — naming a size field `count` makes the game
// compute `per × count`, squaring the effect.
// The viewer-name field is keyed `nickname`: the bridge reads the name from `?userName=`/`?nickname=`/
// `?name=`. The Multiplier commands also carry a `time` field (below) whose value the bridge forwards as
// `?time=` into LiveEvent.time — the boost lifetime in seconds.
const viewerName = { name: "nickname", type: "both", defaultValue: "{nickname}" } as const;
// Multiplier lifetime (seconds). The bridge reads `?time=` INDEPENDENTLY of the effect-size params and
// forwards it into LiveEvent.time; the game's boost rule uses it directly (`duration: e.time ?? …`).
// Named `time`, NOT `seconds`: `seconds` is one of the effect-size aliases (blocks/seconds/amount) the
// bridge folds into `amount`, which Hyper Speed and Snow Mo rely on — reusing it here would collide with
// that path. Defaults match the game's CONFIG.gifts `duration` per multiplier so leaving it untouched
// reproduces the built-in behavior.
const multiplierTime = (defaultValue: string) => ({ name: "time", type: "number", defaultValue }) as const;
// Gifter avatar for the Multiplier badges — a True/False picker. "Gifter avatar" (default) sends
// `{userPicture}`, which the desktop resolves to the gifter's profile-picture URL (apps/desktop/.../
// webhook-url-tokens.ts). "Generic smiley" sends a stock DiceBear face for streamers who'd rather not
// show real avatars (a select option's value can't be empty, so False needs a real image URL). Either
// way the loopback bridge forwards the chosen value as `userPicture` and the game's main.ts maps it onto
// its internal `pic`. Field name MUST stay `userPicture` so it matches what the bridge reads.
// `satisfies Field` (not `as const`) keeps the options array a mutable Field[] element.
const gifterPicture = {
  name: "userPicture",
  type: "select",
  defaultValue: "{userPicture}",
  options: [
    { label: "Gifter avatar", value: "{userPicture}" },
    { label: "Generic smiley", value: "https://api.dicebear.com/9.x/fun-emoji/png?seed=guest" },
  ],
} satisfies Field;
const verify = { kind: "none", reason: "stub — remote-hosted; verify pending" } as const;

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hms-stack-royale-remote",
  gameId: "game-hms-stack-royale-remote",
  name: "Stack Royale",
  engine: "hms-remote",
  footprint: { archetype: "no-physical" },
  mod: { port: 1024, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: {
    engine: "hms-remote",
    gameKey: "stack-royale",
    entry: "index.html",
    // Distinct from hms-tower-stack (7311 internal) and hms-tower-stack-remote (7312) — the host's
    // loopback server registry is keyed by port and shared across all hms-internal/hms-remote windows.
    webhookPort: 7313,
    // Portrait, sized to fit a 1080p work area (27:40, the game's design aspect). The streamer can resize.
    window: { width: 702, height: 1040 },
  },
  commands: [
    // ── Destroy (remove blocks) ─────────────────────────────────────────────
    {
      code: "remove_block",
      name: "[-] Remove Block",
      description: "Remove a block from the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "1" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/n2qf57hxk9", giftName: "Remove Block" },
    },
    {
      code: "cannon",
      name: "[-] Cannon",
      description: "Fire a cannon at the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "15" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/a8dn46xrv1", giftName: "Cannon" },
    },
    {
      code: "laser",
      name: "[-] Laser",
      description: "Slice blocks off with a laser.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "30" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/l5xq84jnr7", giftName: "Laser" },
    },
    {
      code: "tornado",
      name: "[-] Tornado",
      description: "A tornado tears blocks away.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "20" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/t2gv58pfm4", giftName: "Tornado" },
    },
    {
      code: "wrecking_ball",
      name: "[-] Wrecking Ball",
      description: "Swing a wrecking ball.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "25" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/wb9c31mzk6", giftName: "Wrecking Ball" },
    },
    {
      code: "ufo_steal",
      name: "[-] UFO Steal",
      description: "A UFO steals blocks.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "15" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/x3pn92vbt5", giftName: "UFO Steal" },
    },
    {
      code: "foot",
      name: "[-] Foot",
      description: "A giant foot stomps the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "25" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/f6tk29wqh3", giftName: "Foot" },
    },
    {
      code: "tnt",
      name: "[-] TNT",
      description: "Blow up blocks with TNT.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/z3hk77rmc4", giftName: "TNT" },
    },
    {
      code: "lightning",
      name: "[-] Lightning",
      description: "Strike the tower with lightning.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/k4rg59hsa2", giftName: "Lightning" },
    },
    {
      code: "wipe_out",
      name: "[-] Wipe Out",
      description: "Wipe out a huge chunk of the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "100" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/w6pj35xdn8", giftName: "Wipe Out" },
    },
    {
      code: "meteor",
      name: "[-] Meteor",
      description: "Crash a meteor into the tower.",
      category: "Destroy",
      fields: [{ name: "blocks", type: "number", defaultValue: "50" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/fe2r23rf2r", giftName: "Meteor" },
    },
    // ── Multipliers (stacking score multiplier; carry the gifter avatar) ──────
    {
      code: "boost",
      name: "[+] Basic",
      description: "Stacking score multiplier (default 2x).",
      category: "Multipliers",
      fields: [{ name: "amount", type: "number", defaultValue: "2" }, multiplierTime("10"), viewerName, gifterPicture],
      enabled: true,
      verify,
      webhook: { path: "/bz5kq39wtp", giftName: "Boost" },
    },
    {
      code: "fanfare",
      name: "[+] Fanfare",
      description: "A 5x multiplier set-piece.",
      category: "Multipliers",
      fields: [{ name: "amount", type: "number", defaultValue: "5" }, multiplierTime("20"), viewerName, gifterPicture],
      enabled: true,
      verify,
      webhook: { path: "/qf7m22xld9", giftName: "Fanfare" },
    },
    {
      code: "royal_fanfare",
      name: "[+] Royal Fanfare",
      description: "A 10x multiplier set-piece.",
      category: "Multipliers",
      fields: [{ name: "amount", type: "number", defaultValue: "10" }, multiplierTime("30"), viewerName, gifterPicture],
      enabled: true,
      verify,
      webhook: { path: "/rn4k88vzc3", giftName: "Royal Fanfare" },
    },
    {
      code: "kingdom_roar",
      name: "[+] Kingdom Roar",
      description: "A 25x multiplier set-piece.",
      category: "Multipliers",
      fields: [{ name: "amount", type: "number", defaultValue: "25" }, multiplierTime("45"), viewerName, gifterPicture],
      enabled: true,
      verify,
      webhook: { path: "/dk9w53hpm6", giftName: "Kingdom Roar" },
    },
    // ── Effects ─────────────────────────────────────────────────────────────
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
      description: "Slow everything down.",
      category: "Effects",
      fields: [{ name: "seconds", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/m8wc35bvf7", giftName: "Snow Mo" },
    },
    // ── Game Control (lifecycle: rescue, end, reset) ──────────────────────────
    {
      code: "save_me",
      name: "Save Me",
      description: "Rescue a toppling tower.",
      category: "Game Control",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/s5mv29ckr1", giftName: "Save Me" },
    },
    {
      code: "game_over",
      name: "Game Over",
      description: "End the current game.",
      category: "Game Control",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/g8fz63tlh4", giftName: "Game Over" },
    },
    {
      code: "reset",
      name: "Reset",
      description: "Instantly reset the tower to zero.",
      category: "Game Control",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/x3jb59rkp2", giftName: "Reset" },
    },
    // ── Game ────────────────────────────────────────────────────────────────
    {
      code: "random_event",
      name: "Random Event",
      description: "Fire a weighted-random set-piece (Pattern Lock / Simon / Quick Draw / …).",
      category: "Game",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/v8r2m6q4ke", giftName: "Random Event" },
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
