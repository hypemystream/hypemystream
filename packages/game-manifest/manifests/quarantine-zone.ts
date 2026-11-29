import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Design, Field, GameManifest } from "../src/schema";

// Quarantine Zone: The Last Check (Steam 3419520, UE 5.7, single-player). One mod serves every mode:
// the Chicago story campaign, Endless mode, the Miami Zero campaign and the drone-defense nights.
// Commands that a mode cannot honour (base supplies in Miami, zombies on a map without any, base
// gifts during drone defense) return a credited miss with the reason, never a silent no-op.
// Conflicting timed effects queue one after another (visuals, speed, size, weather); actions on the
// survivor being inspected queue for the next survivors when nobody is at the table, across days.

const attribution: Field = {
  name: "attribution",
  label: "Viewer attribution",
  type: "select",
  defaultValue: "{nickname}",
  exampleValue: "TestViewer",
  options: [
    { label: "Display name", value: "{nickname}" },
    { label: "@username", value: "@{username}" },
    { label: "Hidden", value: "hidden" },
  ],
  ui: { control: "segmented" },
};

const duration = (defaultValue: string, maximum = 600, minimum = 1): Field => ({
  name: "duration",
  label: "Duration (seconds)",
  type: "number",
  defaultValue,
  exampleValue: String(Math.max(minimum, 8)),
  minimum,
  maximum,
  step: 1,
  ui: { control: "slider" },
});

const amount = (defaultValue: string, maximum: number, label = "Amount", exampleValue = defaultValue): Field => ({
  name: "amount",
  label,
  type: "number",
  defaultValue,
  exampleValue,
  minimum: 1,
  maximum,
  step: 1,
});

const resource: Field = {
  name: "resource",
  label: "Supply",
  type: "select",
  defaultValue: "random",
  exampleValue: "food",
  options: [
    { label: "Random", value: "random" },
    { label: "Food", value: "food" },
    { label: "Fuel", value: "fuel" },
    { label: "Medicine", value: "medical" },
  ],
};

const queue: Field = {
  name: "queue",
  label: "If it does not fit",
  type: "select",
  defaultValue: "true",
  exampleValue: "true",
  options: [
    { label: "Queue the rest", value: "true" },
    { label: "Skip the rest", value: "false" },
  ],
  ui: { control: "segmented" },
};

const lethal: Field = {
  name: "lethal",
  label: "Danger",
  type: "select",
  defaultValue: "safe",
  exampleValue: "safe",
  options: [
    { label: "Soldiers rescue", value: "safe" },
    { label: "Lethal", value: "lethal" },
  ],
  ui: { control: "segmented" },
};

const weather: Field = {
  name: "weather",
  label: "Weather",
  type: "select",
  defaultValue: "random",
  exampleValue: "blizzard",
  options: [
    { label: "Random", value: "random" },
    { label: "Rain", value: "rain" },
    { label: "Thunderstorm", value: "storm" },
    { label: "Snow", value: "snow" },
    { label: "Blizzard", value: "blizzard" },
    { label: "Fog", value: "fog" },
    { label: "Dust Storm", value: "dust" },
    { label: "Clear Skies", value: "clear" },
  ],
};

// Every applied, extended or queued gift bumps its counter in state.n; misses never do.
const applied = (code: string, settleMs = 800): Command["verify"] => ({
  kind: "state-diff",
  settleMs,
  assert: `(after.n['${code}'] || 0) > ((before.n || {})['${code}'] || 0)`,
});
// Timed effects publish their key in state.effects while running (or wait in queuedEffects).
const timed = (key: string, code: string): Command["verify"] => ({
  kind: "state-diff",
  settleMs: 1000,
  assert: `(after.n['${code}'] || 0) > ((before.n || {})['${code}'] || 0) && (after.effects.some((e) => e.key === '${key}') || after.queuedEffects > 0)`,
});

const design = (
  intent: Design["intent"],
  intensity: Design["intensity"],
  viewerFacing: string,
  streamerSensitive = false,
): Design => ({ intent, intensity, viewerFacing, streamerSensitive });

type Spec = Omit<Command, "enabled" | "fields"> & { fields?: Field[] };
const cmd = (spec: Spec): Command => ({ ...spec, fields: spec.fields ?? [], enabled: true });

