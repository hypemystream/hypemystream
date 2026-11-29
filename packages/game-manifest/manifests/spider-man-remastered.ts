import type { Command, Field, GameManifest, HandlerSource } from "../src/schema";

/**
 * Marvel's Spider-Man Remastered (Steam 1817070) — the first `insomniac` engine-family game.
 * Mod source: games/insomniac/Spider-Man-Remastered (own winmm.dll proxy + HypeMyStreamSpiderMan.dll,
 * loopback HTTP bridge on 9890 with the GTA HMAC session model). Every command's verify assertion reads
 * the `/status` field the handler moves; see the mod README's command table for the hook behind each.
 */

const HANDLER = "games/insomniac/Spider-Man-Remastered/src/EventEngine.cpp";
const source = (prefix: string): HandlerSource => ({
  path: HANDLER,
  prefix: `${prefix}/`,
  pattern: `"${prefix}/([a-z0-9_-]+)"`,
});

const durationOptions = [
  { label: "5 Seconds", value: "5000" },
  { label: "10 Seconds", value: "10000" },
  { label: "15 Seconds", value: "15000" },
  { label: "20 Seconds", value: "20000" },
  { label: "30 Seconds", value: "30000" },
];

const durationField = (defaultValue: string): Field => ({
  name: "duration_ms",
  label: "Duration",
  type: "select",
  defaultValue,
  options: durationOptions,
});

const nameField: Field = {
  name: "option",
  label: "Display Name",
  type: "both",
  defaultValue: "{nickname}",
  exampleValue: "{nickname}",
};

