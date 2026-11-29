import type { GameManifest } from "../src/schema";

const viewerName = { name: "nickname", type: "both", defaultValue: "{nickname}" } as const;
const blockAmount = { name: "amount", type: "number", defaultValue: "10", exampleValue: "10" } as const;
const verify = { kind: "none", reason: "stub - remote-hosted; verify pending" } as const;

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hms-stack-battle-remote",
  gameId: "game-hms-stack-battle-remote",
  name: "Stack Battle",
  engine: "hms-remote",
  footprint: { archetype: "no-physical" },
  mod: { port: 1024, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: {
    engine: "hms-remote",
    gameKey: "stack-battle",
    entry: "index.html",
    webhookPort: 7316,
    window: { width: 702, height: 1040, fullscreen: true },
  },
  commands: [
    {
      code: "add_blocks",
      name: "Add Blocks",
      description: "Add blocks to this player's tower.",
      category: "Battle",
      fields: [blockAmount, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/ab7k3m2q9x", giftName: "Add Blocks" },
    },
    {
      code: "remove_blocks",
      name: "Remove Blocks",
      description: "Remove blocks from this player's tower, stopping at the base.",
      category: "Battle",
      fields: [blockAmount, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/rb4n8v6c2p", giftName: "Remove Blocks" },
    },
    {
      code: "save",
      name: "Save",
      description: "Cancel this player's active 60-second reset countdown.",
      category: "Game Control",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/s5mv29ckr1", giftName: "Save" },
    },
    {
      code: "reset",
      name: "Reset",
      description: "Start a 60-second save countdown; expiry loses the round.",
      category: "Game Control",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/g8fz63tlh4", giftName: "Reset" },
    },
    {
      code: "random_event",
      name: "Random Event",
      description: "Fire a weighted-random set-piece (Pattern Lock / Simon / Quick Draw / ...).",
      category: "Game",
      fields: [viewerName],
      enabled: true,
      verify,
      webhook: { path: "/v8r2m6q4ke", giftName: "Random Event" },
    },
    {
      code: "steal_blocks",
      name: "Steal Blocks",
      description: "Open the Royal Rift and steal the specified number of blocks from the opponent.",
      category: "Battle",
      fields: [blockAmount, viewerName],
      enabled: true,
      verify,
      webhook: { path: "/sb7r4k2pqm", giftName: "Steal Blocks" },
    },
    {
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
