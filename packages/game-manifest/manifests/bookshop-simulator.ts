import type { Field, GameManifest, Verify } from "../src/schema";

type Command = GameManifest["commands"][number];
type Design = NonNullable<Command["design"]>;

// Bookshop Simulator (Unity 6000.3.7f1 Mono / BepInEx 5, HDRP, Mirror co-op). First-person shop sim: order stock on the
// tablet, shelve it, serve customers at the till, expand the shop. Steam 3467040, built against build 25948618 (game
// version 1.2.1262). Design brief and build status: games/unity/Bookshop Simulator/docs/event-design.md.
//
// Gifts work in the streamer's own shop (solo, or when they host co-op); a co-op guest's game refuses them. A repeat gift
// extends the running timed effect and never stacks strength; effects that fight over the same thing queue. A gift that
// arrives on the pause menu or the end-of-day summary waits and lands when the shop is back in play. Steam achievements
// stop for the rest of the game session once the first gift has landed.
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
// A repeat gift extends the running effect and never stacks strength.
const seconds = (defaultValue: string): Field => ({
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum: 1,
  maximum: 600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
});
// The reset countdown; more gifts add time, up to an hour left (Reset.cs).
const resetSeconds: Field = {
  name: "seconds",
  label: "Duration",
  type: "number",
  defaultValue: "60",
  exampleValue: "60",
  minimum: 5,
  maximum: 3600,
  step: 1,
  ui: { control: "input", suffix: "seconds" },
};
// Whole units of the game's money (the game counts in cents; the mod converts).
const money: Field = {
  name: "amount",
  label: "Amount",
  type: "number",
  defaultValue: "100",
  exampleValue: "250",
  minimum: 1,
  maximum: 1000000,
  step: 1,
};
const amount = (label: string, defaultValue: string, maximum: number): Field => ({
  name: "amount",
  label,
  type: "number",
  defaultValue,
  exampleValue: defaultValue,
  minimum: 1,
  maximum,
  step: 1,
});
const levels: Field = {
  name: "levels",
  label: "Levels",
  type: "number",
  defaultValue: "1",
  exampleValue: "1",
  minimum: 1,
  maximum: 10,
  step: 1,
};

const state = (assert: string, settleMs = 500): Verify => ({ kind: "state-diff", settleMs, assert });
const ok = (code: string) => `(after.commands.ok["${code}"] ?? 0) > (before.commands.ok["${code}"] ?? 0)`;
// A refused gift (nothing to act on) is a credited miss; one that arrives while the shop is paused is queued.
const miss = (code: string) =>
  `(after.commands.misses["${code}"] ?? 0) > (before.commands.misses["${code}"] ?? 0) || (after.commands.queued?.["${code}"] ?? 0) > (before.commands.queued?.["${code}"] ?? 0)`;
// Handled with the effect visible in state, or an honest miss.
const missOr = (code: string, effect: string) => `${miss(code)} || (${ok(code)} && (${effect}))`;
// A timed effect: running now, or waiting in its lane's queue behind another effect.
const timed = (code: string, extra?: string) =>
  state(
    missOr(
      code,
      `((after.effects.active["${code}"] ?? 0) > 0${extra ? ` && (${extra})` : ""}) || (after.effects.queue ?? []).some((q) => q.code === "${code}")`,
    ),
    1200,
  );
const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  verify: Verify,
  design: Design,
  enabled = true,
): Command => ({ code, name, description, category, fields: [...fields, attribution], enabled, verify, design });

