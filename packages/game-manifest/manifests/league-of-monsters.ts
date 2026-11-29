import type { GameManifest } from "../src/schema";

// GameTik: League of Monsters: an external game. GameTik's app runs on the streamer's PC and the desktop POSTs each command
// to its local server (webhookUrl). There is no mod in this repo. Adopted verbatim from the production
// catalog on 2026-10-20 (game id, names, codes, descriptions, fields, webhook URLs), so drift and a
// release pull leave production's live rows and the streamers' mappings unchanged. Change commands here,
// not in the admin.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "league-of-monsters",
  gameId: "0b6bb647-3e6a-4f76-ac97-cd46d70dffb9",
  name: "GameTik: League of Monsters",
  engine: "http_webhook",
  mod: {
    port: 5729,
    pathPrefix: "",
    hmacRequired: false,
    handlerSources: [],
  },
  footprint: {
    archetype: "no-physical",
  },
  engineConfig: {},
  commands: [
    {
      code: "join_blue_team",
      name: "Join Blue Team",
      description: "This allows the user to join the blue team",
      category: "General",
      fields: [
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/joinBlueTeam",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
    {
      code: "join_red_team",
      name: "Join Red Team",
      description: "This allows the user to join the blue team",
      category: "General",
      fields: [
        {
          name: "username",
          type: "both",
          defaultValue: "{nickname}",
        },
      ],
      enabled: true,
      webhookUrl: "http://localhost:5729/joinRedTeam",
      verify: {
        kind: "none",
        reason: "external app (GameTik): no mod source in this repo",
      },
    },
  ],
};

export default manifest;
