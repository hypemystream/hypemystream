import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// The Game of Sisyphus (Steam 2904890, cream; Unity 2022.3 Mono / BepInEx 5). Push a boulder up a 7.4 km mountain road;
// let go and it rolls back down. There is no death — every hinder costs metres (the game autosaves every 5 s, so they
// stay lost) and every help gains them. Design brief: games/unity/The Game of Sisyphus/docs/event-design.md.
// Commands run in both solo modes (classic and new controls). The multiplayer race is not supported yet: gifts there
// are refused with a clear reason (wave 2: host-only, through the race's own Mirror server).

// Every command credits its gifter on the mod's HUD feed; timed ones also on their countdown chip.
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

const duration = (value: number, minimum: number, maximum: number): Field => ({
  name: "duration",
  label: "Duration",
  type: "number",
  defaultValue: String(value),
  exampleValue: String(value),
  minimum,
  maximum,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
});

const metres = (value: number, minimum: number, maximum: number): Field => ({
  name: "metres",
  label: "Distance",
  type: "number",
  defaultValue: String(value),
  exampleValue: String(value),
  minimum,
  maximum,
  step: 5,
  ui: { control: "slider", suffix: "metres" },
});

// How hard the push shoves are (ShoveCommands.cs). Measured at 150 m with Sisyphus idle: sideways 1.6 / 3.2 / 7.5 m,
// downhill 10.8 / 16.9 / 35.9 m of rollback; Strong also knocks the boulder out of his hands for 1.2 s.
const shoveStrength: Field = {
  name: "strength",
  label: "Strength",
  type: "select",
  defaultValue: "medium",
  exampleValue: "medium",
  options: [
    { label: "Light", value: "light" },
    { label: "Medium", value: "medium" },
    { label: "Strong", value: "strong" },
  ],
  ui: { control: "segmented" },
};

// How dark Darken Screen gets: how small the lit circle is (ScreenCommands.cs DarkLevel).
const darknessLevel: Field = {
  name: "level",
  label: "Darkness",
  type: "select",
  defaultValue: "dark",
  exampleValue: "dark",
  options: [
    { label: "Dim", value: "dim" },
    { label: "Dark", value: "dark" },
    { label: "Pitch black", value: "pitch" },
  ],
  ui: { control: "segmented" },
};

const state = (assert: string, settleMs = 600): Verify => ({ kind: "state-diff", settleMs, assert });
// A timed gift landed when its timer in /api/state went up: a fresh start, or more time on one already running (a
// plain "> 0" also passes when an earlier gift's timer is still counting down).
const timerUp = (key: string) => `(after.timers["${key}"] || 0) > (before.timers["${key}"] || 0)`;
// Effects that fight each other (zoom in/out; flip/spin/wobble; freeze/ice) run one at a time: a gift for the other one
// waits in /api/state's queue and starts when the running one ends (EffectQueue.cs).
const queuedUp = (key: string) => `(after.queue["${key}"] || 0) > (before.queue["${key}"] || 0)`;
const timer = (key: string, settleMs = 600): Verify => state(`${timerUp(key)} || ${queuedUp(key)}`, settleMs);

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const BOULDER = "Boulder";
const SISYPHUS = "Sisyphus";
const HAZARDS = "Hazards";
const JAIL = "Jail";

