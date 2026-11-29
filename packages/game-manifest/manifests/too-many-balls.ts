import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Too Many Balls (HeartBerry Studio / Twisted Joy). Every command knows which of the 16 ball areas the streamer is in
// and which ball type belongs there; dropped balls only land on spots the game's own pick ray can reach. See
// games/unity/Too Many Balls/docs/event-design.md and README.md.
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
// No upper limit: a drop scatters as far as the streamer's floor allows, a removal takes from the whole area.
const amount = (defaultValue: number, exampleValue: number): Field => ({
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(exampleValue),
  minimum: 1,
  step: 1,
});
// "area" = the type that belongs where the streamer is standing.
const ballType: Field = {
  name: "ball",
  label: "Ball type",
  type: "select",
  defaultValue: "area",
  options: [
    { label: "Current area", value: "area" },
    { label: "Golf", value: "golf" },
    { label: "Tennis", value: "tennis" },
    { label: "Ping pong", value: "ping_pong" },
    { label: "Snooker", value: "snooker" },
    { label: "Basketball", value: "basketball" },
  ],
  ui: { control: "select" },
};
const duration = (seconds: number): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: String(seconds),
  exampleValue: "8",
  minimum: 3,
  maximum: 120,
  ui: { control: "slider", suffix: "seconds" },
});
// The house reset-countdown field (Hamster Ballers, Better Mart, Waterpark, Shelves and Sorcery).
const countdown: Field = {
  name: "seconds",
  label: "Countdown (seconds)",
  type: "number",
  defaultValue: "60",
  exampleValue: "60",
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
};
const state = (assert: string, settleMs = 500): Verify => ({ kind: "state-diff", settleMs, assert });
// A credited miss (empty basket, nothing near the streamer) is an accepted gift too.
const okOrMiss = (code: string, effect: string) =>
  `(${effect}) || (after.commands.misses["${code}"] ?? 0) > (before.commands.misses["${code}"] ?? 0)`;
// Started, queued behind its channel, or extending a running one. A per-code counter, because a queued effect can
// start inside the settle window and leave the pending count unchanged.
const timed = (code: string) => `(after.effects.accepted["${code}"] ?? 0) > (before.effects.accepted["${code}"] ?? 0)`;
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled: true, verify, design });

