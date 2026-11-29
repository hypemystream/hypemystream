import type { Command, GameManifest } from "../src/schema";
import {
  NATIVE_TWITCH_BUILD_ID,
  NATIVE_TWITCH_EFFECTS,
  type NativeTwitchEffect,
} from "./generated/seven-days-to-die-native";

// 7 Days to Die rides the game's own GameEvent sequence layer — the catalog TFP built for their
// native Twitch integration (Data/Config/gameevents.xml; see games/unity/7 Days To Die/docs/
// event-design.md). Every command is one HandleAction call with a different sequence name, and the
// handler reports the game's real accept/refuse verdict (spawns are refused inside trader safe
// zones by design). The native cooldown system belongs to the Twitch layer we bypass, so commands
// have NO game-side rate limiting — platform per-command cooldowns are the throttle.
//
// Verify note: handler-ok here means "the game accepted and queued the sequence" (the handler
// waits on the main-thread HandleAction verdict), not merely "dispatcher returned 200". Several
// commands graduate to state-diff once /api/state exposes the observables (enemy count, food/water,
// game-event flags, bloodmoon state).
const FIRST_BULK_COHORT_VISUAL_HINTS: Readonly<Record<string, string>> = {
  "buff/buff-energize": "Energize buff appears and stamina recovery visibly improves",
  "buff/buff-fast": "Movement speed visibly increases while the buff is active",
  "buff/buff-jump": "Jump height visibly increases while the buff is active",
  "buff/buff-pack-mule": "Pack Mule buff appears and carry capacity increases",
  "buff/buff-regen": "Regeneration buff appears and missing health recovers",
  "buff/buff-xpgain": "XP Gain buff appears in the active-effects list",
  "debuff/buff-blur": "The game view becomes visibly blurred",
  "debuff/buff-distort": "The game view becomes visibly distorted",
  "debuff/buff-painting": "The game view changes to the painting-style screen effect",
  "debuff/buff-slow": "Movement speed visibly decreases while the debuff is active",
  "debuff/buff-trippy": "The game view changes to the trippy screen effect",
  "effect/scare": "A randomized hostile alert sound plays from behind the streamer",
};

const FIRST_BULK_COHORT_CODES = new Set([...Object.keys(FIRST_BULK_COHORT_VISUAL_HINTS), "supply/ammo-crate0"]);

const STREAMER_SENSITIVE_RISK_FLAGS = new Set([
  "inventory-impact",
  "progression-impact",
  "quest-impact",
  "teleport",
  "vehicle-impact",
  "vision",
  "world-destructive",
]);

// HMS-side exclusions: native effects whose game-event sequence exists (so the generated catalog marks them
// `candidate-review`) but that must never be exposed to streamers. The generator derives its statuses only from
// TFP's XML, so this hand-written policy is what keeps these disabled across catalog regenerations. The mod's
// generated route stays in NativeTwitchCatalog.g.cs; a disabled catalog command is dropped from the session
// action map and the event pickers, so nothing can map or fire it.
const HMS_EXCLUDED_NATIVE_EFFECTS: Readonly<Record<string, string>> = {
  "buff/ppbonanza":
    "Excluded: Twitch chat-points buff (TwitchAddPoints) with no effect for TikTok streamers; when the 5-minute buff " +
    "ends the sequence awards points to a Twitch viewer and, with no Twitch connection, throws a " +
    "NullReferenceException every frame until the world unloads (game V3.4.0, mod 1.0.2, 2026-11-11)",
};

function nativeDesign(effect: NativeTwitchEffect): NonNullable<Command["design"]> {
  const streamerSensitive = effect.riskFlags.some((flag) => STREAMER_SENSITIVE_RISK_FLAGS.has(flag));
  const intent =
    effect.category === "Buffs" || effect.category === "Supplies" || effect.isPositive === true
      ? "help"
      : effect.category === "Debuffs"
        ? "hinder"
        : effect.category === "World"
          ? "challenge"
          : "chaos";
  const intensity = streamerSensitive ? "high" : (effect.defaultCost ?? 0) >= 1000 ? "medium" : "low";

  return {
    intent,
    intensity,
    viewerFacing: effect.description,
    streamerSensitive,
  };
}

