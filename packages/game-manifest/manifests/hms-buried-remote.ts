import type { GameManifest } from "../src/schema";

/**
 * Buried — an `hms-remote` web game (bundle served from a remote URL; in dev, the game's own Vite
 * dev server). Design brief: docs/internal-games/buried-design.md — blocks rain into a portrait
 * well, the pile rises toward a crusher ceiling, and the streamer must keep jumping: every landing
 * crushes the top block of the column they hit. Gifted blocks are simultaneously an attack and
 * combo fuel — there is no bad gift. Born as Block Porter's `?course=buried` playtest variant; the
 * carry game was retired when this won.
 *
 * The `webhook.giftName` values MUST stay byte-identical to the keys of the game's `CONFIG.gifts`
 * table (games/web/buried/src/core/config.ts) — the game routes effects by giftName, so a rename
 * here without a game change silently turns that gift into a no-op. (Display names may differ:
 * the Glue gift renders as "Cement" in-game.)
 */
// "blocks" (add count) and "seconds" (timed effects) are EXPLICIT effect-size overrides: the host
// webhook bridge (apps/desktop/.../internal-webhook-server.ts) reads `?blocks=` / `?seconds=` into
// the LiveEvent's `amount`, which the game uses directly. They are NOT the gift `count` (the combo
// multiplier, default 1) — naming a size field `count` makes the game compute `per × count`,
// squaring the effect. The viewer-name field is keyed `nickname`: the bridge reads
// `?userName=`/`?nickname=`/`?name=`.
const viewerName = { name: "nickname", type: "both", defaultValue: "{nickname}" } as const;
const verify = { kind: "none", reason: "stub — remote-hosted; verify pending" } as const;

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hms-buried-remote",
  gameId: "game-hms-buried-remote",
  name: "Buried",
  engine: "hms-remote",
  footprint: { archetype: "no-physical" },
  mod: { port: 1024, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: {
    engine: "hms-remote",
    gameKey: "buried",
    entry: "index.html",
    // Distinct from hms-tower-stack (7311), hms-tower-stack-remote (7312), hms-stack-royale-remote
    // (7313), and hms-lets-build-up-remote (7314) — the host's loopback server registry is keyed by
    // port and shared across all hms-internal/hms-remote windows. (Buried originally claimed 7314;
    // it moved when lets-build-up landed on main first with the same port.)
    webhookPort: 7315,
    // Portrait 9:16 (TikTok-native, like the other internal games) — the well and its
    // rising pile fill the vertical frame.
    window: { width: 608, height: 1080 },
  },
  commands: [
    // ── Attack (feed the pile — and the streamer's combo economy) ─────────────
    {
      code: "add_block",
      name: "Add Block",
      description: "Drop a block into the well — more danger, more to crush.",
      category: "Attack",
      fields: [{ name: "blocks", type: "number", defaultValue: "1" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/sgfhy1l2d3", giftName: "Add Block" },
    },
    {
      code: "giant_block",
      name: "Giant Block",
      description: "A three-stomp giant slams onto the tallest column — a mini-boss.",
      category: "Attack",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/39enbwzwzi", giftName: "Giant Block" },
    },
    {
      code: "glue",
      name: "Cement",
      description: "Wet-cement the pile — nothing crushes while it holds, then the bottom layer SETS into the tower.",
      category: "Attack",
      fields: [{ name: "seconds", type: "number", defaultValue: "8" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/ost4715ey6", giftName: "Glue" },
    },
    // ── Help ──────────────────────────────────────────────────────────────────
    {
      code: "slow_mo",
      name: "Slow Mo",
      description: "Bullet-time — slow the rain for a breather.",
      category: "Help",
      fields: [{ name: "seconds", type: "number", defaultValue: "3" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/qr88dyojx8", giftName: "Slow Mo" },
    },
    // ── Sabotage ──────────────────────────────────────────────────────────────
    {
      code: "grease_patch",
      name: "Grease",
      description: "Slippery landings — stomps skid one column over.",
      category: "Sabotage",
      fields: [{ name: "seconds", type: "number", defaultValue: "10" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/i5f8j9c8lj", giftName: "Grease Patch" },
    },
    {
      code: "wind_gust",
      name: "Wind Gust",
      description: "A gust shoves the jumper's arc mid-air.",
      category: "Sabotage",
      fields: [{ name: "seconds", type: "number", defaultValue: "2" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/1ua7il244t", giftName: "Wind Gust" },
    },
    {
      code: "earthquake",
      name: "Earthquake",
      description: "The pile lurches and resettles sideways.",
      category: "Sabotage",
      fields: [{ name: "seconds", type: "number", defaultValue: "3" }, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/2spiy5z8it", giftName: "Earthquake" },
    },
    {
      // The whale gift — intended to be mapped to big-ticket donations
      // (trolly-tier). Smashes a whole region off the tower.
      code: "jackhammer",
      name: "Jackhammer",
      description: "Smash a whole region off the tower — the big-spender saboteur.",
      category: "Sabotage",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/09lxcl1bkn", giftName: "Jackhammer" },
    },
  ],
};

export default manifest;
