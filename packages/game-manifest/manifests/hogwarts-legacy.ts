import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Field, GameManifest, HandlerSource } from "../src/schema";

// Hogwarts needs only EngineTick for ExecuteInGameThread. Disabling every other optional global hook
// avoids intercepting high-frequency engine paths (notably ProcessEvent/AActorTick) while the mod is idle.
const HOGWARTS_UE4SS_SETTINGS_PATCH = {
  ...UE4SS_SETTINGS_PATCH,
  HookProcessInternal: "0",
  HookProcessLocalScriptFunction: "0",
  HookInitGameState: "0",
  HookLoadMap: "0",
  HookCallFunctionByNameWithArguments: "0",
  HookBeginPlay: "0",
  HookEndPlay: "0",
  HookLocalPlayerExec: "0",
  HookAActorTick: "0",
  HookEngineTick: "1",
  // The bare-UMG timer panel only paints when UE4SS observes the viewport tick.
  // Keep this narrow hook; ProcessEvent and actor tick remain disabled.
  HookGameViewportClientTick: "1",
  HookUObjectProcessEvent: "0",
  HookProcessConsoleExec: "0",
  HookUStructLink: "0",
};

const HOGWARTS_DISABLED_UE4SS_MODS = [
  "CheatManagerEnablerMod",
  "ConsoleCommandsMod",
  "ConsoleEnablerMod",
  "SplitScreenMod",
  "LineTraceMod",
  "BPML_GenericFunctions",
  "BPModLoaderMod",
  "Keybinds",
];

// Handlers live in the HOT-SWAPPABLE hl_handlers.lua (main.lua is the stable bridge + /api/state
// snapshot). handlerSources must point at the file holding the `handlers["..."]` literals.
const LUA_HANDLERS = "games/unreal/Hogwarts-Legacy/lua/hl_handlers.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_HANDLERS,
  prefix: `${prefix}/`,
  pattern: `handlers\\["${prefix}/([a-z_]+)"\\]`,
});

type SliderFieldOptions = {
  name: string;
  label: string;
  defaultValue: number;
  minimum: number;
  maximum: number;
  step: number;
  suffix?: string;
};

const sliderField = ({ name, label, defaultValue, minimum, maximum, step, suffix }: SliderFieldOptions): Field => ({
  name,
  label,
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(defaultValue),
  minimum,
  maximum,
  step,
  ui: { control: "slider", ...(suffix ? { suffix } : {}) },
});

const durationField = (defaultSeconds: number, minimum = 1, maximum = 300, step = 1): Field =>
  sliderField({
    name: "duration",
    label: "Duration (seconds)",
    defaultValue: defaultSeconds,
    minimum,
    maximum,
    step,
    suffix: "seconds",
  });

const attributionField: Field = {
  name: "attribution",
  label: "Viewer attribution",
  type: "select",
  defaultValue: "{nickname}",
  options: [
    { label: "Hidden", value: "hidden" },
    { label: "Display name", value: "{nickname}" },
    { label: "@username", value: "@{username}" },
  ],
  ui: { control: "segmented" },
};

const timedFields = (
  defaultSeconds: number,
  minimum: number,
  maximum: number,
  step: number,
  ...effectFields: Field[]
): Field[] => [durationField(defaultSeconds, minimum, maximum, step), attributionField, ...effectFields];

