import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Every command credits its gifter in the mod's centre toast (design brief §7), so every command carries the
// attribution field — not only timed ones.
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
// /api/state is a snapshot refreshed every 250 ms, so every settle clears at least one refresh.
const state = (assert: string, settleMs = 450): Verify => ({ kind: "state-diff", settleMs, assert });
// Commands that can legitimately find nothing to act on report a credited miss (effects.misses[code]).
const okOrMiss = (code: string, effect: string) =>
  `(${effect}) || (after.effects.misses["${code}"] ?? 0) > (before.effects.misses["${code}"] ?? 0)`;
const duration = (seconds: number, minimum: number, maximum: number): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: String(seconds),
  minimum,
  maximum,
  ui: { control: "slider", suffix: "seconds" },
});
const count = (value: number, minimum: number, maximum: number, label = "Toys"): Field => ({
  name: "count",
  label,
  type: "number",
  defaultValue: String(value),
  minimum,
  maximum,
  ui: { control: "slider" },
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
  ["shelves", "ShelfEffects.cs"],
  ["toys", "ToyEffects.cs"],
  ["player", "PlayerEffects.cs"],
  ["player", "CameraEffects.cs"],
  ["player", "MovementEffects.cs"],
  ["camera", "CameraEffects.cs"],
  ["camera", "LightEffects.cs"],
  ["controls", "ControlEffects.cs"],
  ["player", "PlayerTricks.cs"],
  ["lights", "LightEffects.cs"],
  ["abilities", "AbilityEffects.cs"],
  ["upgrades", "AbilityEffects.cs"],
];

// Development catalog for the approved design (games/unity/Too Many Toys/docs/event-design.md).
// Commands are added here only once their handler is real and verified in-game.
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "too-many-toys",
  gameId: "game-too-many-toys",
  name: "Too Many Toys!",
  engine: "unity",
  steamAppId: "5028390",
  mod: {
    stagingAutopublish: true,
    port: 6118,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: handlerFiles.map(([family, file]) => ({
      path: `games/unity/Too Many Toys/src/EmbeddedServer.Mod/${file}`,
      prefix: `${family}/`,
      pattern: `RegisterCommand\\("${family}/([a-z_]+)"`,
    })),
  },
  footprint: { archetype: "self-contained", ownedFolder: "BepInEx/plugins/HypeMyStream", sharedRuntime: "bepinex" },
  desktop: { detector: "steam:5028390", ipcChannels: ["too-many-toys:status"] },
  commands: [
    command(
      "shelves/helping_hand",
      "Helping Hand",
      "The loose toys nearest the streamer fly home to their correct shelves on the game's own placement tween.",
      "Shelves",
      [count(5, 1, 10)],
      // The game removes a toy from its loose pool the moment the placement is claimed; the tween itself can
      // take several seconds on a far shelf before the placed count moves, so assert on the pool.
      state(
        okOrMiss(
          "shelves/helping_hand",
          "after.shelves.toysHelped > before.shelves.toysHelped && after.world.looseAvailable < before.world.looseAvailable",
        ),
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A handful of floor toys lift off and fly home to their shelves, tagged with the gifter's name.",
        streamerSensitive: false,
      },
    ),
    command(
      "shelves/shelf_shake",
      "Shelf Shake",
      "Correctly placed toys pop off the shelves near the streamer and tumble to the floor. Capped per gift.",
      "Shelves",
      [count(10, 3, 25)],
      state(
        okOrMiss(
          "shelves/shelf_shake",
          "after.shelves.toysShaken > before.shelves.toysShaken && after.world.correctlyPlaced < before.world.correctlyPlaced",
        ),
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Toys the streamer already sorted pop off nearby shelves and hit the floor.",
        streamerSensitive: false,
      },
    ),
    command(
      "toys/butter_fingers",
      "Butterfingers",
      "The whole stack of toys the streamer is carrying spills onto the floor.",
      "Toys",
      [],
      state(
        okOrMiss(
          "toys/butter_fingers",
          "after.toys.toysSpilled > before.toys.toysSpilled && after.player.carried === 0",
        ),
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Everything in the streamer's arms spills across the floor in front of them.",
        streamerSensitive: false,
      },
    ),
    command(
      "toys/toy_rain",
      "Toy Rain",
      "Loose toys from across the shop rain down around the streamer. No new toys are created.",
      "Toys",
      [count(12, 5, 25)],
      state(okOrMiss("toys/toy_rain", "after.toys.toysRained > before.toys.toysRained")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A shower of toys drops from the ceiling all around the streamer.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/trip",
      "Trip",
      "The streamer stumbles: the camera dips and they lose their footing for a moment. A held toy goes flying.",
      "Player",
      [],
      state(okOrMiss("player/trip", "after.body.trips > before.body.trips")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The view lurches and dips as the streamer trips over the mess; whatever they held flies off.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/sugar_rush",
      "Sugar Rush",
      "The streamer runs twice as fast. Repeats add time; replaces Sticky Floor.",
      "Player",
      [duration(20, 5, 60)],
      state('after.body.speedQueue.includes("player/sugar_rush")'),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer zooms around the shop at double speed; a timer shows who sent it.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/sticky_floor",
      "Sticky Floor",
      "The streamer slows to 40% speed. Repeats add time; replaces Sugar Rush.",
      "Player",
      [duration(20, 5, 60)],
      state('after.body.speedQueue.includes("player/sticky_floor")'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer wades through the shop at a crawl; a timer shows who sent it.",
        streamerSensitive: false,
      },
    ),
    command(
      "abilities/toy_magnet",
      "Toy Magnet",
      "A boosted cast of the game's Toy Magnet: matching toys fly into the streamer's arms (the kind in hand, or the nearest toy's kind when empty-handed). Never counts as the streamer using an ability.",
      "Abilities",
      [],
      state(
        `${okOrMiss("abilities/toy_magnet", "after.gifts.magnets > before.gifts.magnets")} && after.save.usedAbilityThisRun === before.save.usedAbilityThisRun`,
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "Matching toys zip across the floor into the streamer's arms.",
        streamerSensitive: false,
      },
    ),
    command(
      "shelves/clean_sweep",
      "Clean Sweep",
      "Every toy on the shelf nearest the streamer is knocked off at once. Off by default: it undoes real progress.",
      "Shelves",
      [],
      state(
        okOrMiss(
          "shelves/clean_sweep",
          "after.shelves.sweeps > before.shelves.sweeps && after.world.correctlyPlaced < before.world.correctlyPlaced",
        ),
      ),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A whole shelf the streamer finished empties onto the floor in one go.",
        streamerSensitive: true,
      },
    ),
    command(
      "player/yeet",
      "Yeet",
      "The streamer is launched high into the air on a super-powered jump.",
      "Player",
      [],
      state(okOrMiss("player/yeet", "after.movement.yeets > before.movement.yeets")),
      {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The streamer rockets up toward the ceiling and drops back into the mess.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/moon_boots",
      "Moon Boots",
      "Floaty low gravity and big jumps for the streamer. Repeats add time.",
      "Player",
      [duration(20, 5, 60)],
      state(
        okOrMiss(
          "player/moon_boots",
          "after.movement.moonBoots === true && after.movement.gravityY > before.movement.gravityY - 0.01",
        ),
      ),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Jumps turn floaty with long hang time; a timer shows who sent it.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/big_pockets",
      "Big Pockets",
      "The streamer can carry twice as many toys. Repeats add time; replaces Tiny Pockets.",
      "Player",
      [duration(30, 10, 120)],
      state('after.body.pocketsQueue.includes("player/big_pockets")'),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The carry bar grows extra slots so the streamer can hoard toys.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/tiny_pockets",
      "Tiny Pockets",
      "The streamer's carry slots shrink to a fifth; toys that no longer fit drop to the floor. Replaces Big Pockets.",
      "Player",
      [duration(20, 5, 60)],
      state('after.body.pocketsQueue.includes("player/tiny_pockets")'),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The carry bar shrinks to a single slot and the extra toys tumble out of the streamer's arms.",
        streamerSensitive: false,
      },
    ),
    command(
      "abilities/shelf_sense",
      "Shelf Sense",
      "A free cast of the game's Shelf Sense: the right shelf for the held toy lights up. Needs a held toy.",
      "Abilities",
      [],
      state(
        `${okOrMiss("abilities/shelf_sense", "after.gifts.shelfSenses > before.gifts.shelfSenses")} && after.save.usedAbilityThisRun === before.save.usedAbilityThisRun`,
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The shelf the held toy belongs on lights up.",
        streamerSensitive: false,
      },
    ),
    command(
      "abilities/toy_sense",
      "Toy Sense",
      "A free cast of the game's Toy Sense: every toy matching the held one is outlined, even through walls. Needs a held toy.",
      "Abilities",
      [],
      state(
        `${okOrMiss("abilities/toy_sense", "after.gifts.toySenses > before.gifts.toySenses")} && after.save.usedAbilityThisRun === before.save.usedAbilityThisRun`,
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "Glowing outlines show every matching toy in the shop.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/upside_down",
      "Upside Down",
      "The streamer's view flips upside down. Repeats add time.",
      "Camera",
      [duration(10, 3, 30)],
      state(okOrMiss("camera/upside_down", "after.camera.flipped === true")),
      {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The whole screen flips upside down; a timer shows who sent it.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/lights_out",
      "Lights Out",
      "The shop goes dark except for a small circle of vision and a flashlight. Repeats add time.",
      "Camera",
      [duration(15, 5, 60)],
      state(okOrMiss("camera/lights_out", "after.lights.lightsOut === true && after.lights.darkVolume === true")),
      {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The shop plunges into darkness; the streamer sorts by flashlight.",
        streamerSensitive: false,
      },
    ),
    command(
      "controls/reverse",
      "Reverse Controls",
      "The streamer's movement is inverted. Repeats add time.",
      "Controls",
      [duration(15, 5, 60)],
      state(okOrMiss("controls/reverse", "after.controls.reversed === true")),
      {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "Forward walks backward and left goes right; a timer shows who sent it.",
        streamerSensitive: false,
      },
    ),
    command(
      "toys/swap_stack",
      "Swap Stack",
      "The streamer's carried stack drops and the same number of random different toys fly into their arms instead.",
      "Toys",
      [],
      state(okOrMiss("toys/swap_stack", "after.toys.swaps > before.toys.swaps")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Everything in the streamer's arms is swapped for a random handful of other toys.",
        streamerSensitive: false,
      },
    ),
    command(
      "toys/toy_tornado",
      "Toy Tornado",
      "Loose toys near the streamer are swept up into a spinning storm in front of them, then dropped.",
      "Toys",
      [duration(6, 3, 15)],
      state(okOrMiss("toys/toy_tornado", "after.toys.tornadoes > before.toys.tornadoes && after.toys.tornado > 0")),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A whirlwind of toys spins up right in front of the streamer.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/icy_floors",
      "Icy Floors",
      "The shop floor turns to ice: easy to get going, hard to stop or turn. Repeats add time.",
      "Player",
      [duration(20, 5, 60)],
      state(
        okOrMiss(
          "player/icy_floors",
          "after.tricks.icy === true && after.tricks.sharpness < before.tricks.sharpness + 0.01",
        ),
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer skids and slides into toy piles; a timer shows who sent it.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/jail",
      "Toy Box Jail",
      "The streamer is caged in place and can't move until the sentence ends. Repeats add time; a Jailbreak gift frees them.",
      "Player",
      [duration(10, 5, 30)],
      state(okOrMiss("player/jail", "after.tricks.jailed === true && after.tricks.movementLocked === true")),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Bars slam down around the streamer with the gifter's name on the cage.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/jailbreak",
      "Jailbreak",
      "Frees a jailed streamer immediately.",
      "Player",
      [],
      state(
        okOrMiss(
          "player/jailbreak",
          "after.tricks.jailbreaks > before.tricks.jailbreaks && after.tricks.jailed === false",
        ),
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The cage vanishes and the streamer can move again.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/lost",
      "Lost in the Shop",
      "The streamer is whisked to a random far corner of the shop.",
      "Player",
      [],
      state(okOrMiss("player/lost", "after.tricks.teleports > before.tricks.teleports")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer blinks across the shop and has to find their way back.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/wobbly",
      "Wobbly Vision",
      "The streamer's view sways and bobs as if dizzy. Repeats add time.",
      "Camera",
      [duration(15, 5, 45)],
      state(okOrMiss("camera/wobbly", "after.camera.wobbly === true")),
      {
        intent: "challenge",
        intensity: "low",
        viewerFacing: "The screen sways side to side like the streamer is dizzy.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/fisheye",
      "Fisheye",
      "The streamer's view stretches into an ultra-wide fisheye lens. Repeats add time.",
      "Camera",
      [duration(15, 5, 45)],
      state(okOrMiss("camera/fisheye", "after.camera.fisheye === true")),
      {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The view bulges into a wide fisheye lens.",
        streamerSensitive: false,
      },
    ),
    command(
      "lights/disco",
      "Disco Shop",
      "The whole shop slowly drifts through soft party colours. Repeats add time.",
      "Camera",
      [duration(15, 5, 60)],
      state(okOrMiss("lights/disco", "after.lights.disco === true")),
      {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The toy shop glows and slowly drifts through rainbow colours like a disco.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
