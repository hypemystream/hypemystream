import type { Command, Design, Field, GameManifest, Verify } from "../src/schema";

// The Classrooms (Steam 2099110, Xefier Games and Hillcrest Games, Unity 6000.3 IL2CPP / stock BepInEx 6 be.788).
// Found-footage horror through procedurally generated school levels; entities hunt by sight, smell and sound, and
// the streamer's own microphone draws them in. Design brief and evidence: games/unity/The Classrooms/docs/
// event-design.md. Gifts land only in the streamer's own run (solo or host); a joined client refuses them.

const MOD = "games/unity/The Classrooms/src/EmbeddedServer.Mod";

function secondsField(defaultValue: number, minimum: number, maximum: number): Field {
  return {
    name: "seconds",
    label: "Duration",
    type: "number",
    defaultValue: String(defaultValue),
    exampleValue: String(Math.min(maximum, defaultValue * 2)),
    minimum,
    maximum,
    step: 1,
    ui: { control: "input", suffix: "seconds" },
  };
}

// Shown on the in-game overlay next to the effect.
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

// One number for both what the stream hears and how far entities hear it: 1-9 Whisper (under the game's mic
// threshold, entities ignore it), 10-39 Quiet, 40-69 Normal, 70-89 Loud, 90-100 Max.
const volumeField: Field = {
  name: "volume",
  label: "Volume",
  type: "number",
  defaultValue: "50",
  exampleValue: "90",
  minimum: 1,
  maximum: 100,
  step: 1,
  ui: { control: "slider" },
};

const whereField: Field = {
  name: "where",
  label: "Where",
  type: "select",
  defaultValue: "player",
  exampleValue: "behind",
  options: [
    { label: "On the streamer", value: "player" },
    { label: "Behind the streamer", value: "behind" },
  ],
  ui: { control: "segmented" },
};

const MONSTERS: { value: string; label: string }[] = [
  { value: "random", label: "Random" },
  { value: "gangler", label: "Gangler" },
  { value: "ancient_gangler", label: "Ancient Gangler" },
  { value: "shadow_gangler", label: "Shadow Gangler" },
  { value: "mangler", label: "Mangler" },
  { value: "clown", label: "Screecho the Clown" },
  { value: "tenant", label: "The Tenant" },
  { value: "centipede", label: "Centipede" },
  { value: "smiley", label: "Smiley" },
  { value: "grinner", label: "The Grinner" },
  { value: "cursed_doll", label: "Cursed Doll" },
  { value: "hell_doll", label: "Hell Doll" },
  { value: "demon_dog", label: "Demon Dog" },
  { value: "cloaked_figure", label: "Cloaked Figure" },
  { value: "wyrm", label: "Whispering Wyrm" },
  { value: "alpha_wyrm", label: "Alpha Wyrm" },
  { value: "arachnophone", label: "Arachnophone" },
];

function monsterField(options: { value: string; label: string }[]): Field {
  return {
    name: "entity",
    label: "Monster",
    type: "select",
    defaultValue: "random",
    exampleValue: "gangler",
    options,
    ui: { control: "select" },
  };
}

function stateDiff(assert: string, settleMs = 800): Verify {
  return { kind: "state-diff", settleMs, assert };
}

/** Either the effect landed or the gift was an honest, credited miss (nothing to act on right now). */
function orMissed(assert: string, code: string): string {
  return `(${assert}) || (after.commands.misses["${code}"] || 0) > (before.commands.misses["${code}"] || 0)`;
}

function design(
  intent: Design["intent"],
  intensity: Design["intensity"],
  viewerFacing: string,
  streamerSensitive = false,
): Design {
  return { intent, intensity, viewerFacing, streamerSensitive };
}

const SHORT = "Sounds - Short";
const MEDIUM = "Sounds - Medium";
const LONG = "Sounds - Long";
const RANDOM = "Sounds - Random";
const MONSTER = "Monsters";
const PLAYER = "Player";
const FLASHLIGHT = "Flashlight";
const JAIL = "Jail";

function sound(sub: string, name: string, category: string, description: string, viewer: string): Command {
  const code = `sound/${sub}`;
  return {
    code,
    name,
    description: `${description} Loud and Max volumes bring nearby monsters to the streamer, exactly like a noise into their microphone.`,
    category,
    fields: [volumeField, whereField, attributionField],
    enabled: true,
    verify: stateDiff("after.sound.plays > before.sound.plays", 600),
    design: design("chaos", "medium", viewer),
  };
}

