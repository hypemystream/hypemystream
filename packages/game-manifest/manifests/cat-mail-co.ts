import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Every command credits its gifter in the game's own notification toast (design brief §6), so every command
// carries the attribution field — not only timed ones.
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
const state = (assert: string, settleMs = 400): Verify => ({ kind: "state-diff", settleMs, assert });
const duration = (seconds: number, minimum: number, maximum: number): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: String(seconds),
  minimum,
  maximum,
  ui: { control: "slider", suffix: "seconds" },
});
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

// Each command family registers in one source file; handlerSources maps prefix -> file for T2.
const handlerFiles: [family: string, file: string][] = [
  ["cat", "CatEffects.cs"],
  ["camera", "CameraEffects.cs"],
  ["parcels", "ParcelEffects.cs"],
  ["counter", "CounterEffects.cs"],
  ["depot", "DepotEffects.cs"],
];

// Development catalog for the approved design (games/unity/Cat Mail Co/docs/event-design.md).
// Commands are added here only once their handler is real and verified in-game.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "cat-mail-co",
  gameId: "game-cat-mail-co",
  name: "Cat Mail Co.",
  engine: "unity",
  steamAppId: "4380490",
  mod: {
    stagingAutopublish: true,
    port: 6119,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: handlerFiles.map(([family, file]) => ({
      path: `games/unity/Cat Mail Co/src/EmbeddedServer.Mod/${file}`,
      prefix: `${family}/`,
      pattern: `RegisterCommand\\("${family}/([a-z_]+)"`,
    })),
  },
  footprint: { archetype: "self-contained", ownedFolder: "BepInEx/plugins/HypeMyStream", sharedRuntime: "bepinex" },
  desktop: { detector: "steam:4380490", ipcChannels: ["cat-mail-co:status"] },
  commands: [
    command(
      "cat/zoomies",
      "Zoomies",
      "The streamer's cat tears around the depot at double speed. Queues behind Catnap; repeats add time.",
      "Cat",
      [duration(20, 5, 60)],
      state("after.cat.speedProfile !== null"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The cat sprints around at twice the speed and overshoots every shelf.",
        streamerSensitive: false,
      },
    ),
    command(
      "cat/catnap",
      "Catnap",
      "The streamer's cat drags itself along at under half speed. Queues behind Zoomies; repeats add time.",
      "Cat",
      [duration(20, 5, 60)],
      state("after.cat.speedProfile !== null"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The cat slows to a sleepy crawl with every parcel it carries.",
        streamerSensitive: false,
      },
    ),
    command(
      "cat/moon_paws",
      "Moon Paws",
      "Floaty low gravity and high jumps for the streamer's cat. Repeats add time.",
      "Cat",
      [duration(20, 5, 60)],
      state('after.cat.gravityProfile === "cat/moon_paws"'),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "Jumps turn floaty and high, and parcels travel in slow arcs.",
        streamerSensitive: false,
      },
    ),
    command(
      "cat/pounce",
      "Pounce",
      "Fling the cat up and forward like it saw a laser pointer. Whatever it carries is dropped.",
      "Cat",
      [],
      state("after.cat.launches > before.cat.launches"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The cat leaps about two metres into the air and drops the parcel it was holding.",
        streamerSensitive: false,
      },
    ),
    command(
      "cat/butterpaws",
      "Butterpaws",
      "The held parcel drops, and anything picked up next slips out of the cat's paws after a second.",
      "Cat",
      [duration(15, 5, 60)],
      state("after.cat.butterpaws === true"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Parcels keep slipping out of the cat's paws with a 'It slipped' toast.",
        streamerSensitive: false,
      },
    ),
    command(
      "cat/cannon_throw",
      "Cannon Throw",
      "Every throw becomes a cannon shot: parcels leave the cat's paws at three times the speed.",
      "Cat",
      [duration(30, 10, 60)],
      state('after.cat.throwProfile === "cat/cannon_throw"'),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Thrown parcels rocket across the depot.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/upside_down",
      "Upside Down",
      "Flip the streamer's view upside down. Camera effects queue behind each other.",
      "Camera",
      [duration(15, 5, 60)],
      state("after.camera.profile !== null"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The whole depot turns upside down.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/fisheye",
      "Fisheye",
      "Warp the streamer's view with a very wide field of view. Camera effects queue behind each other.",
      "Camera",
      [duration(20, 5, 60)],
      state("after.camera.profile !== null"),
      {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The view bends into a wide fisheye.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/inverted",
      "Inverted Look",
      "Invert the streamer's mouse look. Their saved settings are never changed. Camera effects queue behind each other.",
      "Camera",
      [duration(20, 5, 60)],
      state("after.camera.profile !== null"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Looking up goes down and left goes right.",
        streamerSensitive: true,
      },
    ),
    command(
      "parcels/special_delivery",
      "Special Delivery",
      "A pile of parcels tumbles down in front of the cat, each labelled with the gifter's name. They are real mail to stamp and ship.",
      "Parcels",
      [{ name: "count", label: "Parcels", type: "number", defaultValue: "5", minimum: 1, maximum: 8 }],
      // At most 24 gifted parcels are tracked at once; a full depot is a credited miss.
      state("after.parcels.giftedSpawned > before.parcels.giftedSpawned || before.parcels.gifted >= 24"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Parcels rain down, each box printed with the gifter's name.",
        streamerSensitive: false,
      },
    ),
    command(
      "parcels/earthquake",
      "Earthquake",
      "The depot shakes: stacks near the cat tip over and loose parcels jump into the air.",
      "Parcels",
      [],
      state("after.parcels.quakes > before.parcels.quakes"),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The camera shakes and nearby parcels go flying.",
        streamerSensitive: false,
      },
    ),
    command(
      "parcels/zero_g",
      "Zero-G Mail",
      "Loose parcels near the cat float up and hover, then drop when it ends.",
      "Parcels",
      [duration(10, 5, 30)],
      state("after.parcels.zeroG === true"),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Nearby parcels drift up and hang in the air around the cat.",
        streamerSensitive: false,
      },
    ),
    command(
      "parcels/x_ray",
      "X-Ray",
      "The parcel a waiting customer asked for glows through walls. With no customer waiting, it is a credited miss.",
      "Parcels",
      [duration(15, 5, 60)],
      state("after.parcels.xray > 0 || before.parcels.requested === 0"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The wanted parcel lights up bright white, even behind other boxes.",
        streamerSensitive: false,
      },
    ),
    command(
      "parcels/sniff_out",
      "Sniff Out",
      "The cat sniffs out the parcel a waiting customer asked for: it gets a marker and an outline, and a compass on screen points the way.",
      "Parcels",
      [duration(20, 5, 60)],
      state("after.parcels.sniffing === true || before.parcels.requested === 0"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing:
          "A bouncing marker and outline appear on the wanted parcel, with an arrow and distance on screen.",
        streamerSensitive: false,
      },
    ),
    command(
      "counter/rush_hour",
      "Rush Hour",
      "Ring the counter bell for the streamer: the next customer walks up and greets them with the gifter's name.",
      "Counter",
      [],
      state(
        "after.counter.rushCalls > before.counter.rushCalls || !before.counter.counters.some((c) => c.open && c.canSpawn && !c.customer)",
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A customer arrives at the counter saying the gifter sent them.",
        streamerSensitive: false,
      },
    ),
    command(
      "counter/gossip",
      "Gossip",
      "The customer at the counter says the gifter's message for a few seconds, then goes back to their request.",
      "Counter",
      [{ name: "message", label: "Message", type: "string", defaultValue: "Psst… have you heard about the cat?" }],
      state(
        "after.counter.bubbleLines > before.counter.bubbleLines || !before.counter.counters.some((c) => c.bubbleVisible)",
      ),
      {
        intent: "social",
        intensity: "low",
        viewerFacing: "The customer's speech bubble shows the gifter's line.",
        streamerSensitive: false,
      },
    ),
    command(
      "depot/blackout",
      "Blackout",
      "The depot's lights cut out, leaving only the glow from the windows.",
      "Depot",
      [duration(12, 5, 30)],
      state('after.depot.atmosphere === "depot/blackout"'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The depot goes dark except for faint window light.",
        streamerSensitive: false,
      },
    ),
    command(
      "depot/slam_doors",
      "Slam Doors",
      "Every open storage-room door slams shut, then reopens when the time is up.",
      "Depot",
      [duration(20, 5, 45)],
      // Before any storage room is unlocked there is nothing to slam: a credited miss.
      state("after.depot.slammed > 0 || before.depot.openDoors === 0"),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The storage-room doors bang shut in the cat's face.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