function toNativeCommand(effect: NativeTwitchEffect): Command {
  const exclusionReason = HMS_EXCLUDED_NATIVE_EFFECTS[effect.code];
  if (exclusionReason) {
    return {
      code: effect.code,
      name: effect.name,
      description: effect.description,
      category: effect.category,
      fields: [],
      enabled: false,
      verify: { kind: "none", reason: exclusionReason },
    };
  }

  if (FIRST_BULK_COHORT_CODES.has(effect.code)) {
    const helpful = effect.code.startsWith("buff/") || effect.code.startsWith("supply/");
    const basicAmmoCrate = effect.code === "supply/ammo-crate0";
    const name = basicAmmoCrate ? "Basic Ammo Crate" : effect.name;
    const description = basicAmmoCrate
      ? "Spawns a basic tier-1 ammo supply crate near the streamer"
      : effect.description;
    return {
      code: effect.code,
      name,
      description,
      category: effect.category,
      fields: [],
      enabled: true,
      verify: basicAmmoCrate
        ? {
            kind: "state-diff",
            settleMs: 8000,
            assert: "after.world.cratesNearby > before.world.cratesNearby",
          }
        : {
            kind: "visual",
            hint: FIRST_BULK_COHORT_VISUAL_HINTS[effect.code],
          },
      design: {
        intent: helpful ? "help" : "chaos",
        intensity: "low",
        viewerFacing: description,
        streamerSensitive: !helpful,
      },
    };
  }

  if (effect.sequenceExists) {
    return {
      code: effect.code,
      name: effect.name,
      description: effect.description,
      category: effect.category,
      fields: [],
      enabled: true,
      // The shared bridge waits for and propagates HandleAction's real verdict. This proves
      // acceptance without pretending every native effect has already been watched or state-diffed.
      verify: { kind: "handler-ok" },
      design: nativeDesign(effect),
    };
  }

  return {
    code: effect.code,
    name: effect.name,
    description: effect.description,
    category: effect.category,
    fields: [],
    enabled: false,
    verify: {
      kind: "none",
      reason: `Blocked: native action references missing game-event sequence ${effect.eventName}`,
    },
  };
}

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "seven-days-to-die",
  gameId: "game-seven-days-to-die",
  name: "7 Days to Die",
  engine: "unity",
  steamAppId: "251570",
  mod: {
    stagingAutopublish: true,
    // Dedicated progressive allocation: 6091-6097 are already assigned to other
    // integrations. Do not return this TFP-native host to the shared Unity 6090 port.
    port: 6098,
    pathPrefix: "/api",
    hmacRequired: true,
    // The generated allowlist is the handler surface; T2 scans one pattern per command prefix.
    handlerSources: [
      {
        path: "games/unity/7 Days To Die/src/EmbeddedServer.Mod/NativeTwitchCatalog.g.cs",
        prefix: "spawn/",
        pattern: '\\{\\s*"spawn/([^"]+)"\\s*,\\s*"[^"]+"\\s*\\},',
      },
      {
        path: "games/unity/7 Days To Die/src/EmbeddedServer.Mod/NativeTwitchCatalog.g.cs",
        prefix: "debuff/",
        pattern: '\\{\\s*"debuff/([^"]+)"\\s*,\\s*"[^"]+"\\s*\\},',
      },
      {
        path: "games/unity/7 Days To Die/src/EmbeddedServer.Mod/NativeTwitchCatalog.g.cs",
        prefix: "effect/",
        pattern: '\\{\\s*"effect/([^"]+)"\\s*,\\s*"[^"]+"\\s*\\},',
      },
      {
        path: "games/unity/7 Days To Die/src/EmbeddedServer.Mod/NativeTwitchCatalog.g.cs",
        prefix: "supply/",
        pattern: '\\{\\s*"supply/([^"]+)"\\s*,\\s*"[^"]+"\\s*\\},',
      },
      {
        path: "games/unity/7 Days To Die/src/EmbeddedServer.Mod/NativeTwitchCatalog.g.cs",
        prefix: "buff/",
        pattern: '\\{\\s*"buff/([^"]+)"\\s*,\\s*"[^"]+"\\s*\\},',
      },
      {
        path: "games/unity/7 Days To Die/src/EmbeddedServer.Mod/NativeTwitchCatalog.g.cs",
        prefix: "world/",
        pattern: '\\{\\s*"world/([^"]+)"\\s*,\\s*"[^"]+"\\s*\\},',
      },
      {
        path: "games/unity/7 Days To Die/src/EmbeddedServer.Mod/NativeTwitchCatalog.g.cs",
        prefix: "block/",
        pattern: '\\{\\s*"block/([^"]+)"\\s*,\\s*"[^"]+"\\s*\\},',
      },
    ],
  },
  // TFP-native mod (NOT BepInEx — its bundled Harmony collides with the game's 0_TFP_Harmony;
  // see the game README). We own the whole Mods/Rarvibe folder; no shared runtime to install.
  footprint: {
    archetype: "self-contained",
    ownedFolder: "Mods/Rarvibe",
  },
  desktop: {
    detector: "steam:251570",
    ipcChannels: ["seven-days-to-die:effect", "seven-days-to-die:status"],
  },
  engineConfig: {
    engine: "unity",
    port: 6098,
    loader: {
      kind: "tfp-native",
      modFolder: "Mods/Rarvibe",
      marker: "EmbeddedServerPlugin.dll",
    },
    exeName: "7DaysToDie.exe",
    antiCheat: {
      type: "direct-exe",
      steamAppId: "251570",
      label: "Easy Anti-Cheat",
    },
  },
  commands: [
    {
      code: "spawn/zombie",
      name: "Spawn Zombie",
      description: "A random standard zombie spawns snarling next to the streamer",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        // Spawn entries are pumped over a few frames by GameEventManager.HandleSpawnUpdates.
        settleMs: 5000,
        assert: "after.world.enemiesNearby > before.world.enemiesNearby",
      },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "A zombie spawns snarling right next to the streamer.",
        streamerSensitive: false,
      },
    },
    {
      code: "spawn/horde",
      name: "Zombie Horde",
      description: "A full zombie horde converges on the streamer",
      category: "Spawns",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        // Horde members spawn in waves — give them time to materialize.
        settleMs: 8000,
        assert: "after.world.enemiesNearby > before.world.enemiesNearby",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "A full zombie horde converges on the streamer from all directions.",
        streamerSensitive: true,
      },
    },
    {
      code: "debuff/ragdoll",
      name: "Ragdoll",
      description: "Knocks the streamer's character flat like a puppet with cut strings",
      category: "Effects",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        // Assert on the sequence's phase-1 buff (buffTwitchDontBreakLeg), not the transient
        // ragdoll physics. Window form (before || after): the buff lasts ~20s and the game
        // refuses a re-fire while it's active (AddBuff idempotency), so when T3's probe
        // precedes T4 the buff may be up in `before` and expire during the settle — either
        // side of the window proves the ragdoll pipeline fired this session.
        settleMs: 4000,
        assert: "before.player.ragdollBuff === true || after.player.ragdollBuff === true",
      },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer's character collapses like a puppet mid-fight.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/jumpscare",
      name: "Jumpscare",
      description: "Plays TFP's dedicated jumpscare sting inside the streamer's head",
      category: "Effects",
      fields: [],
      enabled: true,
      verify: { kind: "visual", hint: "The dedicated in-head twitch_jumpscare sting plays" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "A sudden dedicated jumpscare sting plays inside the streamer's head.",
        streamerSensitive: true,
      },
    },
    {
      code: "supply/airdrop",
      name: "Advanced Ammo Crate",
      description: "Spawns a higher-tier ammo supply crate near the streamer",
      category: "Supplies",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3000,
        assert: "after.world.cratesNearby > before.world.cratesNearby",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "A higher-tier ammo crate appears near the streamer.",
        streamerSensitive: false,
      },
    },
    {
      code: "buff/nourish",
      name: "Nourish",
      description: "Instantly refills the streamer's food and water",
      category: "Buffs",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        // Fills to max — OR-branch keeps the assert honest when food was already full.
        assert:
          "(after.player.food >= after.player.foodMax - 1 || after.player.food > before.player.food) && (after.player.water >= after.player.waterMax - 1 || after.player.water > before.player.water)",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Food and water bars instantly refill.",
        streamerSensitive: false,
      },
    },
    {
      code: "effect/bighead",
      name: "Big Heads",
      description: "Every zombie's head balloons to bobblehead size for a while",
      category: "Effects",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        // Flag has a duration, so `before` may already be true from a recent fire —
        // assert only that the flag is up after.
        assert: "after.world.bigHeads === true",
      },
      design: {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "Every zombie's head balloons to bobblehead size.",
        streamerSensitive: false,
      },
    },
    {
      code: "world/bloodmoon",
      name: "Blood Moon",
      description: "Triggers a full blood-moon horde night — the nuclear option",
      category: "World",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        // SetHordeNight schedules the blood moon for the current day (AIDirectorBloodMoonComponent.SetForToday).
        assert: "after.world.bloodMoonDay === after.world.day",
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "The sky turns red — a full blood-moon horde night begins.",
        streamerSensitive: true,
      },
    },
    ...NATIVE_TWITCH_EFFECTS.filter((effect) => effect.manifestStatus !== "existing-enabled").map(toNativeCommand),
  ],
};

export default manifest;