/**
 * Hogwarts Legacy (Avalanche / WB Games, UE 4.27 "Phoenix") — the first AAA action-RPG in the
 * stack. UE4SS Lua mod with HMAC-signed HTTP on 127.0.0.1:6095. Denuvo is anti-tamper (not
 * anti-cheat) so proxy-DLL injection loads; UE4SS v3.0.1-988 attaches cleanly.
 *
 * `ue4ss.sourceTag: "experimental-latest"` is REQUIRED, not a preference: v3.0.1-988 is an
 * experimental-channel build, and that channel is a GitHub *prerelease* — an unpinned "stock"
 * resolves `/releases/latest` = stable v3.0.1, which never loads this mod (the 6095 bridge never
 * binds → ERR_CONNECTION_REFUSED on every fresh install). Dev machines mask a missing pin because
 * ensureRuntime respects a pre-existing UE4SS and skips the download entirely — the acquisition
 * path only ever runs on a customer machine that has never had UE4SS.
 *
 * Spell effects use the game's own SpellHelper:CastSpell with the PLAYER as instigator + a homing
 * projectile (instigator=target was the bug that made casts render VFX with no effect). state-diff
 * asserts reference the snapshot shape from `/api/state` (economy.galleons, player.health).
 * See games/unreal/Hogwarts-Legacy/docs/event-design.md and lua/{main,hl_handlers}.lua.
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "hogwarts-legacy",
  gameId: "game-hogwarts-legacy",
  name: "Hogwarts Legacy",
  engine: "unreal",
  steamAppId: "990080",
  mod: {
    port: 6095,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      luaHandlerSource("economy"),
      luaHandlerSource("player"),
      luaHandlerSource("camera"),
      luaHandlerSource("physics"),
      luaHandlerSource("combat"),
      luaHandlerSource("world"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: {
    ipcChannels: ["hogwarts-legacy:status"],
  },
  engineConfig: {
    engine: "unreal",
    port: 6095,
    binariesPath: "Phoenix/Binaries/Win64",
    exeName: "HogwartsLegacy.exe",
    modFolder: "HypeMyStreamMod",
    ue4ss: {
      variant: "stock",
      sourceTag: "experimental-latest",
      settingsPatch: HOGWARTS_UE4SS_SETTINGS_PATCH,
      disabledMods: HOGWARTS_DISABLED_UE4SS_MODS,
    },
    antiCheat: null,
    ipcDirs: [],
    stores: {
      /**
       * Xbox app / PC Game Pass SKU. Inspected on real hardware against package version 1.0.16.0
       * (2026-07-29):
       *  - The mutable install is <gamingRoot>\Hogwarts Legacy\Content and grants Authenticated
       *    Users Modify, so UE4SS and the mod can be installed beside the game.
       *  - MicrosoftGame.config registers Phoenix\Binaries\WinGDK\HogwartsLegacy.exe. The exe name
       *    matches Steam, but the binaries directory does not; without this override the generic
       *    Unreal detector looks under Win64 and misses the Xbox copy.
       *  - A recursive filename scan found no external anti-cheat component. Denuvo is anti-tamper,
       *    as on the already-supported Steam SKU, so this store declaration explicitly carries no
       *    anti-cheat obstacle.
       *  - Launch uses the executable registered in MicrosoftGame.config to preserve Xbox services
       *    while the colocated UE4SS proxy loads.
       */
      xbox: {
        binariesPath: "Phoenix/Binaries/WinGDK",
        // The GDK executable's version scan resolves 4.26, but its live UObject layout is 4.27.
        // Without this override UE4SS starts the bridge, then crashes on a task-graph worker.
        ue4ssSettingsPatch: { MajorVersion: "4", MinorVersion: "27" },
        antiCheat: null,
        launch: "gdk-registered-exe",
      },
    },
  },
  commands: [
    {
      code: "economy/give_galleons",
      name: "Give Galleons",
      description: "Drop Galleons straight into the streamer's purse.",
      category: "Economy",
      fields: [
        sliderField({ name: "amount", label: "Amount", defaultValue: 100, minimum: 1, maximum: 10000, step: 50 }),
        attributionField,
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.economy.galleons > before.economy.galleons",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The Galleon counter pops up as gold lands in the purse.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/heal",
      name: "Heal",
      description: "Restore the streamer's health.",
      category: "Helpful",
      fields: [
        sliderField({ name: "amount", label: "Amount", defaultValue: 200, minimum: 1, maximum: 1000, step: 25 }),
        attributionField,
      ],
      enabled: true,
      // handler-ok, not state-diff: fast out-of-combat regen + the HP cap mask the increase in /api/state.
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "A green flash — the health bar refills.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/protego",
      name: "Protego",
      description: "Grant the streamer a damage-immunity window — viewers shielding their favourite.",
      category: "Helpful",
      fields: timedFields(5, 1, 300, 1),
      enabled: true,
      // handler-ok: /api/state's player.invulnerable isn't wired to the live ObjectStateInfo flag yet.
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "A shimmering shield — the streamer can't be hurt for a few seconds.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/ignite",
      name: "Ignite",
      description: "Engulf the streamer in a converging ring of fire that burns their health down.",
      category: "Combat",
      fields: [attributionField],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Robes catch fire — a halo of flame closes in and health ticks down.",
        streamerSensitive: true,
      },
    },
    {
      code: "combat/aggro_all",
      name: "Aggro All Enemies",
      description: "Make every nearby enemy turn and attack the streamer at once.",
      category: "Combat",
      fields: [attributionField],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Every nearby enemy turns and charges the streamer at once.",
        streamerSensitive: true,
      },
    },
    {
      code: "combat/spawn_enemy",
      name: "Spawn Enemy",
      description: "Conjure a hostile enemy in front of the streamer — it turns and attacks them.",
      category: "Combat",
      fields: [
        sliderField({ name: "distance", label: "Distance", defaultValue: 450, minimum: 200, maximum: 1200, step: 50 }),
        {
          name: "kind",
          type: "select",
          defaultValue: "poacher",
          options: [
            { label: "Poacher (dark wizard)", value: "poacher" },
            { label: "Goblin", value: "goblin" },
          ],
        },
        attributionField,
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A dark wizard materialises in front of the streamer and attacks.",
        streamerSensitive: true,
      },
    },

    // ── Spell-themed disruptions cast ON the streamer ───────────────────────────
    // Each hits the streamer's own pawn (input-lock / camera-hijack / AdjustHealth),
    // not the enemies — the streamer's scramble to recover is the point. handler-ok
    // because none move a field tracked in /api/state; the handler accepting + logging
    // is the automated signal and the on-stream read is visual.
    {
      code: "combat/stun",
      name: "Stun (Stupefy)",
      description: "Stupefy the streamer — block their movement for a timed duration.",
      category: "Combat",
      fields: timedFields(10, 1, 60, 1),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer is stunned and cannot move until the timer ends.",
        streamerSensitive: false,
      },
    },
    {
      code: "combat/confuse",
      name: "Confuse (Confundo)",
      description: "Confundo the streamer — make their view drift smoothly while they can still move and look around.",
      category: "Combat",
      fields: timedFields(
        3,
        0.5,
        60,
        0.5,
        sliderField({
          name: "intensity",
          label: "Intensity",
          defaultValue: 1,
          minimum: 0.5,
          maximum: 2,
          step: 0.25,
          suffix: "×",
        }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The view drifts and sways, disorienting the streamer without locking movement.",
        streamerSensitive: false,
      },
    },
    {
      code: "combat/diffindo",
      name: "Slash (Diffindo)",
      description:
        "Diffindo the streamer — ten rapid slashes over three seconds. Healing can counter the damage, but it can be lethal.",
      category: "Combat",
      fields: [
        sliderField({ name: "damage", label: "Total Damage", defaultValue: 250, minimum: 1, maximum: 1000, step: 25 }),
        attributionField,
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing:
          "Ten visible slashes drain the streamer's health over three seconds; healing can help, but the curse can kill.",
        streamerSensitive: false,
      },
    },
    // ── Unforgivable Curses — cast ON the streamer (dark, dramatic, opt-in) ──────
    {
      code: "combat/imperius",
      name: "Mind Control (Imperio)",
      description: "Imperio the streamer — make their spells rebound onto them while they can still move freely.",
      category: "Dark Arts",
      fields: timedFields(5, 0.5, 60, 0.5),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer keeps control of movement, but spells they cast strike them as enemy attacks.",
        streamerSensitive: false,
      },
    },
    {
      code: "combat/execute",
      name: "Killing Curse (Avada Kedavra)",
      description: "Avada Kedavra the streamer — a flash of green and they drop dead (checkpoint reload). Dark/opt-in.",
      category: "Dark Arts",
      fields: [attributionField],
      enabled: true,
      // streamerSensitive: this kills the streamer outright — keep it opt-in / default-off.
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A flash of green light hits the streamer — they drop instantly.",
        streamerSensitive: true,
      },
    },
    {
      code: "combat/torture",
      name: "Torture (Crucio)",
      description: "Crucio the streamer — deal damage over time that can kill them. Dark/opt-in.",
      category: "Dark Arts",
      fields: timedFields(
        4,
        1,
        10,
        0.5,
        sliderField({ name: "damage", label: "Amount", defaultValue: 8, minimum: 1, maximum: 50, step: 1 }),
      ),
      enabled: true,
      // streamerSensitive: an Unforgivable torture curse — keep it opt-in for streamers who'd rather not.
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The streamer writhes as the torture curse chips away at their health.",
        streamerSensitive: true,
      },
    },

    // ── Expansion batch: transfiguration (player size) ──────────────────────────
    {
      code: "player/random_clothes",
      name: "Random Clothes",
      description: "Shuffle unlocked clothing appearances without changing equipped gear or stats.",
      category: "Transfiguration",
      fields: [attributionField],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer's outfit changes to a random mix of unlocked clothes.",
        streamerSensitive: false,
      },
    },
    {
      code: "player/embiggen",
      name: "Embiggen",
      description: "Balloon the streamer up to giant size (auto-reverts after a few seconds).",
      category: "Transfiguration",
      fields: timedFields(
        5,
        1,
        60,
        1,
        sliderField({
          name: "scale",
          label: "Multiplier",
          defaultValue: 2.5,
          minimum: 1.1,
          maximum: 6,
          step: 0.1,
          suffix: "×",
        }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer balloons up to giant size.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/shrink",
      name: "Shrink",
      description: "Shrink the streamer down to tiny size (auto-reverts after a few seconds).",
      category: "Transfiguration",
      fields: timedFields(
        5,
        1,
        60,
        1,
        sliderField({
          name: "scale",
          label: "Multiplier",
          defaultValue: 0.4,
          minimum: 0.1,
          maximum: 0.9,
          step: 0.05,
          suffix: "×",
        }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer shrinks down to tiny size.",
        streamerSensitive: true,
      },
    },

    // ── Chaos — physics / movement / camera (all on the streamer) ────────────────
    {
      code: "player/ragdoll",
      name: "Ragdoll",
      description: "Knock the streamer flat into ragdoll — auto-recovers after a few seconds.",
      category: "Chaos",
      fields: timedFields(
        4,
        1,
        10,
        0.5,
        sliderField({ name: "strength", label: "Intensity", defaultValue: 2, minimum: 1, maximum: 5, step: 1 }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer is knocked flat, then scrambles back up.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/broom",
      name: "Summon Broom",
      description:
        "Summon the streamer's equipped broom through the game's normal mount action; no-op where flying is unavailable.",
      category: "Chaos",
      fields: [attributionField],
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer is suddenly mounted on their broom.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/disbroom",
      name: "Broom Ejection",
      description:
        "Eject the streamer from their broom in mid-air and send them ragdolling safely toward the ground (no-op if they aren't flying).",
      category: "Chaos",
      fields: [attributionField],
      enabled: true,
      // handler-ok: broom mount/flight state isn't surfaced in /api/state. The native instant-dismount
      // ability restores possession, then ragdoll physics supplies the fall and explicit recovery.
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The streamer is instantly thrown from their broom and ragdolls toward the ground.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/fling",
      name: "Fling (Levioso)",
      description: "Levioso the streamer — fling them into the air; queued casts lift them higher before they land.",
      category: "Chaos",
      fields: [
        sliderField({ name: "height", label: "Height", defaultValue: 600, minimum: 100, maximum: 1500, step: 50 }),
        attributionField,
      ],
      enabled: true,
      // handler-ok: position isn't tracked in /api/state; the launch was Z-trace-verified in dev.
      verify: { kind: "handler-ok" },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer is flung high into the air and comes crashing back down.",
        streamerSensitive: true,
      },
    },
    {
      code: "camera/upside_down",
      name: "Upside Down",
      description: "Roll the entire game view upside down.",
      category: "Chaos",
      fields: timedFields(12, 1, 30, 1),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The entire game view flips upside down.",
        streamerSensitive: true,
      },
    },
    {
      code: "physics/low_gravity",
      name: "Low Gravity",
      description: "Make falls floaty and momentum harder to judge.",
      category: "Chaos",
      fields: timedFields(
        20,
        2,
        60,
        1,
        sliderField({
          name: "multiplier",
          label: "Gravity multiplier",
          defaultValue: 0.25,
          minimum: 0.05,
          maximum: 0.95,
          step: 0.05,
          suffix: "×",
        }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Make falls floaty and momentum harder to judge.",
        streamerSensitive: true,
      },
    },
    {
      code: "physics/high_gravity",
      name: "High Gravity",
      description: "Increase gravity for a timed duration.",
      category: "Chaos",
      fields: timedFields(
        15,
        2,
        60,
        1,
        sliderField({
          name: "multiplier",
          label: "Gravity multiplier",
          defaultValue: 2.25,
          minimum: 1.05,
          maximum: 5,
          step: 0.05,
          suffix: "×",
        }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Increase gravity for a timed duration.",
        streamerSensitive: true,
      },
    },
    {
      code: "player/camera_spin",
      name: "Camera Spin",
      description: "Whip the streamer's camera around in a dizzying spin.",
      category: "Chaos",
      fields: timedFields(
        1,
        0.5,
        10,
        0.5,
        sliderField({
          name: "intensity",
          label: "Intensity",
          defaultValue: 1.5,
          minimum: 0.5,
          maximum: 3,
          step: 0.25,
          suffix: "×",
        }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The camera whips around in a dizzying spin.",
        streamerSensitive: true,
      },
    },

    // ── Expansion batch: helpful (stealth) ──────────────────────────────────────
    {
      code: "player/vanish",
      name: "Vanish (Disillusionment)",
      description: "Disillusion the streamer — shimmer into near-invisibility for a few seconds.",
      category: "Helpful",
      fields: timedFields(5, 1, 60, 1),
      enabled: true,
      verify: { kind: "handler-ok" },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer shimmers and turns near-invisible.",
        streamerSensitive: false,
      },
    },
  ],
};

export default manifest;
