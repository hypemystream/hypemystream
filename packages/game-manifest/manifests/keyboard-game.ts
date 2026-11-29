import type { GameManifest } from "../src/schema";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "keyboard-game",
  // Adopted from live production (see catalog id-adoption). Prod is canonical for an existing
  // game's id; manifest + staging match prod so admin "Pull & release" reconciles by-id.
  gameId: "7e8fe214-6134-4adf-9bfe-7046e6797f47",
  name: "Keyboard Game",
  engine: "keyboard",
  mod: { port: 1024, pathPrefix: "/api", hmacRequired: false, handlerSources: [] },
  footprint: { archetype: "no-physical" },
  commands: [
    {
      code: "jump",
      name: "Jump",
      description: "jumping",
      category: "General",
      fields: [],
      enabled: true,
      verify: { kind: "none", reason: "stub — verify pending (mod source / live rig)" },
    },
  ],
};

export default manifest;