const commands: Command[] = [
  command(
    "boulder/push-up",
    "Push Boulder Up",
    "A divine shove rolls the boulder the chosen distance up the road on its own. The streamer has to run to catch it.",
    BOULDER,
    [metres(20, 5, 60)],
    state("after.effects.push || after.rock.progress > before.rock.progress + 4", 1500),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The boulder rolls uphill by itself at a steady pace while Sisyphus chases after it.",
      streamerSensitive: false,
    },
  ),
  command(
    "boulder/roll-back",
    "Roll Boulder Back",
    "Sends the boulder and Sisyphus back down the road by the chosen distance. The game autosaves, so the lost distance stays lost. Missed at the very bottom or while Sisyphus is in jail.",
    BOULDER,
    [metres(30, 5, 200)],
    state("after.rock.progress < before.rock.progress - 4 || before.rock.progress < 25 || before.jail.jailed"),
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "Quick fade from black: the boulder and Sisyphus are further down the mountain.",
      streamerSensitive: true,
    },
  ),
  command(
    "boulder/return",
    "Bring Boulder Back",
    "The boulder rolled away or fell? It's set down right in front of Sisyphus, wherever he is. Missed if it's already with him or while he's in jail.",
    BOULDER,
    [],
    state("after.player.distanceToRock < 6 || before.player.distanceToRock < 8 || before.jail.jailed"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "A quick fade and the runaway boulder is back in Sisyphus's hands.",
      streamerSensitive: false,
    },
  ),
  ...shoveCommands(),
  command(
    "boulder/freeze",
    "Freeze Boulder",
    "For the chosen time the boulder can't roll back down. Pushing it up still works, so the streamer can rest or race ahead.",
    BOULDER,
    [duration(10, 3, 60)],
    timer("freeze"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "A Freeze Boulder timer appears and the boulder stops dead instead of rolling back.",
      streamerSensitive: false,
    },
  ),
  command(
    "boulder/ice",
    "Icy Ground",
    "The ground turns to ice: the boulder slides from side to side and creeps downhill, so the streamer has to steer to keep hold of it.",
    BOULDER,
    [duration(10, 3, 60)],
    timer("ice"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The boulder skates left and right and slips back while Sisyphus fights to steer it.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/drop-boulder",
    "Drop Boulder",
    "Sisyphus stumbles, lets go and can't grab the boulder again for the chosen time while it starts rolling back. Missed if he isn't holding it.",
    SISYPHUS,
    [duration(3, 1, 10)],
    state(`${timerUp("drop")} || !before.player.pushing || before.jail.jailed`),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Sisyphus staggers aside and the boulder rolls away down the road.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/strength",
    "Super Strength",
    "For the chosen time Sisyphus pushes the boulder uphill more than twice as fast.",
    SISYPHUS,
    [duration(15, 5, 60)],
    state(`${timerUp("strength")} && after.effects.strength`),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "A Super Strength timer appears and the boulder races up the road while he pushes.",
      streamerSensitive: false,
    },
  ),
  command(
    "hazard/explosion",
    "Explode Player",
    "One of the game's explosive barrels goes off right beside Sisyphus: he's thrown aside and the boulder is knocked back down the road.",
    HAZARDS,
    [],
    state("after.effects.explosions > before.effects.explosions"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "A barrel explosion flings Sisyphus sideways and sends the boulder rolling downhill.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/jail",
    "Jail Player",
    "An iron cage slams down around Sisyphus for the chosen time. More jails add their time to the sentence, up to 2 minutes. The boulder waits safely on a marble stand next to him and is handed back when he's released, so jail costs time, not distance.",
    JAIL,
    [duration(15, 5, 60)],
    state("after.jail.jailed && after.jail.inside && after.jail.rockOnPedestal"),
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing:
        "Sisyphus is locked in a cage; a Prison of Hades card counts down, shows who jailed him and pops +time for every extra jail.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/jail-reduce",
    "Reduce Jail Time",
    "Takes the chosen time off Sisyphus's jail sentence, and sets him free if that's all the time left. Missed if he isn't in jail.",
    JAIL,
    [duration(10, 5, 60)],
    state("!before.jail.jailed || !after.jail.jailed || after.jail.remaining < before.jail.remaining - 3"),
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The Prison of Hades countdown drops with a green −time, or the cage lifts and he's free.",
      streamerSensitive: false,
    },
  ),
  ...screenCommands(),
  ...worldCommands(),
];

/** Gravity (WorldCommands.cs): timed; low and high gravity queue behind each other. */
function worldCommands(): Command[] {
  const WORLD = "World";
  const world = (
    code: string,
    name: string,
    description: string,
    key: string,
    seconds: number,
    intent: Design["intent"],
    viewer: string,
  ) =>
    command(`world/${code}`, name, description, WORLD, [duration(seconds, 3, 60)], timer(key), {
      intent,
      intensity: "medium",
      viewerFacing: viewer,
      streamerSensitive: false,
    });
  return [
    world(
      "low-gravity",
      "Low Gravity",
      "Gravity drops to about a third for the chosen time: the boulder floats and rolls back slower, and Sisyphus jumps sky-high.",
      "lowgravity",
      15,
      "chaos",
      "The boulder bounces lazily and Sisyphus's jumps go floaty and huge.",
    ),
    world(
      "high-gravity",
      "High Gravity",
      "Gravity doubles for the chosen time: the boulder drags back down much harder and Sisyphus can barely jump.",
      "highgravity",
      15,
      "hinder",
      "The boulder slams back down the slope the moment Sisyphus eases off.",
    ),
  ];
}

