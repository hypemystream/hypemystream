import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Field, GameManifest, HandlerSource } from "../src/schema";

const LUA_HANDLERS = "games/unreal/Climb-With-Wheelbarrow/lua/cww_handlers.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_HANDLERS,
  prefix: `${prefix}/`,
  pattern: `handlers\\["${prefix}/([a-z_]+)"\\]`,
});

const num = (name: string, defaultValue: number, minimum?: number, maximum?: number): Field => ({
  name,
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(defaultValue),
  minimum,
  maximum,
});

const intensity = (name: string, values: [number, number, number, number, number]): Field => ({
  name,
  label: "Intensity",
  type: "select",
  defaultValue: String(values[2]),
  exampleValue: String(values[3]),
  options: [
    { label: "Ultra Low", value: String(values[0]) },
    { label: "Low", value: String(values[1]) },
    { label: "Medium", value: String(values[2]) },
    { label: "High", value: String(values[3]) },
    { label: "Extreme", value: String(values[4]) },
  ],
});

const direction = (): Field => ({
  name: "direction",
  label: "Direction",
  type: "select",
  defaultValue: "1",
  exampleValue: "-1",
  options: [
    { label: "Left", value: "-1" },
    { label: "Right", value: "1" },
  ],
});

const sensitive = new Set([
  "physics/big_launch",
  "physics/moon_hop",
  "time/hyper",
  "camera/upside_down",
  "cargo/drop_brick",
  "checkpoint/restart",
]);

const helpful = new Set([
  "physics/brake",
  "physics/bunny_hop",
  "time/slow",
  "cargo/add_brick",
  "checkpoint/next",
  "checkpoint/previous",
]);