const commands: Command[] = [
  // Money -------------------------------------------------------------------------------------------
  cmd({
    code: "game/add-money",
    name: "Add Money",
    description: "Adds cash to the checkpoint budget.",
    category: "Money",
    fields: [amount("500", 100000, "Amount", "250")],
    verify: { kind: "state-diff", settleMs: 600, assert: "after.money - before.money === Number(params.amount)" },
    design: design("help", "low", "The commander's budget goes up."),
  }),
  cmd({
    code: "game/remove-money",
    name: "Remove Money",
    description: "Takes cash from the checkpoint budget (never below zero).",
    category: "Money",
    fields: [amount("500", 100000, "Amount", "100")],
    verify: {
      kind: "state-diff",
      settleMs: 600,
      assert: "before.money - after.money === Math.min(Number(params.amount), before.money)",
    },
    design: design("hinder", "low", "The commander's budget goes down."),
  }),
  // Base ----------------------------------------------------------------------------------------------
  cmd({
    code: "base/add-supplies",
    name: "Add Supplies",
    description:
      "Adds food, fuel or medicine to base storage. What does not fit can wait for space. Chicago and Endless.",
    category: "Base",
    fields: [resource, amount("5", 200, "Amount", "3"), queue],
    verify: applied("base/add-supplies"),
    design: design("help", "low", "Fresh supplies arrive at the base."),
  }),
  cmd({
    code: "base/remove-supplies",
    name: "Remove Supplies",
    description:
      "Takes food, fuel or medicine from base storage. A shortfall can be taken from new stock. Chicago and Endless.",
    category: "Base",
    fields: [resource, amount("5", 200, "Amount", "1"), queue],
    verify: applied("base/remove-supplies"),
    design: design("hinder", "medium", "Some supplies go missing from storage."),
  }),
  cmd({
    code: "base/power-cut",
    name: "Power Cut",
    description: "Blacks out the base. The streamer restores it with the generator lever.",
    category: "Base",
    verify: {
      kind: "state-diff",
      settleMs: 800,
      assert: "after.energy === 'blackout' && before.energy !== 'blackout'",
    },
    design: design("hinder", "medium", "The lights go out until the generator is switched back on."),
  }),
  cmd({
    code: "base/restore-power",
    name: "Restore Power",
    description: "Switches the base power back on.",
    category: "Base",
    verify: { kind: "state-diff", settleMs: 800, assert: "after.energy === 'working'" },
    design: design("help", "low", "The lights come back on."),
  }),
  cmd({
    code: "base/empty-supplies",
    name: "Empty Supplies",
    description: "Empties all food, fuel and medicine from base storage. Chicago and Endless.",
    category: "Base",
    verify: applied("base/empty-supplies"),
    design: design("hinder", "high", "The storerooms are suddenly bare.", true),
  }),
  cmd({
    code: "base/refill-supplies",
    name: "Refill Supplies",
    description: "Fills food, fuel and medicine storage to the top. Chicago and Endless.",
    category: "Base",
    verify: applied("base/refill-supplies"),
    design: design("help", "medium", "Every storeroom is stocked to the brim."),
  }),
  // Player --------------------------------------------------------------------------------------------
  cmd({
    code: "player/damage",
    name: "Damage Player",
    description: "Hurts the streamer. Never takes the last hit.",
    category: "Player",
    fields: [amount("1", 3, "Hits", "1")],
    verify: { kind: "state-diff", settleMs: 500, assert: "after.hp < before.hp && after.hp >= 1" },
    design: design("hinder", "medium", "The commander takes a hit."),
  }),
  cmd({
    code: "player/heal",
    name: "Heal Player",
    description: "Restores the streamer to full health.",
    category: "Player",
    verify: { kind: "state-diff", settleMs: 500, assert: "after.hp === after.maxHp" },
    design: design("help", "low", "The commander is patched up."),
  }),
  cmd({
    code: "player/fast-speed",
    name: "Fast Speed",
    description: "Triples the streamer's movement speed for a while.",
    category: "Player",
    fields: [duration("30")],
    verify: timed("fast", "player/fast-speed"),
    design: design("chaos", "low", "The commander zooms around the base."),
  }),
  cmd({
    code: "player/slow-speed",
    name: "Slow Speed",
    description: "Slows the streamer to a crawl for a while.",
    category: "Player",
    fields: [duration("30")],
    verify: timed("slow", "player/slow-speed"),
    design: design("hinder", "medium", "The commander can barely walk."),
  }),
  cmd({
    code: "player/auto-jump",
    name: "Auto Jump",
    description: "Makes the streamer jump non-stop for a while.",
    category: "Player",
    fields: [duration("20")],
    verify: timed("autojump", "player/auto-jump"),
    design: design("chaos", "medium", "The commander can't stop hopping."),
  }),
  // Survivors + zombies (run at the checkpoint with a survivor called) ----------------------------------
  cmd({
    code: "npc/quarantine",
    name: "Send to Quarantine",
    description: "Sends the survivor being inspected to quarantine, or the next survivor if nobody is at the table.",
    category: "Survivors",
    verify: applied("npc/quarantine"),
    design: design("chaos", "medium", "Chat decides: this one goes to quarantine."),
  }),
  cmd({
    code: "npc/block",
    name: "Send to Block",
    description:
      "Lets the survivor being inspected into the survivors block, or the next survivor if nobody is at the table.",
    category: "Survivors",
    verify: applied("npc/block"),
    design: design("chaos", "medium", "Chat decides: this one is let in."),
  }),
  cmd({
    code: "npc/liquidation",
    name: "Send to Liquidation",
    description: "Sends the survivor being inspected to liquidation, or the next survivor if nobody is at the table.",
    category: "Survivors",
    verify: applied("npc/liquidation"),
    design: design("chaos", "high", "Chat decides: this one is liquidated.", true),
  }),
  cmd({
    code: "npc/lab",
    name: "Send to Lab",
    description:
      "Sends the survivor being inspected to the laboratory, or the next survivor if nobody is at the table.",
    category: "Survivors",
    verify: applied("npc/lab"),
    design: design("chaos", "medium", "Chat decides: this one goes to the lab."),
  }),
  cmd({
    code: "npc/kill",
    name: "Kill Survivor",
    description: "The survivor being inspected is eliminated, or the next survivor if nobody is at the table.",
    category: "Survivors",
    verify: applied("npc/kill"),
    design: design("chaos", "high", "The survivor at the table drops dead.", true),
  }),
  cmd({
    code: "npc/zombify",
    name: "Turn Into Zombie",
    description:
      "The survivor being inspected collapses and a zombie rises where they stood. Soldiers step in at the last hit.",
    category: "Survivors",
    verify: applied("npc/zombify"),
    design: design("challenge", "high", "The survivor at the table turns and attacks.", true),
  }),
  cmd({
    code: "npc/attack",
    name: "Survivor Attacks",
    description: "The nearest survivor turns aggressive and the soldiers open fire.",
    category: "Survivors",
    verify: applied("npc/attack", 1500),
    design: design("chaos", "medium", "A survivor lunges at the commander and the guards react."),
  }),
  cmd({
    code: "zombie/breach",
    name: "Zombie Breach",
    description:
      "Zombies get inside the streamer's area and come for them. Soldiers drive them back at the last hit unless set to Lethal.",
    category: "Zombies",
    fields: [amount("1", 4, "Zombies", "1"), duration("30", 180, 10), lethal],
    verify: {
      kind: "state-diff",
      settleMs: 1200,
      assert: "after.breachAlive > 0 && after.effects.some((e) => e.key === 'breach')",
    },
    design: design("challenge", "high", "Zombies break into the base and go for the commander.", true),
  }),
  // Player: jail and movement --------------------------------------------------------------------------
  cmd({
    code: "player/jail",
    name: "Jail Player",
    description: "Locks the streamer in the base's own quarantine cell for a while.",
    category: "Player",
    fields: [duration("30", 300, 5)],
    verify: {
      kind: "state-diff",
      settleMs: 800,
      assert: "after.jailed === true && after.effects.some((e) => e.key === 'jail')",
    },
    design: design("hinder", "medium", "The commander ends up behind the quarantine glass."),
  }),
  cmd({
    code: "player/jailbreak",
    name: "Break Jail",
    description: "Releases the streamer from quarantine early.",
    category: "Player",
    verify: { kind: "state-diff", settleMs: 800, assert: "before.jailed === true && after.jailed === false" },
    design: design("help", "low", "The quarantine door opens early."),
  }),
  cmd({
    code: "player/teleport-random",
    name: "Random Teleport",
    description: "Teleports the streamer to a random walkable spot in the base.",
    category: "Player",
    verify: applied("player/teleport-random"),
    design: design("chaos", "medium", "The commander is whisked somewhere else in the base."),
  }),
  // World ----------------------------------------------------------------------------------------------
  cmd({
    code: "world/night",
    name: "Night Time",
    description: "Turns day into night for a while.",
    category: "World",
    fields: [duration("60")],
    verify: timed("night", "world/night"),
    design: design("chaos", "low", "Darkness falls over the checkpoint."),
  }),
  cmd({
    code: "world/weather",
    name: "Change Weather",
    description: "Switches the weather (random or chosen) for a while, then it clears back.",
    category: "World",
    fields: [weather, duration("60", 600, 10)],
    verify: applied("world/weather"),
    design: design("cosmetic", "low", "A storm, blizzard or fog rolls over the base."),
  }),
  cmd({
    code: "world/giant",
    name: "Giant Size",
    description: "Everyone around the streamer grows to giant size for a while.",
    category: "World",
    fields: [duration("30")],
    verify: timed("giant", "world/giant"),
    design: design("chaos", "medium", "Survivors, soldiers and zombies tower over the commander."),
  }),
  cmd({
    code: "world/tiny",
    name: "Tiny Size",
    description: "Everyone around the streamer shrinks to tiny size for a while.",
    category: "World",
    fields: [duration("30")],
    verify: timed("tiny", "world/tiny"),
    design: design("chaos", "medium", "Survivors, soldiers and zombies shrink to knee height."),
  }),
  cmd({
    code: "world/alarm",
    name: "Play Alarm",
    description: "Sounds the base siren for a while.",
    category: "World",
    fields: [duration("15")],
    verify: timed("alarm", "world/alarm"),
    design: design("chaos", "low", "The base siren wails."),
  }),
  // Screen (one at a time, queued in gift order) --------------------------------------------------------
  cmd({
    code: "screen/upside-down",
    name: "Upside Down Screen",
    description: "Flips the streamer's view upside down for a while.",
    category: "Screen",
    fields: [duration("15")],
    verify: timed("upside", "screen/upside-down"),
    design: design("chaos", "high", "The world turns upside down.", true),
  }),
  cmd({
    code: "screen/spin",
    name: "Spin Screen",
    description: "Slowly spins the streamer's view for a while.",
    category: "Screen",
    fields: [duration("15")],
    verify: timed("spin", "screen/spin"),
    design: design("chaos", "high", "The view slowly turns round and round.", true),
  }),
  cmd({
    code: "screen/drunk",
    name: "Drunk Screen",
    description: "Makes the streamer's view sway gently for a while.",
    category: "Screen",
    fields: [duration("15")],
    verify: timed("drunk", "screen/drunk"),
    design: design("chaos", "medium", "The view sways like the commander had one too many.", true),
  }),
  cmd({
    code: "screen/fish-eye",
    name: "Fish Eye Screen",
    description: "Stretches the streamer's view into a wide fish-eye lens for a while.",
    category: "Screen",
    fields: [duration("15")],
    verify: timed("fisheye", "screen/fish-eye"),
    design: design("chaos", "medium", "The view stretches into a wide fish-eye lens."),
  }),
  cmd({
    code: "screen/blackout",
    name: "Blackout Vision",
    description: "Fades the streamer's view to black for a while.",
    category: "Screen",
    fields: [duration("15")],
    verify: timed("blackout", "screen/blackout"),
    design: design("hinder", "high", "The commander can't see a thing."),
  }),
  cmd({
    code: "screen/spin-player",
    name: "Spin Player",
    description: "Turns the streamer round and round for a while.",
    category: "Screen",
    fields: [duration("15")],
    verify: timed("spinplayer", "screen/spin-player"),
    design: design("chaos", "medium", "The commander keeps turning in circles.", true),
  }),
  // Drone defense (credited misses outside a defense night) -----------------------------------------------
  cmd({
    code: "defense/repair-wall",
    name: "Repair Wall",
    description: "Repairs the defense wall during a drone defense night.",
    category: "Drone Defense",
    fields: [amount("25", 100, "Percent", "10")],
    verify: applied("defense/repair-wall"),
    design: design("help", "medium", "The wall gets patched up mid-wave."),
  }),
  cmd({
    code: "defense/damage-wall",
    name: "Damage Wall",
    description: "Damages the defense wall during a drone defense night. Never the final blow.",
    category: "Drone Defense",
    fields: [amount("15", 100, "Percent", "5")],
    verify: applied("defense/damage-wall"),
    design: design("hinder", "medium", "A chunk of the wall crumbles."),
  }),
  // Lethal: last so a verify-game run ends on it -------------------------------------------------------------
  cmd({
    code: "player/kill",
    name: "Kill Player",
    description: "Kills the streamer. The game offers Restart Day.",
    category: "Player",
    verify: { kind: "state-diff", settleMs: 1500, assert: "after.phase === 'dead'" },
    design: design("challenge", "high", "Game over - the day has to be replayed.", true),
  }),
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "quarantine-zone",
  gameId: "game-quarantine-zone",
  name: "Quarantine Zone: The Last Check",
  engine: "unreal",
  steamAppId: "3419520",
  mod: {
    port: 6142,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: ["game", "base", "player", "npc", "zombie", "world", "defense", "screen"].map((ns) => ({
      path: "games/unreal/Quarantine-Zone/lua/qz_handlers.lua",
      prefix: `${ns}/`,
      pattern: `credited\\("${ns}/([a-z-]+)"`,
    })),
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  engineConfig: {
    engine: "unreal",
    port: 6142,
    binariesPath: "QZSim/Binaries/Win64",
    exeName: "QZSim-Win64-Shipping.exe",
    modFolder: "HMSQuarantineZone",
    ue4ss: { variant: "stock", sourceTag: "experimental-latest", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  commands: commands.map((command) => ({ ...command, fields: [...command.fields, attribution] })),
};

export default manifest;
