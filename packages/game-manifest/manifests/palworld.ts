import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Field, GameManifest, HandlerSource } from "../src/schema";

const LUA_MAIN = "games/unreal/Palworld/lua/main.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_MAIN,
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

const durationField = (defaultSeconds: number): Field =>
  sliderField({
    name: "duration",
    label: "Duration (seconds)",
    defaultValue: defaultSeconds,
    minimum: 1,
    maximum: 300,
    step: 1,
    suffix: "seconds",
  });

const attributionField: Field = {
  name: "attribution",
  label: "Viewer attribution",
  type: "select",
  defaultValue: "hidden",
  options: [
    { label: "Hidden", value: "hidden" },
    { label: "Display name", value: "{nickname}" },
    { label: "@username", value: "@{username}" },
  ],
  ui: { control: "segmented" },
};

const timedFields = (defaultSeconds: number, ...effectFields: Field[]): Field[] => [
  durationField(defaultSeconds),
  attributionField,
  ...effectFields,
];

const multiplierField = (defaultValue: number, minimum: number, maximum: number, step: number): Field =>
  sliderField({
    name: "multiplier",
    label: "Multiplier",
    defaultValue,
    minimum,
    maximum,
    step,
    suffix: "×",
  });

/**
 * Palworld (Pocketpair, UE5 + custom EAC) — UE4SS Lua mod with
 * HMAC-signed HTTP on 127.0.0.1:6091.
 *
 * Uses the Okaetsu Palworld-specific RE-UE4SS fork (experimental-palworld tag).
 * Anti-cheat: Easy Anti-Cheat (direct-exe / Steam App 1623730).
 *
 * Command codes use the standard `<namespace>/<action>` slash form shared by the
 * other unreal games (only-climb, sandwich-simulator); the Lua mod dispatches
 * them via a literal `handlers["<namespace>/<action>"]` table, so manifest<->mod
 * parity is checkable by verify-game tier-2.
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "palworld",
  gameId: "game-palworld-survival",
  name: "Palworld",
  engine: "unreal",
  steamAppId: "1623730",
  mod: {
    port: 6091,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      luaHandlerSource("chaos"),
      luaHandlerSource("time"),
      luaHandlerSource("buff"),
      luaHandlerSource("debuff"),
      luaHandlerSource("launch"),
      luaHandlerSource("teleport"),
      luaHandlerSource("size"),
      luaHandlerSource("capture"),
      luaHandlerSource("movement"),
      luaHandlerSource("physics"),
      luaHandlerSource("jump"),
      luaHandlerSource("controls"),
      luaHandlerSource("camera"),
      luaHandlerSource("screen"),
      luaHandlerSource("player"),
      luaHandlerSource("combat"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: {
    ipcChannels: ["palworld:status"],
  },
  engineConfig: {
    engine: "unreal",
    port: 6091,
    binariesPath: "Pal/Binaries/Win64",
    exeName: "Palworld-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    ue4ss: {
      variant: "okaetsu-palworld",
      sourceRepo: "Okaetsu/RE-UE4SS",
      sourceTag: "experimental-palworld",
      settingsPatch: UE4SS_SETTINGS_PATCH,
    },
    antiCheat: { type: "direct-exe", steamAppId: "1623730", label: "Easy Anti-Cheat" },
    // The mod's IPC scratch dir, removed on uninstall. (Staging carried this; the old seed override had
    // an empty list — consolidating into the manifest captures the correct value.)
    ipcDirs: ["%LOCALAPPDATA%/HypeMyStreamPalworld"],
    stores: {
      /**
       * PC Game Pass SKU (issue #1004). Verified against a real install, package version
       * 1.10.619.0 (2026-07-27):
       *  - The GDK build ships NO anti-cheat — a recursive scan of the install tree finds no
       *    EasyAntiCheat/EAC component, unlike the Steam build. Hence `antiCheat: null`, which is a
       *    statement about THIS SKU and never inherited from the Steam config above.
       *  - Binaries live under Pal/Binaries/WinGDK, so the Steam-shaped exe filter can't see this
       *    install without these overrides.
       *  - The install root is the mutable <gamingRoot>\Palworld\Content; the
       *    `WindowsApps\<Package>` path the process reports is a junction chain to it, and the dir
       *    grants Authenticated Users Modify — so the mod installs like any other copy.
       *  - Launch starts the executable registered in MicrosoftGame.config directly, which keeps
       *    Xbox services intact while still loading UE4SS from the install dir.
       */
      xbox: {
        binariesPath: "Pal/Binaries/WinGDK",
        exeName: "Palworld-WinGDK-Shipping.exe",
        antiCheat: null,
        launch: "gdk-registered-exe",
      },
    },
  },
  commands: [
    // ---- Chaos & Combat ----
    {
      code: "chaos/clear_effects",
      name: "Clear effects",
      description: "RemoveAll — wipe every active status",
      category: "Chaos & Combat",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "combat/spawn_hostile",
      name: "Hostile Lamball",
      description: "Spawn fresh hostile Lamballs near the player",
      category: "Chaos & Combat",
      fields: timedFields(
        30,
        sliderField({ name: "count", label: "Count", defaultValue: 1, minimum: 1, maximum: 5, step: 1 }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Environment ----
    {
      code: "time/dawn",
      name: "Dawn",
      description: "Set time to sunrise (06:00)",
      category: "Environment",
      fields: [attributionField],
      enabled: true,
      // TRUE game state: PalTimeManager hour (GetCurrentPalWorldTime_Hour), not mod bookkeeping (#473).
      verify: { kind: "state-diff", assert: "after.world.timeOfDay === 6" },
    },
    {
      code: "time/day",
      name: "Day",
      description: "Set time to noon (12:00)",
      category: "Environment",
      fields: [attributionField],
      enabled: true,
      verify: { kind: "state-diff", assert: "after.world.timeOfDay === 12" },
    },
    {
      code: "time/dusk",
      name: "Dusk",
      description: "Set time to sunset (18:00)",
      category: "Environment",
      fields: [attributionField],
      enabled: true,
      verify: { kind: "state-diff", assert: "after.world.timeOfDay === 18" },
    },
    {
      code: "time/night",
      name: "Night",
      description: "Set time to midnight (00:00)",
      category: "Environment",
      fields: [attributionField],
      enabled: true,
      verify: { kind: "state-diff", assert: "after.world.timeOfDay === 0" },
    },

    // ---- Player Effects (buffs) ----
    {
      code: "buff/attack",
      name: "Attack up",
      description: "AttackUp — increase damage dealt",
      category: "Player Effects",
      fields: timedFields(60),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "buff/collect",
      name: "Collect",
      description: "CollectItem — collection bonus",
      category: "Player Effects",
      fields: timedFields(60),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "buff/defense",
      name: "Defense up",
      description: "DefenseUp — reduce damage taken",
      category: "Player Effects",
      fields: timedFields(60),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "buff/heal",
      name: "Heal",
      description: "GainHP — restore health instantly",
      category: "Player Effects",
      fields: [
        sliderField({
          name: "amount",
          label: "Amount",
          defaultValue: 100,
          minimum: 1,
          maximum: 100,
          step: 1,
          suffix: "%",
        }),
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "buff/lifesteal",
      name: "Lifesteal",
      description: "LifeSteal — heal-on-attack",
      category: "Player Effects",
      fields: timedFields(60),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "buff/stamina",
      name: "Stamina",
      description: "ControlSP — stamina/SP control",
      category: "Player Effects",
      fields: timedFields(60),
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Player Effects (debuffs) ----
    {
      code: "debuff/bind",
      name: "Bind",
      description: "IvyCling — vine bind",
      category: "Player Effects",
      fields: timedFields(20),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "debuff/blind",
      name: "Blind",
      description: "Darkness — blinded",
      category: "Player Effects",
      fields: timedFields(20),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "debuff/burn",
      name: "Burn",
      description: "Burn — fire DOT",
      category: "Player Effects",
      fields: timedFields(30),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "debuff/freeze",
      name: "Freeze",
      description: "Freeze — frozen / immobile",
      category: "Player Effects",
      fields: timedFields(20),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "debuff/poison",
      name: "Poison",
      description: "Poison — DOT damage over time",
      category: "Player Effects",
      fields: timedFields(30),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "debuff/shock",
      name: "Shock",
      description: "Electrical — electrocuted",
      category: "Player Effects",
      fields: timedFields(20),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "debuff/sleep",
      name: "Sleep",
      description: "Sleep — asleep, vulnerable",
      category: "Player Effects",
      fields: timedFields(20),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "debuff/slow",
      name: "Slow",
      description: "Muddy — slowed movement",
      category: "Player Effects",
      fields: timedFields(20),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "debuff/stun",
      name: "Stun",
      description: "Stun — knocked out briefly",
      category: "Player Effects",
      fields: timedFields(8),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "debuff/wet",
      name: "Wet",
      description: "Wetness — water-soaked",
      category: "Player Effects",
      fields: timedFields(20),
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Camera, screen & player control ----
    {
      code: "camera/fisheye",
      name: "Fisheye",
      description: "Widen the camera to a warped 135-degree view",
      category: "Camera & Screen",
      fields: timedFields(
        12,
        sliderField({
          name: "fov",
          label: "Field of view",
          defaultValue: 135,
          minimum: 100,
          maximum: 170,
          step: 5,
          suffix: "°",
        }),
      ),
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.player.cameraFov > before.player.cameraFov + 10",
      },
    },
    {
      code: "camera/tunnel_vision",
      name: "Tunnel vision",
      description: "Narrow the camera to a claustrophobic 45-degree view",
      category: "Camera & Screen",
      fields: timedFields(
        12,
        sliderField({
          name: "fov",
          label: "Field of view",
          defaultValue: 45,
          minimum: 20,
          maximum: 80,
          step: 5,
          suffix: "°",
        }),
      ),
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.player.cameraFov < before.player.cameraFov - 10",
      },
    },
    {
      code: "screen/blackout",
      name: "Blackout",
      description: "Fade the player's view almost completely to black",
      category: "Camera & Screen",
      fields: timedFields(
        8,
        sliderField({
          name: "opacity",
          label: "Opacity",
          defaultValue: 96,
          minimum: 50,
          maximum: 100,
          step: 1,
          suffix: "%",
        }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "camera/upside_down",
      name: "Upside down",
      description: "Roll the camera 180 degrees",
      category: "Camera & Screen",
      fields: timedFields(
        12,
        sliderField({
          name: "angle",
          label: "Angle",
          defaultValue: 180,
          minimum: 100,
          maximum: 180,
          step: 5,
          suffix: "°",
        }),
      ),
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "Math.abs(after.player.cameraRoll) > 90",
      },
    },
    {
      code: "camera/drunk",
      name: "Drunk camera",
      description: "Make the camera sway unpredictably",
      category: "Camera & Screen",
      fields: timedFields(
        20,
        sliderField({
          name: "intensity",
          label: "Intensity",
          defaultValue: 1,
          minimum: 0.25,
          maximum: 3,
          step: 0.25,
          suffix: "×",
        }),
      ),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "controls/invert_look",
      name: "Invert look",
      description: "Reverse both camera-look axes",
      category: "Camera & Screen",
      fields: timedFields(15),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "player/ragdoll",
      name: "Ragdoll",
      description: "Collapse the player into Palworld's native alive-ragdoll action",
      category: "Player Effects",
      fields: timedFields(5),
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Size ----
    // Actor scale on the pawn, verified against the pawn's real transform
    // (state.player.scale) rather than mod bookkeeping — see #473. The windows
    // are long enough to be worth a gift but always self-reverting.
    {
      code: "size/shrink_player",
      name: "Pocket-sized",
      description: "Shrink the player to 0.4x — capsule and all",
      category: "Player Effects",
      fields: timedFields(45, multiplierField(0.4, 0.1, 0.9, 0.05)),
      enabled: true,
      verify: { kind: "state-diff", assert: "after.player.scale < before.player.scale * 0.9" },
    },
    {
      code: "size/grow_player",
      name: "Kaiju mode",
      description: "Grow the player to 2x — mind the doorways",
      category: "Player Effects",
      fields: timedFields(30, multiplierField(2, 1.1, 4, 0.1)),
      enabled: true,
      verify: { kind: "state-diff", assert: "after.player.scale > before.player.scale * 1.1" },
    },
    // Pal scale touches whichever pals are loaded around the player, so there is
    // no deterministic state field to assert on — handler-ok, with the actual
    // count logged by the mod.
    {
      code: "size/shrink_pals",
      name: "Mini pals",
      description: "Shrink every pal near the player to 0.35x",
      category: "Pals",
      fields: timedFields(45, multiplierField(0.35, 0.1, 0.9, 0.05)),
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "size/grow_pals",
      name: "Mega pals",
      description: "Grow every pal near the player to 2x",
      category: "Pals",
      fields: timedFields(45, multiplierField(2, 1.1, 4, 0.1)),
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ---- Capture odds ----
    // Changes the live world PalCaptureRate setting used by
    // BP_PalGameSetting_C:CalcCaptureRate. The aiming reticle and the eventual
    // capture roll therefore show/use the same adjusted odds before a throw.
    {
      code: "capture/boost",
      name: "Lucky spheres",
      description: "Triple the live capture rate — visible while aiming",
      category: "Pals",
      fields: timedFields(90, multiplierField(3, 1.25, 10, 0.25)),
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.world.captureRate > before.world.captureRate * 1.1",
      },
    },
    {
      code: "capture/penalty",
      name: "Cursed spheres",
      description: "Quarter the live capture rate — visible while aiming",
      category: "Pals",
      fields: timedFields(60, multiplierField(0.25, 0.05, 0.9, 0.05)),
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.world.captureRate < before.world.captureRate * 0.9",
      },
    },

    // ---- Teleport & Movement ----
    {
      code: "movement/speed_boost",
      name: "Super speed",
      description: "Increase the player's movement speed to 1.8x",
      category: "Teleport & Movement",
      fields: timedFields(30, multiplierField(1.8, 1.05, 3, 0.05)),
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.player.moveSpeedMultiplier > before.player.moveSpeedMultiplier * 1.1",
      },
    },
    {
      code: "physics/low_gravity",
      name: "Low gravity",
      description: "Reduce player gravity to 0.25x",
      category: "Teleport & Movement",
      fields: timedFields(20, multiplierField(0.25, 0.05, 0.95, 0.05)),
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.player.gravityMultiplier < before.player.gravityMultiplier * 0.9",
      },
    },
    {
      code: "physics/high_gravity",
      name: "High gravity",
      description: "Increase player gravity to 2.25x",
      category: "Teleport & Movement",
      fields: timedFields(15, multiplierField(2.25, 1.05, 5, 0.05)),
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.player.gravityMultiplier > before.player.gravityMultiplier * 1.1",
      },
    },
    {
      code: "jump/super_jump",
      name: "Super jump",
      description: "Double the player's jump strength",
      category: "Teleport & Movement",
      fields: timedFields(20, multiplierField(2, 1.05, 5, 0.05)),
      enabled: true,
      verify: {
        kind: "state-diff",
        assert: "after.player.jumpMultiplier > before.player.jumpMultiplier * 1.1",
      },
    },
    {
      code: "controls/no_jump",
      name: "No jumping",
      description: "Disable jumping entirely",
      category: "Teleport & Movement",
      fields: timedFields(10),
      enabled: true,
      verify: { kind: "state-diff", assert: "after.player.jumpDisabled === true" },
    },
    {
      code: "launch/mega",
      name: "Mega launch",
      description: "Unmistakable straight-up (Z=8000)",
      category: "Teleport & Movement",
      fields: [
        sliderField({
          name: "strength",
          label: "Strength",
          defaultValue: 1,
          minimum: 0.25,
          maximum: 3,
          step: 0.25,
          suffix: "×",
        }),
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "launch/random",
      name: "Launch random",
      description: "Random direction launch",
      category: "Teleport & Movement",
      fields: [
        sliderField({
          name: "strength",
          label: "Strength",
          defaultValue: 1,
          minimum: 0.25,
          maximum: 3,
          step: 0.25,
          suffix: "×",
        }),
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "launch/up",
      name: "Launch",
      description: "Vertical impulse — ~30 m hang time",
      category: "Teleport & Movement",
      fields: [
        sliderField({
          name: "strength",
          label: "Strength",
          defaultValue: 1,
          minimum: 0.25,
          maximum: 3,
          step: 0.25,
          suffix: "×",
        }),
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "teleport/forward",
      name: "Teleport fwd",
      description: "Crude forward hop on +X axis",
      category: "Teleport & Movement",
      fields: [
        sliderField({
          name: "distance",
          label: "Distance",
          defaultValue: 50,
          minimum: 1,
          maximum: 200,
          step: 1,
          suffix: "m",
        }),
      ],
      enabled: true,
      // Deterministic +5000 on world X (horizontal → persists, no gravity flake). TRUE actor location (#473).
      verify: { kind: "state-diff", assert: "Math.abs(after.player.position.x - before.player.position.x) > 1000" },
    },
    {
      code: "teleport/random",
      name: "Teleport",
      description: "Random teleport ~50 m on X/Y",
      category: "Teleport & Movement",
      fields: [
        sliderField({
          name: "distance",
          label: "Distance",
          defaultValue: 50,
          minimum: 1,
          maximum: 200,
          step: 1,
          suffix: "m",
        }),
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "teleport/up",
      name: "Teleport up",
      description: "Vertical teleport bump (+500 Z)",
      category: "Teleport & Movement",
      fields: [
        sliderField({
          name: "distance",
          label: "Distance",
          defaultValue: 5,
          minimum: 1,
          maximum: 200,
          step: 1,
          suffix: "m",
        }),
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
  ],
};

export default manifest;