function command(code: string, name: string, description: string, category: string, fields: Field[] = []): Command {
  const isSensitive = sensitive.has(code);
  const cosmetic = ["Camera", "Screen", "HUD", "Audio", "Social"].includes(category);
  return {
    code,
    name,
    description,
    category,
    fields,
    enabled: true,
    verify: { kind: "log-match", pattern: code },
    design: {
      intent: helpful.has(code) ? "help" : cosmetic ? "cosmetic" : "chaos",
      intensity: isSensitive ? "high" : category === "Physics" || category === "Checkpoints" ? "medium" : "low",
      viewerFacing: description,
      streamerSensitive: isSensitive,
    },
  };
}

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "climb-with-wheelbarrow",
  gameId: "game-climb-with-wheelbarrow",
  name: "Climb With Wheelbarrow",
  engine: "unreal",
  steamAppId: "1108090",
  mod: {
    port: 6097,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      luaHandlerSource("physics"),
      luaHandlerSource("time"),
      luaHandlerSource("camera"),
      luaHandlerSource("screen"),
      luaHandlerSource("cargo"),
      luaHandlerSource("checkpoint"),
      luaHandlerSource("avatar"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  desktop: { ipcChannels: ["climb-with-wheelbarrow:status"] },
  engineConfig: {
    engine: "unreal",
    port: 6097,
    binariesPath: "TB/Binaries/Win64",
    exeName: "TB-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    ue4ss: {
      variant: "stock",
      sourceTag: "experimental-latest",
      settingsPatch: UE4SS_SETTINGS_PATCH,
    },
    antiCheat: null,
    ipcDirs: [],
  },
  commands: [
    command("physics/shove", "Shove", "Shove the wheelbarrow sideways.", "Physics", [
      direction(),
      intensity("force", [50, 200, 450, 800, 1200]),
    ]),
    command("physics/spin", "Spin", "Spin the wheelbarrow clockwise or counter-clockwise.", "Physics", [
      direction(),
      intensity("speed", [30, 120, 240, 480, 720]),
    ]),
    command("physics/brake", "Emergency Brake", "Stop linear and angular wheelbarrow momentum.", "Physics"),
    command("time/slow", "Slow Motion", "Drop the climb into dramatic slow motion, then restore it.", "Time", [
      num("scale", 0.35, 0.15, 0.8),
      num("duration", 5, 1, 12),
    ]),
    command("camera/fisheye", "Fisheye", "Widen the camera into a fisheye view temporarily.", "Camera", [
      num("fov", 135, 105, 155),
      num("duration", 6, 1, 15),
    ]),
    command("screen/blur", "Blurred Vision", "Blur the screen with native post-processing temporarily.", "Screen", [
      num("strength", 2, 0.5, 4),
      num("duration", 5, 1, 12),
    ]),
    command("physics/boost", "Boost", "Launch the wheelbarrow forward.", "Physics", [
      intensity("force", [100, 300, 550, 850, 1200]),
    ]),
    command("physics/reverse_thrust", "Reverse Thrust", "Launch the wheelbarrow backward.", "Physics", [
      intensity("force", [100, 250, 500, 800, 1100]),
    ]),
    command("physics/bunny_hop", "Bunny Hop", "Pop the complete wheelbarrow assembly upward.", "Physics", [
      intensity("force", [120, 240, 360, 520, 700]),
    ]),
    command("physics/big_launch", "Big Launch", "Send the wheelbarrow forward and high into the air.", "Physics", [
      intensity("force", [350, 500, 800, 1000, 1200]),
    ]),
    command(
      "physics/wheel_wobble",
      "Wheel Wobble",
      "Rock the wheelbarrow through alternating angular impulses.",
      "Physics",
      [intensity("strength", [25, 55, 90, 150, 220])],
    ),
    command("physics/sticky", "Sticky Wheels", "Apply strong damping temporarily.", "Physics", [
      num("damping", 10, 3, 30),
      num("duration", 6, 1, 15),
    ]),
    command("physics/ice", "Icy Wheels", "Remove most damping temporarily for slippery handling.", "Physics", [
      num("duration", 7, 1, 15),
    ]),
    command("physics/heavy", "Heavy Wheelbarrow", "Increase the wheelbarrow mass temporarily.", "Physics", [
      num("scale", 4, 1.5, 8),
      num("duration", 7, 1, 15),
    ]),
    command("physics/featherweight", "Featherweight", "Reduce the wheelbarrow mass temporarily.", "Physics", [
      num("scale", 0.3, 0.1, 0.75),
      num("duration", 7, 1, 15),
    ]),
    command("physics/moon_hop", "Moon Hop", "Disable gravity briefly and launch upward.", "Physics", [
      intensity("force", [150, 250, 380, 500, 650]),
      num("duration", 4, 1, 8),
    ]),
    command("physics/wheel_lock", "Wheel Lock", "Lock angular motion temporarily.", "Physics", [
      num("duration", 5, 1, 12),
    ]),
    command("time/hyper", "Hyper Speed", "Accelerate the entire simulation temporarily.", "Time", [
      num("scale", 1.5, 1.1, 1.8),
      num("duration", 5, 1, 10),
    ]),
    command("time/freeze_frame", "Freeze Frame", "Nearly freeze the world for a dramatic beat.", "Time", [
      num("duration", 0.8, 0.25, 1.5),
    ]),
    command("camera/tunnel_vision", "Tunnel Vision", "Narrow the camera field of view temporarily.", "Camera", [
      num("fov", 55, 35, 75),
      num("duration", 6, 1, 15),
    ]),
    command("camera/zoom_pulse", "Zoom Pulse", "Pulse repeatedly between narrow and wide FOV.", "Camera", [
      intensity("amplitude", [10, 20, 30, 42, 55]),
    ]),
    command("camera/drunk", "Drunk Camera", "Sway the camera pitch, yaw, and roll temporarily.", "Camera", [
      intensity("strength", [2, 5, 8, 12, 18]),
      num("duration", 5, 1, 10),
    ]),
    command("camera/laggy", "Laggy Camera", "Enable strong position and rotation camera lag temporarily.", "Camera", [
      num("speed", 1, 0.25, 3),
      num("duration", 6, 1, 15),
    ]),
    command("camera/upside_down", "Upside-Down Camera", "Roll the camera upside down temporarily.", "Camera", [
      num("duration", 5, 1, 10),
    ]),
    command("cargo/add_brick", "Add Brick", "Add visible cargo while keeping native flags synchronized.", "Cargo", [
      num("amount", 1, 1, 5),
    ]),
    command("cargo/drop_brick", "Drop Brick", "Remove visible cargo from the wheelbarrow.", "Cargo", [
      num("amount", 1, 1, 5),
    ]),
    command(
      "checkpoint/next",
      "Next Checkpoint",
      "Teleport to the next checkpoint and make it the new respawn point.",
      "Checkpoints",
    ),
    command(
      "checkpoint/previous",
      "Previous Checkpoint",
      "Teleport back one checkpoint and make it the new respawn point.",
      "Checkpoints",
    ),
    command(
      "checkpoint/restart",
      "Restart Game",
      "Restart the current game through Unreal's native RestartLevel path.",
      "Checkpoints",
    ),
    command(
      "avatar/invisible",
      "Invisible Player",
      "Make the player invisible temporarily without disabling collision or physics.",
      "Avatar",
      [num("duration", 6, 1, 15)],
    ),
  ],
};

export default manifest;