const MOD = "games/unity/Too Many Balls/src/EmbeddedServer.Mod";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "too-many-balls",
  gameId: "game-too-many-balls",
  name: "Too Many Balls",
  engine: "unity",
  steamAppId: "4627590",
  mod: {
    stagingAutopublish: true,
    port: 6122,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      { path: `${MOD}/BallEffects.cs`, prefix: "balls/", pattern: 'Register\\("balls/([a-z_]+)"' },
      { path: `${MOD}/MoreEffects.cs`, prefix: "balls/", pattern: 'Register\\("balls/([a-z_]+)"' },
      { path: `${MOD}/MoreEffects.cs`, prefix: "basket/", pattern: 'Register\\("basket/([a-z_]+)"' },
      { path: `${MOD}/MoreEffects.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z_]+)"' },
      { path: `${MOD}/Looks.cs`, prefix: "balls/", pattern: 'Register\\("balls/([a-z_]+)"' },
      { path: `${MOD}/BallShows.cs`, prefix: "balls/", pattern: 'Register\\("balls/([a-z_]+)"' },
      { path: `${MOD}/BallShows.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z_]+)"' },
      { path: `${MOD}/Jail.cs`, prefix: "player/", pattern: 'Register\\("player/([a-z_]+)"' },
      { path: `${MOD}/WorldEffects.cs`, prefix: "world/", pattern: 'Register\\("world/([a-z_]+)"' },
      { path: `${MOD}/WorldEffects.cs`, prefix: "camera/", pattern: 'Register\\("camera/([a-z_]+)"' },
      { path: `${MOD}/Reset.cs`, prefix: "game/", pattern: 'Register\\("game/([a-z_]+)"' },
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:4627590",
    ipcChannels: [],
  },
  commands: [
    command(
      "balls/add",
      "Add Balls",
      "Balls of the area's own type (or the chosen type) are spread across the whole area at once, every one where the streamer can pick it up. If the streamer's area is empty they go to the nearest area with balls, and a full area passes the rest on to the next nearest. Picked balls come back into their area; if it has none to give back, extra balls appear for this session.",
      "Balls",
      [amount(10, 5), ballType],
      state(
        okOrMiss(
          "balls/add",
          "after.drops.landed > before.drops.landed && after.drops.blocked === before.drops.blocked",
        ),
        2500,
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Balls rain down all over the area at once, and the area's percentage drops.",
        streamerSensitive: false,
      },
    ),
    command(
      "balls/remove",
      "Remove Balls",
      "The nearest balls of the area's own type (or the chosen type) fly to the streamer and are sold for money on arrival, without touching their basket. If the streamer's area has none left, they come from the nearest area that has some. Never takes an area's last ball.",
      "Balls",
      [amount(10, 5), ballType],
      state(
        okOrMiss("balls/remove", "after.picks.sold > before.picks.sold && after.picks.money > before.picks.money"),
        2500,
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "Balls stream through the air to the streamer and turn into cash; the area's percentage climbs.",
        streamerSensitive: false,
      },
    ),
    command(
      "balls/spill",
      "Spill Basket",
      "Everything in the streamer's basket falls out and scatters across the floor around them, back in the area they are cleaning.",
      "Balls",
      [],
      state(okOrMiss("balls/spill", "after.drops.bagSpilled > before.drops.bagSpilled"), 2500),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The basket empties and its balls bounce back onto the floor all around the streamer.",
        streamerSensitive: false,
      },
    ),
    command(
      "balls/highlight",
      "Highlight Balls",
      "Every ball in the streamer's area glows yellow for a while; once only a few hundred are left they also show through walls.",
      "Balls",
      [duration(20)],
      state(okOrMiss("balls/highlight", timed("balls/highlight")), 800),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "Every ball in the area lights up with a steady yellow glow.",
        streamerSensitive: false,
      },
    ),
    command(
      "basket/sell",
      "Sell Basket",
      "Sells everything in the streamer's basket on the spot, without walking to a sell basket.",
      "Basket",
      [],
      state(okOrMiss("basket/sell", "after.extras.sold > before.extras.sold")),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The basket empties and the money counter ticks up.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/freeze_hands",
      "Freeze Hands",
      "The streamer can't pick up balls, by hand or vacuum, for a while. The pick timer counts down the seconds left.",
      "Player",
      [duration(15)],
      state(timed("player/freeze_hands")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The pick ring locks full with a countdown and clicks do nothing.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/fast_speed",
      "Fast Speed",
      "The streamer moves twice as fast for a while. Queues behind Slow Speed instead of cancelling it.",
      "Player",
      [duration(20)],
      state(timed("player/fast_speed")),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer zooms around the courts.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/slow_speed",
      "Slow Speed",
      "The streamer moves at a crawl for a while. Queues behind Fast Speed instead of cancelling it.",
      "Player",
      [duration(20)],
      state(timed("player/slow_speed")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer can barely walk.",
        streamerSensitive: false,
      },
    ),
    command(
      "balls/bomb",
      "Ball Bomb",
      "A pink energy orb charges up in front of the streamer and bursts, throwing balls of the area's own type (or the chosen type) all around them, every one where they can pick it up.",
      "Balls",
      [amount(20, 10), ballType],
      state(okOrMiss("balls/bomb", "after.extras.bombs > before.extras.bombs"), 4000),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A glowing orb charges up, bursts with a boom and balls arc out across the floor.",
        streamerSensitive: false,
      },
    ),
    command(
      "balls/rainbow",
      "Rainbow Balls",
      "Every ball in the streamer's area turns a different candy colour, slowly drifting through the rainbow.",
      "Balls",
      [duration(30)],
      state(okOrMiss("balls/rainbow", timed("balls/rainbow"))),
      {
        intent: "cosmetic",
        intensity: "low",
        viewerFacing: "The whole area turns into a field of candy-coloured balls.",
        streamerSensitive: false,
      },
    ),
    command(
      "balls/scanner_pulse",
      "Scanner Pulse",
      "Three coloured waves roll out from the streamer through the walls, lighting up every ball they pass.",
      "Balls",
      [],
      state(okOrMiss("balls/scanner_pulse", timed("balls/scanner_pulse")), 800),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A wave in the gifter's colour sweeps the map and every ball flashes as it passes.",
        streamerSensitive: false,
      },
    ),
    command(
      "balls/giant",
      "Giant Balls",
      "Every ball in the streamer's area swells to two and a half times its size for a while. Queues behind Tiny Balls instead of cancelling it.",
      "Balls",
      [duration(20)],
      state(okOrMiss("balls/giant", timed("balls/giant"))),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The balls balloon into a pile of giants.",
        streamerSensitive: false,
      },
    ),
    command(
      "balls/tiny",
      "Tiny Balls",
      "Every ball in the streamer's area shrinks to pea size for a while: still pickable, just hard to spot. Queues behind Giant Balls instead of cancelling it.",
      "Balls",
      [duration(20)],
      state(okOrMiss("balls/tiny", timed("balls/tiny"))),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "Every ball shrinks to a speck.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/night_mode",
      "Night Mode",
      "Night falls: a moonlit sky, the house lamps and a torch beam, with every ball in the area glowing softly so it can still be found.",
      "World",
      [{ ...duration(30), minimum: 10, exampleValue: "10" }],
      state(timed("world/night_mode")),
      {
        intent: "cosmetic",
        intensity: "medium",
        viewerFacing: "Day fades into a moonlit blue night and the balls glow in the dark.",
        streamerSensitive: false,
      },
    ),
    command(
      "world/disco_lights",
      "Disco Lights",
      "The room dims and four coloured spotlights sweep slowly around the streamer. Queues behind Night Mode instead of cancelling it.",
      "World",
      [{ ...duration(30), minimum: 5 }],
      state(timed("world/disco_lights")),
      {
        intent: "cosmetic",
        intensity: "medium",
        viewerFacing: "The lights go down and coloured spotlights sweep across the floor and the balls.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/pixel_mode",
      "Pixel Mode",
      "The game drops to chunky retro pixels for a while; the HUD stays sharp.",
      "Camera",
      [{ ...duration(20), minimum: 5 }],
      state(timed("camera/pixel_mode")),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "The picture steps down into big retro pixels.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/upside_down",
      "Upside Down",
      "The streamer's view rolls over and stays upside down for a while.",
      "Camera",
      [duration(15)],
      state(timed("camera/upside_down")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The whole view rolls over onto its head.",
        streamerSensitive: false,
      },
    ),
    command(
      "camera/spin_screen",
      "Spin Screen",
      "Spins the streamer's view round and round for the duration.",
      "Camera",
      // One gentle turn takes 8 s; the spin always ends exactly upright.
      [{ ...duration(15), minimum: 8 }],
      state(timed("camera/spin_screen")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The view slowly turns round and round, then settles back upright.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/random_teleport",
      "Random Teleport",
      "The screen fades and the streamer reappears at another area's sell basket. Their own teleport and its cooldown are untouched.",
      "Player",
      [],
      state(
        okOrMiss(
          "player/random_teleport",
          "after.extras.teleports > before.extras.teleports || after.extras.teleportsWaiting > before.extras.teleportsWaiting",
        ),
        2500,
      ),
      {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A quick fade to black and the streamer is somewhere else on the map.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/jail",
      "Jail",
      "Drops a giant upturned laundry basket over the streamer: they can walk around inside but can't pick, scan, teleport or shop until the time is up. More Jail adds to the time left.",
      "Player",
      // Every gift adds its full time; the sentence only counts down while the streamer is playing.
      [{ ...duration(30), exampleValue: "10", minimum: 5, maximum: 300 }],
      // Pending counts too: a jail fired during a teleport closes once the streamer lands.
      state('after.jail.gifts > before.jail.gifts && after.jail.state !== "none" && after.jail.gate === true', 1500),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A giant laundry basket slams down over the streamer and a JAIL card counts down their sentence.",
        streamerSensitive: false,
      },
    ),
    // Reset trio, fired in this order by verify-game (the save right after the timer cancels it).
    command(
      "game/reset",
      "Reset Game",
      "Erase this run and restart from the very beginning with a fresh save and a fresh run timer.",
      "Game",
      [],
      { kind: "none", reason: "Destructive by design; runtime verification must use the -hms-dev save sandbox." },
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing:
          "A RESET GAME card covers the screen, then a brand-new game starts: every ball is back, money, tools and upgrades are gone and the run timer is at zero.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/timer",
      "Reset Game Timer",
      "The game freezes behind a big Save Me? countdown and resets when it reaches zero, unless someone saves it.",
      "Game",
      [countdown],
      state("after.reset.phase === 'countdown' && after.reset.remaining > 0 && after.reset.paused === true"),
      {
        intent: "challenge",
        intensity: "high",
        viewerFacing:
          "Everything stops under a giant SAVE ME? clock; chat has until zero to send Reset Game Save or the whole game starts over.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/save",
      "Reset Game Save",
      "Cancels a running reset countdown, play resumes and Game Saved! shows for a few seconds.",
      "Game",
      [],
      state(
        "after.reset.phase === 'idle' && after.reset.paused === false && after.reset.saves > before.reset.saves && (after.reset.cancelled > before.reset.cancelled || before.reset.phase !== 'countdown')",
      ),
      {
        intent: "help",
        intensity: "high",
        viewerFacing:
          "The countdown vanishes, the world starts moving again and GAME SAVED! shows; with no countdown the game simply saves.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