const MOD = "games/unity/Bookshop Simulator/src/EmbeddedServer.Mod";
const source = (file: string, prefix: string) => ({
  path: `${MOD}/${file}`,
  prefix: `${prefix}/`,
  pattern: `Register\\("${prefix}/([a-z_-]+)"`,
});

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "bookshop-simulator",
  gameId: "game-bookshop-simulator",
  name: "Bookshop Simulator",
  engine: "unity",
  steamAppId: "3467040",
  mod: {
    // Source-linked shared bridge: a change there must re-ship this mod (mod-lock-guard).
    buildInputs: ["games/unity/_shared/EmbeddedServer.Bridge"],
    // The lockfile in this game's folder is the only authority that publishes this binary to staging.
    stagingAutopublish: true,
    port: 6172,
    pathPrefix: "/api",
    hmacRequired: true,
    // One file per event family. A new family adds its file here.
    handlerSources: [
      source("Economy.cs", "money"),
      source("Economy.cs", "level"),
      source("Customers.cs", "customer"),
      source("Delivery.cs", "box"),
      source("Shelves.cs", "shelves"),
      source("Shelves.cs", "books"),
      source("Shop.cs", "shop"),
      source("Shop.cs", "lights"),
      source("Player.cs", "player"),
      source("Screen.cs", "screen"),
      source("Game.cs", "game"),
      source("Reset.cs", "game"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:3467040",
    ipcChannels: [],
  },
  commands: [
    // ── Money ───────────────────────────────────────────────────────────
    command(
      "money/add",
      "Add Money",
      "Puts money in the shop's till.",
      "Money",
      [money],
      state(missOr("money/add", "after.store.money > before.store.money")),
      { intent: "help", intensity: "low", viewerFacing: "The money counter jumps up.", streamerSensitive: false },
    ),
    command(
      "money/remove",
      "Remove Money",
      "Takes money out of the shop's till. It never goes below zero.",
      "Money",
      [money],
      state(missOr("money/remove", "after.store.money < before.store.money")),
      { intent: "hinder", intensity: "medium", viewerFacing: "The money counter drops.", streamerSensitive: true },
    ),
    // ── Levels ──────────────────────────────────────────────────────────
    command(
      "level/player",
      "Player Level Up",
      "Raises the streamer's player level (the PLAYER LEVEL counter at the top), which unlocks new books, staff and apps. The shop level is a separate gift.",
      "Levels",
      [levels],
      state(missOr("level/player", "after.store.playerLevel > before.store.playerLevel")),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "PLAYER LEVEL goes up at the top of the screen.",
        streamerSensitive: false,
      },
    ),
    command(
      "level/shop",
      "Shop Level Up",
      "Raises the level of the shop the streamer is in (the SHOP LEVEL badge at the top right).",
      "Levels",
      [levels],
      state(missOr("level/shop", "after.store.storeLevel > before.store.storeLevel")),
      { intent: "help", intensity: "medium", viewerFacing: "The SHOP LEVEL badge goes up.", streamerSensitive: false },
    ),
    // ── Customers ───────────────────────────────────────────────────────
    command(
      "customer/add",
      "Add Customer",
      "Sends customers into the shop. Each one carries the viewer's name over their head.",
      "Customers",
      [amount("Customers", "1", 25)],
      state(
        missOr(
          "customer/add",
          "after.customers.added > before.customers.added && after.customers.inShop > before.customers.inShop",
        ),
      ),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A customer with the viewer's name walks in from the street.",
        streamerSensitive: false,
      },
    ),
    command(
      "customer/fast",
      "Fast Customers",
      "Every customer walks much faster for a while.",
      "Customers",
      [seconds("30")],
      timed("customer/fast", "after.customers.speedFactor > 1"),
      { intent: "chaos", intensity: "low", viewerFacing: "Customers race around the shop.", streamerSensitive: false },
    ),
    command(
      "customer/slow",
      "Slow Customers",
      "Every customer walks in slow motion for a while.",
      "Customers",
      [seconds("30")],
      timed("customer/slow", "after.customers.speedFactor < 1"),
      {
        intent: "hinder",
        intensity: "low",
        viewerFacing: "Customers crawl through the shop.",
        streamerSensitive: false,
      },
    ),
    command(
      "customer/tiny",
      "Tiny Customers",
      "Shrinks every customer for a while.",
      "Customers",
      [seconds("30")],
      timed("customer/tiny", "after.customers.scale < 1"),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "Every customer shrinks to half size.",
        streamerSensitive: false,
      },
    ),
    command(
      "customer/giant",
      "Giant Customers",
      "Makes every customer huge for a while.",
      "Customers",
      [seconds("30")],
      timed("customer/giant", "after.customers.scale > 1"),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "Every customer grows into a giant.",
        streamerSensitive: false,
      },
    ),
    command(
      "customer/big-head",
      "Big Head Customers",
      "Gives every customer a huge head for a while.",
      "Customers",
      [seconds("30")],
      timed("customer/big-head", "after.customers.head > 1"),
      { intent: "chaos", intensity: "low", viewerFacing: "Every customer's head swells up.", streamerSensitive: false },
    ),
    command(
      "customer/checkout-all",
      "Checkout Everyone",
      "Every customer in the shop pays for what they are holding and leaves at once.",
      "Customers",
      [],
      state(missOr("customer/checkout-all", "after.customers.checkedOut > before.customers.checkedOut")),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The shop empties and the money comes in.",
        streamerSensitive: false,
      },
    ),
    // ── Deliveries ──────────────────────────────────────────────────────
    command(
      "box/book",
      "Deliver Books",
      "Delivers free boxes of random books, even titles the streamer has not unlocked yet.",
      "Deliveries",
      [amount("Boxes", "1", 10)],
      state(missOr("box/book", "after.delivery.boxes > before.delivery.boxes"), 1500),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A box of books lands at the delivery spot.",
        streamerSensitive: false,
      },
    ),
    command(
      "box/furniture",
      "Deliver Furniture",
      "Delivers a free box with a random shelf or piece of furniture, even one the streamer has not unlocked yet.",
      "Deliveries",
      [amount("Boxes", "1", 10)],
      state(missOr("box/furniture", "after.delivery.boxes > before.delivery.boxes"), 1500),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A furniture box lands at the delivery spot.",
        streamerSensitive: false,
      },
    ),
    command(
      "box/mystery",
      "Deliver Mystery Box",
      "Delivers one of the game's mystery boxes for free.",
      "Deliveries",
      [amount("Boxes", "1", 10)],
      state(missOr("box/mystery", "after.delivery.boxes > before.delivery.boxes"), 1500),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "A mystery box lands at the delivery spot.",
        streamerSensitive: false,
      },
    ),
    // ── Shelves ─────────────────────────────────────────────────────────
    command(
      "shelves/stock",
      "Stock Shelves",
      "Fills every shelf in the shop. Shelves that already have a title are topped up; empty ones get random books.",
      "Shelves",
      [],
      state(missOr("shelves/stock", "after.shelves.items > before.shelves.items"), 1500),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Every shelf fills up with books.",
        streamerSensitive: false,
      },
    ),
    command(
      "shelves/clear",
      "Clear Shelves",
      "Takes every book off every shelf in the shop.",
      "Shelves",
      [],
      state(missOr("shelves/clear", "after.shelves.items === 0 && before.shelves.items > 0"), 1000),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "Every shelf in the shop goes empty.",
        streamerSensitive: true,
      },
    ),
    command(
      "books/remove",
      "Remove Books",
      "Takes books off random shelves.",
      "Shelves",
      [amount("Books", "5", 200)],
      state(missOr("books/remove", "after.shelves.items < before.shelves.items"), 1000),
      { intent: "hinder", intensity: "low", viewerFacing: "Books vanish from the shelves.", streamerSensitive: false },
    ),
    // ── Shop ────────────────────────────────────────────────────────────
    command(
      "shop/expand",
      "Expand Shop",
      "Buys the next section of the shop for free and knocks the wall down.",
      "Shop",
      [],
      state(
        missOr(
          "shop/expand",
          "after.shop.expansions > before.shop.expansions && after.shop.sectionsOwned > before.shop.sectionsOwned",
        ),
        1000,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A wall comes down and the shop gets bigger.",
        streamerSensitive: false,
      },
    ),
    command(
      "shop/open",
      "Open Shop",
      "Flips the sign on the door to OPEN.",
      "Shop",
      [],
      state(missOr("shop/open", "after.store.open === true")),
      { intent: "help", intensity: "low", viewerFacing: "The door sign flips to OPEN.", streamerSensitive: false },
    ),
    command(
      "shop/close",
      "Close Shop",
      "Flips the sign on the door to CLOSED, so no new customers come in.",
      "Shop",
      [],
      state(missOr("shop/close", "after.store.open === false")),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The door sign flips to CLOSED.",
        streamerSensitive: false,
      },
    ),
    command(
      "lights/off",
      "Lights Off",
      "Switches the shop lights off for a while. The wall switch does nothing until the time is up.",
      "Shop",
      [seconds("20")],
      timed("lights/off", "after.store.lightsOn === false"),
      { intent: "hinder", intensity: "medium", viewerFacing: "The shop goes dark.", streamerSensitive: false },
    ),
    command(
      "lights/flicker",
      "Flickering Lights",
      "The shop lights slowly swell and dim for a while. Needs the lights on.",
      "Shop",
      [seconds("15")],
      timed("lights/flicker", "after.shop.flickering === true"),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The shop lights pulse bright and dim.",
        streamerSensitive: false,
      },
    ),
    // ── Player ──────────────────────────────────────────────────────────
    command(
      "player/speed",
      "Speed Up",
      "The streamer walks much faster for a while.",
      "Player",
      [seconds("20")],
      timed("player/speed"),
      {
        intent: "help",
        intensity: "low",
        viewerFacing: "The streamer zooms around the shop.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/slow",
      "Slow Down",
      "The streamer walks very slowly for a while.",
      "Player",
      [seconds("20")],
      timed("player/slow"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer wades through the shop in slow motion.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/backward",
      "Move Backward",
      "Forces the streamer to walk backwards for a while. They can steer by looking, but cannot stop.",
      "Player",
      [seconds("8")],
      timed("player/backward"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer is dragged backwards.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/reverse",
      "Reverse Controls",
      "Swaps the streamer's movement keys for a while: forward is back, left is right.",
      "Player",
      [seconds("15")],
      timed("player/reverse"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer walks the wrong way.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/fall",
      "Make Me Fall",
      "Trips the streamer: they drop to the floor and cannot move for a few seconds.",
      "Player",
      [],
      state(
        missOr(
          "player/fall",
          "after.playerEffects.falls > before.playerEffects.falls && after.playerEffects.falling === true",
        ),
        600,
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The camera drops to the floor and tips over.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/teleport-home",
      "Teleport Home",
      "Sends the streamer back to the shop's starting point by the front door.",
      "Player",
      [],
      state(missOr("player/teleport-home", "after.playerEffects.teleports > before.playerEffects.teleports")),
      {
        intent: "chaos",
        intensity: "low",
        viewerFacing: "The streamer snaps back to the front door.",
        streamerSensitive: false,
      },
    ),
    command(
      "player/teleport-away",
      "Teleport Away",
      "Sends the streamer to the farthest spot they could walk to: down the alley or the far end of the shop.",
      "Player",
      [],
      state(
        missOr(
          "player/teleport-away",
          "after.playerEffects.teleports > before.playerEffects.teleports && after.playerEffects.lastTeleportDistance >= 4",
        ),
      ),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The streamer is dropped far from where they stood.",
        streamerSensitive: false,
      },
    ),
    // ── Screen ──────────────────────────────────────────────────────────
    command(
      "screen/black",
      "Black Screen",
      "The whole game view fades to black for a while.",
      "Screen",
      [seconds("8")],
      timed("screen/black", "after.screen.blackAlpha > 0"),
      { intent: "hinder", intensity: "high", viewerFacing: "The screen fades to black.", streamerSensitive: false },
    ),
    command(
      "screen/upside-down",
      "Upside Down",
      "Turns the streamer's view upside down for a while.",
      "Screen",
      [seconds("15")],
      timed("screen/upside-down", "after.playerEffects.roll > 0"),
      {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The whole shop flips upside down.",
        streamerSensitive: false,
      },
    ),
    // ── Game ────────────────────────────────────────────────────────────
    command(
      "game/end-day",
      "Skip To Closing Time",
      "Jumps the shop clock to closing time, so the day can be ended.",
      "Game",
      [],
      state(missOr("game/end-day", "after.game.closingTime === true")),
      { intent: "chaos", intensity: "medium", viewerFacing: "The clock jumps to 8 PM.", streamerSensitive: true },
    ),
    command(
      "game/close",
      "Close Game",
      "Saves, then closes the game after three seconds (the Alt+F4 gift). Off by default.",
      "Game",
      [],
      // Quits the game, which would break every check after it.
      { kind: "none", reason: "Closes the game process; checked by hand on the bench." },
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "CLOSE GAME appears with the viewer's name, then the game shuts.",
        streamerSensitive: true,
      },
      false,
    ),
    command(
      "game/reset",
      "Reset Game",
      "Backs up the streamer's saves, then starts a brand new game in the same save slot: money, levels, stock and shop are gone.",
      "Game",
      [],
      // Replaces the save with a new game, which would break every state-diff after it.
      { kind: "none", reason: "Replaces the save with a new game; checked by hand on a QA save." },
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "The screen fades and the streamer is back outside an empty shop.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-timer",
      "Reset Game Timer",
      "Holds the streamer in place behind a big countdown. If nobody saves them before it hits zero, a brand new game starts. More gifts add time.",
      "Game",
      [resetSeconds],
      state(
        "after.reset.active && after.reset.timers > before.reset.timers && after.playerEffects.frozen === true",
        800,
      ),
      {
        intent: "hinder",
        intensity: "high",
        viewerFacing: "A giant GAME RESETS IN countdown fills the middle of the screen.",
        streamerSensitive: true,
      },
    ),
    command(
      "game/reset-save",
      "Reset Game Save",
      "Calls off a reset countdown and saves the game, so the streamer can play on. With no countdown running it just saves.",
      "Game",
      [],
      state(
        "after.reset.saves > before.reset.saves && !after.reset.active && after.playerEffects.frozen === false",
        800,
      ),
      {
        intent: "help",
        intensity: "medium",
        viewerFacing: "SAVED! The countdown stops and the streamer can move again.",
        streamerSensitive: false,
      },
    ),
  ],
};

export default manifest;