// Every command credits its gifter in the in-game overlay feed (same field as Dumb Ways to Build).
const attributionField: Field = {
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

const factionField: Field = {
  name: "option",
  label: "Gang",
  type: "select",
  defaultValue: "random",
  options: [
    { label: "Random", value: "random" },
    { label: "Inner Demons", value: "demons" },
    { label: "Maggia", value: "maggia" },
    { label: "Sable Agents", value: "sable" },
    { label: "Prisoners", value: "prisoners" },
    { label: "Hammerhead Crew", value: "hammerhead" },
    { label: "Kingpin's Men", value: "kingpin" },
  ],
};

const suitPowerField: Field = {
  name: "option",
  label: "Suit Power",
  type: "select",
  defaultValue: "random",
  options: [
    { label: "Random", value: "random" },
    { label: "Spider-Bro", value: "SpiderBro" },
    { label: "Quad Damage", value: "DoubleDamage" },
    { label: "Web Blossom", value: "DeathBlossom" },
    { label: "Iron Arms", value: "IronArms" },
    { label: "Equalizer", value: "OneHitKill" },
    { label: "Defense Shield", value: "DefenseShield" },
    { label: "Electric Punch", value: "ElectricPunch" },
    { label: "Electric Blast", value: "ElectricBlast" },
    { label: "Holo Decoy", value: "Holo Decoy" },
    { label: "Low Gravity", value: "LowGravity" },
    { label: "Blitz", value: "Velocity" },
    { label: "Spirit Fire", value: "UnstableDynamo" },
    { label: "Blur Projector", value: "BlurProjector" },
    { label: "Unrelenting Fury", value: "FinalSuitPower" },
    { label: "Concussion Punch", value: "ConcussionPunch" },
    { label: "Bullet Reflector", value: "VibraniumAlloy" },
  ],
};

const enemyCountField: Field = {
  name: "amount",
  label: "Enemies",
  type: "select",
  defaultValue: "6",
  options: [
    { label: "2", value: "2" },
    { label: "4", value: "4" },
    { label: "6", value: "6" },
    { label: "8", value: "8" },
  ],
};

type Spec = {
  code: string;
  name: string;
  description: string;
  category: string;
  fields?: Field[];
  verify: Command["verify"];
  intent: "chaos" | "help" | "hinder" | "cosmetic" | "social" | "challenge";
  intensity: "low" | "medium" | "high";
  sensitive?: boolean;
};

// FOV holds re-locate the camera objects first (~1.5 s scan), so the camera commands settle for 3 s.
const stateDiff = (assert: string, settleMs = 750): Command["verify"] => ({ kind: "state-diff", settleMs, assert });

const specs: Spec[] = [
  {
    code: "time/bullet-time",
    name: "Bullet Time",
    description: "Slows the whole world to a crawl for a few seconds.",
    category: "World",
    fields: [durationField("10000")],
    verify: stateDiff("after.timeScale < 0.5 && before.timeScale >= 0.9"),
    intent: "chaos",
    intensity: "medium",
  },
  {
    code: "world/moon-gravity",
    name: "Moon Gravity",
    description: "Gravity drops to a third: leaps carry a block and swings float.",
    category: "World",
    fields: [durationField("20000")],
    verify: stateDiff("after.gravityScale < 0.5 && after.jumpHeight > before.jumpHeight * 2"),
    intent: "chaos",
    intensity: "high",
  },
  {
    code: "world/time-of-day",
    name: "Time Skip",
    description: "Time jumps ahead: morning, sunset, night, comic-book style.",
    category: "World",
    // Lighting streams in over a few seconds before the current mode reads back.
    verify: stateDiff("after.lightingMode !== before.lightingMode", 5000),
    intent: "cosmetic",
    intensity: "low",
  },
  {
    code: "hero/heal",
    name: "Heal",
    description: "Health snaps back to full.",
    category: "Health & Combat",
    verify: stateDiff("after.heroHealth >= after.heroMaxHealth - 0.01"),
    intent: "help",
    intensity: "low",
  },
  {
    code: "hero/one-hp",
    name: "One HP",
    description: "Health drops to the last sliver.",
    category: "Health & Combat",
    // Health regenerates out of combat (1 -> ~9 within the 750 ms settle), so assert the drop, not "exactly 1".
    verify: stateDiff("after.heroHealth < before.heroHealth * 0.25 && before.heroHealth > 10"),
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "hero/invulnerable",
    name: "Invulnerable",
    description: "Hits bounce off for a while.",
    category: "Health & Combat",
    fields: [durationField("20000")],
    verify: stateDiff("after.invulnerable === true"),
    intent: "help",
    intensity: "low",
  },
  {
    code: "hero/paper-suit",
    name: "Paper Suit",
    description: "Every hit hurts triple.",
    category: "Health & Combat",
    fields: [durationField("15000")],
    verify: stateDiff("after.paperSuit === true"),
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "hero/glass-cannon",
    name: "Glass Cannon",
    description: "One-punch knockouts: every thug drops in a single hit, guard or no guard.",
    category: "Health & Combat",
    fields: [durationField("15000")],
    verify: stateDiff("after.glassCannon === true"),
    intent: "help",
    intensity: "medium",
  },
  {
    code: "hero/yeet",
    name: "Yeet",
    description: "Spidey is launched sixty metres straight up.",
    category: "Spidey Moves",
    verify: stateDiff("after.yeets > before.yeets && after.yeetPeakY > before.heroY + 20", 1500),
    intent: "chaos",
    intensity: "medium",
  },
  {
    code: "hero/random-warp",
    name: "Random Warp",
    description: "Hops to a random spot about 30 yards along the path.",
    category: "Spidey Moves",
    verify: stateDiff("after.warps > before.warps"),
    intent: "chaos",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "hero/suit-roulette",
    name: "Suit Roulette",
    description: "The suit changes to a random look until the next roll.",
    category: "Spidey Moves",
    verify: stateDiff("after.suitEquippedId !== before.suitEquippedId"),
    intent: "cosmetic",
    intensity: "low",
  },
  {
    code: "camera/fisheye",
    name: "Fisheye",
    description: "The camera goes ultra-wide and the buildings bend.",
    category: "Screen & Camera",
    fields: [durationField("20000")],
    verify: stateDiff("after.cameraFov > 100 && before.cameraFov < 100", 3000),
    intent: "cosmetic",
    intensity: "medium",
  },
  {
    code: "camera/tunnel-vision",
    name: "Tunnel Vision",
    description: "The camera clamps to a narrow slit: swinging blind.",
    category: "Screen & Camera",
    fields: [durationField("15000")],
    verify: stateDiff("after.cameraFov < 50 && before.cameraFov > 50", 3000),
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "camera/dizzy",
    name: "Dizzy",
    description: "The camera slowly swims in and out.",
    category: "Screen & Camera",
    fields: [durationField("10000")],
    verify: stateDiff("after.dizzy === true", 3000),
    intent: "chaos",
    intensity: "low",
  },
  {
    code: "screen/blackout",
    name: "Blackout",
    description: "The screen fades to black for a few seconds.",
    category: "Screen & Camera",
    fields: [durationField("5000")],
    verify: stateDiff("after.blackout === true"),
    intent: "chaos",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "screen/hud-glitch",
    name: "HUD Glitch",
    description: "Static and scanlines roll across the screen.",
    category: "Screen & Camera",
    fields: [durationField("10000")],
    verify: stateDiff("after.hudGlitch === true"),
    intent: "cosmetic",
    intensity: "low",
  },
  {
    code: "social/shoutout",
    name: "Shoutout",
    description: "The gifter's name shows up as an in-game text message.",
    category: "Screen & Camera",
    fields: [nameField],
    verify: stateDiff("after.shoutouts > before.shoutouts"),
    intent: "social",
    intensity: "low",
  },
  {
    code: "crowd/panic",
    name: "Crowd Panic",
    description: "Every pedestrian in view screams and runs.",
    category: "World",
    fields: [durationField("15000")],
    verify: stateDiff("after.panic === true"),
    intent: "chaos",
    intensity: "medium",
  },
  {
    code: "crowd/ghost-town",
    name: "Ghost Town",
    description: "Pedestrians vanish: empty Manhattan.",
    category: "World",
    fields: [durationField("20000")],
    verify: stateDiff("after.pedestriansEnabled === false && before.pedestriansEnabled === true"),
    intent: "cosmetic",
    intensity: "low",
  },
  {
    code: "crime/right-now",
    name: "Crime Right Now",
    description: "A random crime triggers immediately.",
    category: "Enemies",
    verify: stateDiff("after.crimeTimer < before.crimeTimer", 300),
    intent: "challenge",
    intensity: "medium",
  },
  {
    code: "spawn/thug-ambush",
    name: "Thug Ambush",
    description: "Thugs drop in around Spidey and attack.",
    category: "Enemies",
    fields: [enemyCountField],
    verify: stateDiff("after.spawns > before.spawns"),
    intent: "chaos",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "hero/infinite-focus",
    name: "Infinite Focus",
    description: "The focus bar fills and stays full: chain finishers and heals.",
    category: "Health & Combat",
    fields: [durationField("20000")],
    verify: stateDiff("after.infiniteFocus === true", 500),
    intent: "help",
    intensity: "low",
  },
  {
    code: "hero/suit-power",
    name: "Suit Power",
    description: "Fires a suit power on the spot: Spider-Bro, Quad Damage, Web Blossom and more.",
    category: "Health & Combat",
    fields: [suitPowerField],
    verify: stateDiff("after.suitPowers > before.suitPowers", 500),
    intent: "help",
    intensity: "medium",
  },
  {
    code: "world/big-heads",
    name: "Big Heads",
    description: "Everyone in New York gets a comically huge head for a while.",
    category: "World",
    fields: [durationField("20000")],
    verify: stateDiff("after.bigHeads === true", 500),
    intent: "cosmetic",
    intensity: "low",
  },
  {
    code: "hero/backflip",
    name: "Backflip",
    description: "Spidey busts out a backflip on the spot.",
    category: "Spidey Moves",
    verify: stateDiff("after.heroAnims > before.heroAnims", 500),
    intent: "cosmetic",
    intensity: "low",
  },
  {
    code: "hero/emote",
    name: "Emote",
    description: "Spidey stops to wave, salute, finger-gun or reassure the crowd.",
    category: "Spidey Moves",
    verify: stateDiff("after.heroAnims > before.heroAnims", 500),
    intent: "cosmetic",
    intensity: "low",
  },
  {
    code: "hero/web-snap",
    name: "Web Snap",
    description: "For a while, every web swing snaps a moment in and Spidey drops.",
    category: "Spidey Moves",
    fields: [durationField("15000")],
    verify: stateDiff("after.webSnap === true", 500),
    intent: "hinder",
    intensity: "medium",
  },
  {
    code: "hero/giant",
    name: "Giant Spidey",
    description: "Spidey grows to twice his size for a while.",
    category: "Spidey Moves",
    fields: [durationField("20000")],
    verify: stateDiff("after.heroScale > 1.5", 500),
    intent: "cosmetic",
    intensity: "medium",
  },
  {
    code: "hero/tiny",
    name: "Tiny Spidey",
    description: "Spidey shrinks to a pocket-sized hero for a while.",
    category: "Spidey Moves",
    fields: [durationField("20000")],
    verify: stateDiff("after.heroScale < 0.6", 500),
    intent: "cosmetic",
    intensity: "medium",
  },
  {
    code: "spawn/gang-ambush",
    name: "Gang Ambush",
    description: "A gang from the story jumps Spidey: demons, Maggia, Sable, prisoners and more.",
    category: "Enemies",
    fields: [factionField, enemyCountField],
    verify: stateDiff("after.spawns > before.spawns"),
    intent: "chaos",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "spawn/sniper-nest",
    name: "Sniper Nest",
    description: "A pair of enemies takes position nearby.",
    category: "Enemies",
    verify: stateDiff("after.spawns > before.spawns"),
    intent: "hinder",
    intensity: "high",
    sensitive: true,
  },
  {
    code: "bot/civil-war",
    name: "Civil War",
    description: "Enemies turn on each other.",
    category: "Enemies",
    fields: [durationField("15000")],
    verify: stateDiff("after.civilWar === true && after.civilWarBots > 0", 500),
    intent: "help",
    intensity: "medium",
  },
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "spider-man-remastered",
  gameId: "game-spider-man-remastered",
  name: "Marvel's Spider-Man Remastered",
  engine: "insomniac",
  steamAppId: "1817070",
  mod: {
    stagingAutopublish: false,
    port: 9890,
    pathPrefix: "",
    hmacRequired: true,
    handlerSources: ["time", "world", "hero", "camera", "screen", "social", "crowd", "crime", "spawn", "bot"].map(
      source,
    ),
    sourceDir: "games/insomniac/Spider-Man-Remastered",
  },
  footprint: {
    archetype: "interleaved",
    installRootFrom: "installPath",
  },
  desktop: {
    detector: "steam:1817070",
    ipcChannels: [],
  },
  engineConfig: {
    engine: "insomniac",
    steamAppId: "1817070",
    port: 9890,
    exeName: "Spider-Man.exe",
    modFiles: ["winmm.dll", "HypeMyStreamSpiderMan.dll"],
  },
  commands: specs.map((spec) => ({
    code: spec.code,
    name: spec.name,
    description: spec.description,
    category: spec.category,
    fields: [...(spec.fields ?? []), attributionField],
    enabled: true,
    verify: spec.verify,
    design: {
      intent: spec.intent,
      intensity: spec.intensity,
      viewerFacing: spec.description,
      streamerSensitive: spec.sensitive ?? false,
    },
  })),
};

export default manifest;