const commands: Command[] = [
  sound(
    "any/random",
    "Random Any Sound",
    RANDOM,
    "Plays a random sound from all of them, never the same one twice in a row.",
    "Any of the sounds, picked at random.",
  ),
  sound(
    "short/random",
    "Random Short Sound",
    SHORT,
    "Plays a random short sound, never the same one twice in a row.",
    "A random short sound.",
  ),
  sound(
    "medium/random",
    "Random Medium Sound",
    MEDIUM,
    "Plays a random medium sound, never the same one twice in a row.",
    "A random medium-length sound.",
  ),
  sound(
    "long/random",
    "Random Long Sound",
    LONG,
    "Plays a random long sound, never the same one twice in a row.",
    "A random long sound.",
  ),
  sound(
    "short/beep",
    "Beep",
    SHORT,
    "A short electronic beep plays in the game.",
    "A sharp beep cuts the silence; turn it up and something hears it.",
  ),
  sound("short/ping", "Ping", SHORT, "A bright ping plays in the game.", "A bright ping rings out in the empty halls."),
  sound(
    "short/knock",
    "Knock Knock",
    SHORT,
    "Three knocks on a wooden door play in the game.",
    "Three knocks on a door that isn't there.",
  ),
  sound("short/snap", "Twig Snap", SHORT, "A twig snaps right by the streamer.", "A twig snaps behind the streamer."),
  sound("medium/door_slam", "Door Slam", MEDIUM, "A door slams hard in the game.", "A door slams somewhere close."),
  sound(
    "medium/glass_smash",
    "Glass Smash",
    MEDIUM,
    "A pane of glass shatters in the game.",
    "Glass shatters in the dark.",
  ),
  sound(
    "medium/evil_laugh",
    "Evil Laugh",
    MEDIUM,
    "A sinister laugh plays in the game.",
    "A sinister laugh echoes down the corridor.",
  ),
  sound(
    "medium/phone_ring",
    "Phone Ring",
    MEDIUM,
    "An old telephone rings in the game.",
    "An old phone rings where no phone should be.",
  ),
  sound("medium/dog_bark", "Dog Bark", MEDIUM, "A dog barks in the game.", "A dog barks somewhere in the school."),
  sound(
    "long/school_bell",
    "School Bell",
    LONG,
    "The school bell rings for about 9 seconds.",
    "The school bell rings through every classroom.",
  ),
  sound(
    "long/fire_alarm",
    "Fire Alarm",
    LONG,
    "A fire alarm bell rings for about 6 seconds.",
    "The fire alarm goes off and won't stop.",
  ),
  sound(
    "long/siren",
    "Air Raid Siren",
    LONG,
    "An air raid siren wails for 15 seconds.",
    "An air raid siren wails over everything.",
  ),
  sound(
    "long/music_box",
    "Music Box",
    LONG,
    "A music box plays a tinkling melody for about 8 seconds.",
    "A music box starts playing in the dark.",
  ),
  sound(
    "short/duck_squeak",
    "Rubber Duck",
    SHORT,
    "A rubber duck squeaks.",
    "A rubber duck squeaks somewhere in the dark.",
  ),
  sound("short/boing", "Boing", SHORT, "A cartoon spring goes boing.", "A cartoon boing, completely out of place."),
  sound("short/clown_horn", "Clown Horn", SHORT, "A clown horn honks twice.", "Honk honk."),
  sound("short/slap", "Slap", SHORT, "A big cartoon slap.", "A sharp slap rings out."),
  sound("medium/air_horn", "Air Horn", MEDIUM, "A deafening air horn blast.", "An air horn blares through the school."),
  sound(
    "medium/sad_trombone",
    "Sad Trombone",
    MEDIUM,
    "A sad trombone plays: wah wah wahhh.",
    "Wah wah wahhh: the sound of failure.",
  ),
  sound(
    "medium/goat_scream",
    "Goat Scream",
    MEDIUM,
    "A goat screams at the top of its lungs.",
    "A goat yells like a person.",
  ),
  sound(
    "medium/record_scratch",
    "Record Scratch",
    MEDIUM,
    "A record scratches to a halt.",
    "Record scratch: wait, what?",
  ),
  sound(
    "medium/slide_whistle",
    "Slide Whistle",
    MEDIUM,
    "A slide whistle drops down the scale.",
    "A cartoon slide whistle falls.",
  ),
  sound("medium/burp", "Burp", MEDIUM, "A long, disgusting burp.", "A huge burp rolls down the hall."),
  sound("medium/scream", "Scream", MEDIUM, "A man screams in panic.", "Somebody screams nearby."),
  sound(
    "long/car_alarm",
    "Car Alarm",
    LONG,
    "A car alarm whoops for about 6 seconds.",
    "A car alarm goes off inside a school.",
  ),
  sound(
    "long/laugh_track",
    "Laugh Track",
    LONG,
    "An audience laughs and claps for about 5 seconds.",
    "The audience laughs at the streamer.",
  ),
  sound(
    "long/dial_up",
    "Dial-Up Modem",
    LONG,
    "A dial-up modem screeches for 15 seconds.",
    "A 1999 modem screeches and dials in.",
  ),
  sound("long/rooster", "Rooster", LONG, "A rooster crows twice.", "A rooster crows in the middle of the night."),
  {
    code: "entity/spawn",
    name: "Spawn Monster",
    description:
      "A monster appears out of sight 15 to 25 metres away and hunts the streamer, with the gifter's name over it. It leaves when its time is up; a duration of 0 keeps it until the streamer dies. A custom game's monster senses still apply. At most ten at once.",
    category: MONSTER,
    // 0 = until the streamer dies; 1-9 is raised to 10 by the mod.
    fields: [monsterField(MONSTERS), secondsField(60, 0, 600), attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.entities.spawned > before.entities.spawned", "entity/spawn"), 800),
    design: design("chaos", "high", "A named monster rounds the corner and comes straight for the streamer.", true),
  },
  {
    code: "entity/despawn",
    name: "Remove Monster",
    description: "The newest gifted monster vanishes. The level's own monsters are never touched.",
    category: MONSTER,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.entities.gift.length < before.entities.gift.length", "entity/despawn"), 600),
    design: design("help", "low", "The gifted monster that was closing in is suddenly gone."),
  },
  {
    code: "player/freeze",
    name: "Freeze",
    description: "The streamer can't walk or jump, but can still look around. A repeat adds time. Ends early on death.",
    category: PLAYER,
    fields: [secondsField(5, 1, 120), attributionField],
    enabled: true,
    verify: stateDiff("after.player.frozen === true && after.player.speedMultiplier === 0", 600),
    design: design("hinder", "medium", "The streamer is rooted to the spot with a FROZEN countdown."),
  },
  {
    code: "flashlight/drain",
    name: "Drain Flashlight",
    description: "The camcorder light's battery drops to empty and the light cuts out.",
    category: FLASHLIGHT,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.flashlight.battery === 0", "flashlight/drain"), 800),
    design: design("hinder", "medium", "The light dies and the battery icon turns red."),
  },
  {
    code: "flashlight/recharge",
    name: "Recharge Flashlight",
    description: "The camcorder light's battery fills to full and the light switches on.",
    category: FLASHLIGHT,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.flashlight.battery >= after.flashlight.max - 5", "flashlight/recharge"), 800),
    design: design("help", "low", "The battery icon fills and the light comes back on."),
  },
  {
    code: "player/jail",
    name: "Jail",
    description:
      "Bars rise round the streamer and hold them in place. Monsters can still walk in. A repeat adds time; it ends on death.",
    category: JAIL,
    fields: [secondsField(30, 1, 600), attributionField],
    enabled: true,
    verify: stateDiff("after.jail.active === true", 600),
    design: design("hinder", "high", "A cell of iron bars traps the streamer while the monsters keep coming."),
  },
  {
    code: "player/release",
    name: "Release From Jail",
    description: "The jail cell disappears at once.",
    category: JAIL,
    fields: [attributionField],
    enabled: true,
    verify: stateDiff(orMissed("after.jail.active === false", "player/release"), 600),
    design: design("help", "low", "The bars sink away and the streamer can run."),
  },
  {
    code: "player/jail_reduce",
    name: "Remove Jail Time",
    description: "Takes time off the jail countdown; at zero the streamer is released.",
    category: JAIL,
    fields: [secondsField(15, 1, 600), attributionField],
    enabled: true,
    verify: stateDiff(
      orMissed("after.jail.active === false || after.jail.left < before.jail.left", "player/jail_reduce"),
      600,
    ),
    design: design("help", "low", "The JAIL countdown drops."),
  },
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "the-classrooms",
  gameId: "game-the-classrooms",
  name: "The Classrooms",
  engine: "unity",
  steamAppId: "2099110",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6155,
    pathPrefix: "/api",
    hmacRequired: true,
    stagingAutopublish: true,
    handlerSources: [
      { path: `${MOD}/Sounds.cs`, prefix: "sound/", pattern: 'new SoundInfo\\("([a-z]+/[a-z_]+)"' },
      { path: `${MOD}/Sounds.cs`, prefix: "sound/", pattern: 'RegisterRandomSound\\("([a-z]+/random)"' },
      { path: `${MOD}/Entities.cs`, prefix: "entity/", pattern: 'Register\\("entity/([a-z_]+)"' },
      { path: `${MOD}/Player.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z_]+)"' },
      { path: `${MOD}/Jail.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z_]+)"' },
      { path: `${MOD}/Flashlight.cs`, prefix: "flashlight/", pattern: 'Register\\("flashlight/([a-z_]+)"' },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:2099110",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