/** Physical shoves with a Strength (ShoveCommands.cs). Left/right are the streamer's screen left/right. */
function shoveCommands(): Command[] {
  const shove = (way: string, name: string, description: string, intensity: Design["intensity"], viewer: string) =>
    command(
      `boulder/push-${way}`,
      name,
      description,
      BOULDER,
      [shoveStrength],
      state("after.effects.shoves > before.effects.shoves || before.jail.jailed"),
      { intent: "hinder", intensity, viewerFacing: viewer, streamerSensitive: false },
    );
  return [
    shove(
      "left",
      "Push Boulder Left",
      "Shoves the boulder towards the left wall. Light is a nudge, Strong slams it into the wall and knocks it out of Sisyphus's hands.",
      "medium",
      "The boulder lurches to the left of the screen and Sisyphus scrambles after it.",
    ),
    shove(
      "right",
      "Push Boulder Right",
      "Shoves the boulder towards the right wall. Light is a nudge, Strong slams it into the wall and knocks it out of Sisyphus's hands.",
      "medium",
      "The boulder lurches to the right of the screen and Sisyphus scrambles after it.",
    ),
    shove(
      "down",
      "Push Boulder Down",
      "Shoves the boulder back down the road. Light costs a few metres, Strong knocks it out of Sisyphus's hands and sends it rolling a long way.",
      "high",
      "The boulder is shoved back down the slope, rolling away from Sisyphus.",
    ),
  ];
}

/** Camera effects (ScreenCommands.cs): timed, eased in and out, no flashing; ones that fight each other queue. */
function screenCommands(): Command[] {
  const SCREEN = "Screen";
  const screen = (
    code: string,
    name: string,
    description: string,
    key: string,
    seconds: number,
    viewer: string,
    extra: Field[] = [],
  ) =>
    command(`screen/${code}`, name, description, SCREEN, [duration(seconds, 3, 60), ...extra], timer(key), {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: viewer,
      streamerSensitive: false,
    });
  return [
    screen(
      "flip",
      "Flip Screen",
      "Turns the streamer's view upside down for the chosen time.",
      "flip",
      15,
      "The whole view rolls over until the sky is at the bottom.",
    ),
    screen(
      "spin",
      "Spin Screen",
      "The streamer's view slowly rolls round and round for the chosen time.",
      "spin",
      10,
      "The camera turns in a slow continuous roll, then settles back upright.",
    ),
    screen(
      "wobble",
      "Wobble Screen",
      "The streamer's view sways and breathes like a ship at sea for the chosen time.",
      "wobble",
      15,
      "The view tilts side to side and gently zooms in and out.",
    ),
    screen(
      "zoom-in",
      "Zoom In",
      "Zooms the streamer's view right in, like tunnel vision, for the chosen time.",
      "zoomin",
      15,
      "The view narrows to a tight close-up on the boulder.",
    ),
    screen(
      "zoom-out",
      "Zoom Out",
      "Gives the streamer a very wide fish-eye view for the chosen time.",
      "zoomout",
      15,
      "The view stretches out wide and Sisyphus looks tiny.",
    ),
    screen(
      "darkness",
      "Darken Screen",
      "Darkness closes in until only a small pool of light around Sisyphus is left, for the chosen time. Pitch black leaves just a pinhole.",
      "dark",
      15,
      "The screen goes black except for a small circle of light around Sisyphus.",
      [darknessLevel],
    ),
  ];
}

const handlerFiles: [family: string, file: string][] = [
  ["boulder", "BoulderCommands.cs"],
  ["boulder", "ShoveCommands.cs"],
  ["player", "PlayerCommands.cs"],
  ["player", "Jail.cs"],
  ["hazard", "PlayerCommands.cs"],
  ["screen", "ScreenCommands.cs"],
  ["world", "WorldCommands.cs"],
];

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "the-game-of-sisyphus",
  gameId: "game-the-game-of-sisyphus",
  name: "The Game of Sisyphus",
  engine: "unity",
  steamAppId: "2904890",
  mod: {
    // The binary ships through games/unity/The Game of Sisyphus/mod.staging-autopublish.lock (docs/mod-staging-autopublish.md).
    stagingAutopublish: true,
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    port: 6166,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: handlerFiles.map(([family, file]) => ({
      path: `games/unity/The Game of Sisyphus/src/EmbeddedServer.Mod/${file}`,
      prefix: `${family}/`,
      pattern: `Command\\("${family}/([a-z_-]+)"`,
    })),
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:2904890",
    ipcChannels: [],
  },
  commands,
};

export default manifest;
