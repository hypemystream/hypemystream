import { UE4SS_SETTINGS_PATCH } from "../src/engine-config";
import type { Command, Design, Field, GameManifest, HandlerSource } from "../src/schema";

// bm_handlers.lua registers every command through `event({ code = "<prefix>/<sub>", ... })` or a small
// helper (`speedEvent("player/espresso", ...)`), so each prefix scans for its quoted code strings.
const LUA_HANDLERS = "games/unreal/Better-Mart/lua/bm_handlers.lua";
const luaHandlerSource = (prefix: string): HandlerSource => ({
  path: LUA_HANDLERS,
  prefix: `${prefix}/`,
  pattern: `"${prefix}/([a-z_]+)"`,
});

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

const durationField = (defaultSeconds: number, minimum: number, maximum: number): Field => ({
  name: "duration",
  label: "Duration",
  type: "number",
  defaultValue: String(defaultSeconds),
  exampleValue: String(defaultSeconds),
  minimum,
  maximum,
  step: 1,
  ui: { control: "slider", suffix: "seconds" },
});

const amountField = (label: string, defaultValue: number, minimum: number, maximum: number, step = 1): Field => ({
  name: "amount",
  label,
  type: "number",
  defaultValue: String(defaultValue),
  exampleValue: String(defaultValue),
  minimum,
  maximum,
  step,
  ui: { control: "slider" },
});

// Money amounts are typed in (any value up to $100,000) rather than dragged on a slider.
const moneyField: Field = {
  name: "amount",
  label: "Money",
  type: "number",
  defaultValue: "250",
  exampleValue: "250",
  minimum: 1,
  maximum: 100000,
  step: 1,
  ui: { control: "input" },
};

// The mod's /api/state carries runtime.lastResult (the dispatch outcome) plus engine counters. A timed
// or job event is accepted when it started, extended, merged into, or queued behind a busy lane.
const ACCEPTED = (code: string) =>
  `after.ready === true && after.runtime.lastResult.command === "${code}" && after.runtime.lastResult.status === "ok"`;

const command = (
  code: string,
  name: string,
  description: string,
  category: string,
  fields: Field[],
  assert: string,
  design: Design,
  settleMs = 1500,
): Command => ({
  code,
  name,
  description,
  category,
  fields: [...fields, attributionField],
  enabled: true,
  verify: { kind: "state-diff", settleMs, assert: `${ACCEPTED(code)} && (${assert})` },
  design,
});

const QUEUED_OR_FIRED =
  "after.stats.fired > before.stats.fired || after.stats.queued > before.stats.queued || after.stats.extended > before.stats.extended || after.stats.merged > before.stats.merged";

const commands: Command[] = [
  // ---- Store -----------------------------------------------------------------------------------------
  command(
    "store/power_cut",
    "Power Cut",
    "The store lights fade out, leaving only red emergency lighting for a while.",
    "Store",
    [durationField(20, 5, 120)],
    QUEUED_OR_FIRED,
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "The Mart's lights fade out and the whole store glows emergency red with a countdown.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/disco",
    "Disco Mart",
    "The store turns into a disco with colour-cycling party lights for a while.",
    "Store",
    [durationField(20, 5, 120)],
    QUEUED_OR_FIRED,
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "Party lights sweep the aisles in cycling colours while the streamer keeps working.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/rush_hour",
    "Rush Hour",
    "The store clock runs four times faster for a while.",
    "Store",
    [durationField(45, 10, 180)],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The in-game clock races ahead and the working day starts slipping away.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/sign_hijack",
    "Sign Hijack",
    "The giant store sign shows the viewer's name for a while, then changes back.",
    "Store",
    [durationField(45, 10, 180)],
    QUEUED_OR_FIRED,
    {
      intent: "social",
      intensity: "low",
      viewerFacing: "The Better Mart sign above the entrance reads '<viewer>'s Mart' until the timer ends.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/mess",
    "Clean-up on Aisle 5",
    "Dirt spots appear around the streamer, tagged with the viewer's name, and join the store's cleaning list.",
    "Store",
    [amountField("Dirt spots", 6, 1, 25)],
    "after.stats.fired > before.stats.fired",
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Grimy stains splatter across the floor and the game's dirt-spot counter jumps.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/checkout_crash",
    "Break Machine",
    "A machine breaks down and has to be repaired with the wrench. Random only picks machines the store has.",
    "Store",
    [
      {
        name: "machine",
        label: "Machine",
        type: "select",
        defaultValue: "random",
        exampleValue: "random",
        options: [
          { label: "Random", value: "random" },
          { label: "Till", value: "till" },
          { label: "Jewellery Till", value: "jewellery_till" },
          { label: "Fruit & Veg Scale", value: "fruit_scale" },
          { label: "Butcher Scale", value: "butcher_scale" },
          { label: "Fish Scale", value: "fish_scale" },
          { label: "Pallet Stacker", value: "pallet_stacker" },
          { label: "Pallet Disposal", value: "pallet_disposal" },
        ],
      },
    ],
    // Waits in its lane while every machine is already broken, so a queued gift also passes.
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "A machine breaks, the game raises a red repair alert, and the streamer grabs the wrench.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/flicker",
    "Flickering Lights",
    "The store lights sag and flicker like a failing power supply, with slow, smooth dips that are safe for photosensitive viewers.",
    "Store",
    [durationField(20, 5, 120)],
    QUEUED_OR_FIRED,
    {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "The Mart's lights keep dipping and recovering as if the power is failing, without any strobing.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/clean",
    "Clean Store",
    "Every dirt spot and piece of litter in the store is cleaned up instantly.",
    "Store",
    [],
    "after.stats.fired > before.stats.fired",
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "All the grime vanishes and the game's dirt-spot task list clears.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/close_now",
    "Closing Time",
    "Closes the Mart right now: the clock jumps to closing time, every shopper is sent home and the day ends.",
    "Store",
    [],
    QUEUED_OR_FIRED,
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "The Mart shuts its doors at once, the shoppers vanish and the day's recap is ready.",
      streamerSensitive: true,
    },
    3000,
  ),
  command(
    "store/expand",
    "Expand Store",
    "Unlocks the next store extension for free, knocking down a wall to make the shop floor bigger.",
    "Store",
    [],
    "after.stats.fired > before.stats.fired && after.extensions >= before.extensions",
    {
      intent: "help",
      intensity: "high",
      viewerFacing: "A wall slides away and the shop floor grows by the next extension.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/expand_storage",
    "Expand Storage",
    "Unlocks the next warehouse extension for free (then the cold room once the warehouse is full size).",
    "Store",
    [],
    "after.stats.fired > before.stats.fired && after.extensions >= before.extensions",
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "The stock room grows by the next warehouse extension.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/raise_prices",
    "Raise Prices",
    "Every shelf price goes up by half for a while, then the store's own prices come back.",
    "Store",
    [durationField(60, 10, 600)],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Every price tag in the Mart jumps 50% and shoppers start grumbling about the prices.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/lower_prices",
    "Lower Prices",
    "Every shelf price is cut in half for a while, then the store's own prices come back.",
    "Store",
    [durationField(60, 10, 600)],
    QUEUED_OR_FIRED,
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "A half-price sale hits every shelf: the tills fill up but each sale earns less.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/late_delivery",
    "Late Delivery",
    "Delivery trucks on the way stop counting down for a while.",
    "Store",
    [durationField(60, 10, 600)],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "low",
      viewerFacing: "The ordered stock is stuck in traffic: the loading bay countdown freezes.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/express_delivery",
    "Express Delivery",
    "For a while, every delivery truck on the way arrives within seconds.",
    "Store",
    [durationField(60, 10, 600)],
    QUEUED_OR_FIRED,
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "Ordered stock pulls into the loading bay right away instead of waiting.",
      streamerSensitive: false,
    },
  ),
  command(
    "store/coffee_break",
    "Coffee Break",
    "Every employee stops working for a while. Waits for a hired employee.",
    "Store",
    [durationField(30, 5, 600)],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The whole staff downs tools for a coffee and the streamer has to cover their jobs.",
      streamerSensitive: false,
    },
  ),
  // ---- Money ------------------------------------------------------------------------------------------
  command(
    "money/tip",
    "Add Money",
    "Adds money to the store's balance.",
    "Money",
    [moneyField],
    "after.money > before.money",
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The money counter ticks up with the game's own cash animation.",
      streamerSensitive: false,
    },
  ),
  command(
    "money/tax",
    "Remove Money",
    "Removes money from the store's balance (never below zero).",
    "Money",
    [moneyField],
    "after.money <= before.money",
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The taxman takes a cut and the balance drops with a red flash.",
      streamerSensitive: true,
    },
  ),
  command(
    "money/gems",
    "Gem Gift",
    "Adds gems the streamer can spend on new product lines.",
    "Money",
    [amountField("Gems", 1, 1, 50)],
    "after.gems > before.gems",
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "The red gem counter goes up, ready to unlock new products.",
      streamerSensitive: false,
    },
  ),
  command(
    "money/xp",
    "Add Level",
    "The store goes up one level, with the game's level-up card and its gem reward.",
    "Money",
    [],
    "after.level >= before.level",
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "The game's level-up card pops up and new products become available.",
      streamerSensitive: false,
    },
  ),
  command(
    "money/level_down",
    "Remove Level",
    "The store drops one level (never below level 1). Gems and products already bought are kept.",
    "Money",
    [],
    "after.level <= before.level",
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The level badge drops by one and the game announces the demotion.",
      streamerSensitive: true,
    },
  ),
  // ---- Customers --------------------------------------------------------------------------------------
  command(
    "customers/rush",
    "Customer Rush",
    "A wave of extra shoppers arrives. More rushes add up with no cap. Waits for the Mart to open.",
    "Customers",
    [amountField("Shoppers", 5, 1, 100)],
    QUEUED_OR_FIRED,
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "A crowd of shoppers pours through the doors, one after another.",
      streamerSensitive: false,
    },
    5000,
  ),
  command(
    "customers/tiny",
    "Tiny Shoppers",
    "Every shopper shrinks for a while. Waits for the Mart to open.",
    "Customers",
    [durationField(30, 5, 180)],
    QUEUED_OR_FIRED,
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "Shoppers shrink to knee height and push their carts around the aisles.",
      streamerSensitive: false,
    },
  ),
  command(
    "customers/giant",
    "Giant Shoppers",
    "Every shopper grows huge for a while. Waits for the Mart to open.",
    "Customers",
    [durationField(30, 5, 180)],
    QUEUED_OR_FIRED,
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "Towering shoppers stomp through the store for the length of the timer.",
      streamerSensitive: false,
    },
  ),
  command(
    "customers/named",
    "Named Customers",
    "Shoppers arrive with the viewer's name floating above their heads. Waits for the Mart to open.",
    "Customers",
    [amountField("Shoppers", 1, 1, 20)],
    QUEUED_OR_FIRED,
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The viewer walks into the Mart as a shopper, name tag and all.",
      streamerSensitive: false,
    },
    3000,
  ),
  // ---- Stock ------------------------------------------------------------------------------------------
  command(
    "stock/delivery",
    "Surprise Delivery",
    "Boxes of unlocked products are dropped in front of the streamer.",
    "Stock",
    [amountField("Boxes", 3, 1, 12)],
    QUEUED_OR_FIRED,
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "Fresh cartons of real products land at the streamer's feet, ready to shelve.",
      streamerSensitive: false,
    },
    3000,
  ),
  command(
    "stock/box_rain",
    "Box Rain",
    "Product boxes rain down all around the streamer.",
    "Stock",
    [amountField("Boxes", 10, 3, 40)],
    QUEUED_OR_FIRED,
    {
      intent: "chaos",
      intensity: "medium",
      viewerFacing: "Cartons tumble out of the sky and scatter across the floor.",
      streamerSensitive: false,
    },
    4000,
  ),
  command(
    "stock/shoplifter",
    "Shoplifter",
    "Items vanish from stocked shelves.",
    "Stock",
    [amountField("Items", 8, 1, 60)],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Products disappear off the shelves one by one and need restocking.",
      streamerSensitive: false,
    },
    4000,
  ),
  command(
    "stock/restock",
    "Restock All",
    "Every labelled shelf in the store is filled to the top with its product.",
    "Stock",
    [],
    QUEUED_OR_FIRED,
    {
      intent: "help",
      intensity: "high",
      viewerFacing: "Shelf after shelf fills up to the brim in a few seconds.",
      streamerSensitive: false,
    },
    4000,
  ),
  command(
    "stock/empty_all",
    "Empty All Shelves",
    "Every shelf in the store is emptied. Waits for a stocked shelf.",
    "Stock",
    [],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The whole store is stripped bare, shelf by shelf.",
      streamerSensitive: true,
    },
    4000,
  ),
  // ---- Player -----------------------------------------------------------------------------------------
  command(
    "player/slip",
    "Banana Peel",
    "The streamer slips, flies backwards and stares at the ceiling for a moment.",
    "Player",
    [],
    QUEUED_OR_FIRED,
    {
      intent: "chaos",
      intensity: "low",
      viewerFacing: "The camera whips up to the ceiling as the streamer slips and lands on their back.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/freeze",
    "Frozen Solid",
    "The streamer can't move for a few seconds.",
    "Player",
    [durationField(6, 2, 30)],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The streamer is rooted to the spot while the countdown runs.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/espresso",
    "Fast Speed",
    "The streamer moves 1.8x faster for a while.",
    "Player",
    [durationField(20, 5, 180)],
    QUEUED_OR_FIRED,
    {
      intent: "help",
      intensity: "low",
      viewerFacing: "The streamer zooms around the store at double pace.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/heavy_boxes",
    "Slow Speed",
    "The streamer moves at half speed for a while.",
    "Player",
    [durationField(20, 5, 180)],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "Every step is a slog while the timer runs.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/giant",
    "Giant Manager",
    "The streamer grows to almost twice their size for a while.",
    "Player",
    [durationField(25, 5, 120)],
    QUEUED_OR_FIRED,
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The camera rises as the manager towers over the shelves.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/tiny",
    "Tiny Manager",
    "The streamer shrinks to a fraction of their size for a while.",
    "Player",
    [durationField(25, 5, 120)],
    QUEUED_OR_FIRED,
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "The camera drops to floor level and every shelf looks enormous.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/upside_down",
    "Upside Down",
    "The streamer's view flips upside down for a while.",
    "Player",
    [durationField(15, 5, 90)],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The whole store flips over and the streamer has to work upside down.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/shaky_cam",
    "Shaky Camera",
    "The streamer's view wobbles like a hand-held camera for a while.",
    "Player",
    [
      durationField(15, 5, 90),
      {
        name: "intensity",
        label: "Intensity",
        type: "select",
        defaultValue: "medium",
        exampleValue: "medium",
        options: [
          { label: "Low", value: "low" },
          { label: "Medium", value: "medium" },
          { label: "High", value: "high" },
        ],
        ui: { control: "segmented" },
      },
    ],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The whole view shakes and sways while the streamer tries to work.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/teleport",
    "Lost in the Car Park",
    "Teleports the streamer to a random spot in the customer car park.",
    "Player",
    [],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The streamer is suddenly standing in the car park and has to run back inside.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/invert_mouse",
    "Invert Mouse",
    "The streamer's mouse look is inverted (left/right and up/down) for a while.",
    "Player",
    [durationField(20, 5, 300)],
    QUEUED_OR_FIRED,
    {
      intent: "hinder",
      intensity: "medium",
      viewerFacing: "The streamer's camera turns the wrong way every time they move the mouse.",
      streamerSensitive: false,
    },
  ),
  command(
    "player/jail",
    "Jail",
    "Locks the streamer in a cell outside the entrance with a countdown. More Jail adds time.",
    "Player",
    [durationField(30, 5, 600)],
    "after.jail.active === true && after.jail.remaining > 0",
    {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "The streamer is thrown behind bars outside the Mart and has to watch the countdown.",
      streamerSensitive: true,
    },
  ),
  command(
    "player/leave_jail",
    "Leave Jail",
    "Sets the streamer free from Jail right away, back where they were caught.",
    "Player",
    [],
    "after.jail.active === false",
    {
      intent: "help",
      intensity: "medium",
      viewerFacing: "The cell door swings open and the streamer is straight back to work.",
      streamerSensitive: false,
    },
  ),
  // ---- Fun --------------------------------------------------------------------------------------------
  command(
    "fun/confetti",
    "Party Time",
    "Confetti rains over the screen with a party notification.",
    "Fun",
    [],
    "after.stats.fired > before.stats.fired",
    {
      intent: "cosmetic",
      intensity: "low",
      viewerFacing: "Confetti falls over the whole screen and the game announces the viewer's party.",
      streamerSensitive: false,
    },
  ),
  // ---- Game: Bankruptcy (the reset trio), fired in this order by verify-game -------------------------
  {
    code: "game/reset",
    name: "Reset Game",
    description:
      "Bankruptcy: the Mart is foreclosed and restarts as a brand-new level-1 store under the same save (backed up first).",
    category: "Game",
    fields: [attributionField],
    enabled: true,
    verify: {
      kind: "none",
      reason: "Destructive by design; runtime verification must use a disposable save.",
    },
    design: {
      intent: "hinder",
      intensity: "high",
      viewerFacing: "FORECLOSED! The Mart reopens as a brand-new store at level 1.",
      streamerSensitive: true,
    },
  },
  command(
    "game/timer",
    "Reset Game Timer",
    "Freezes the Mart behind a Bankruptcy countdown; the store resets at zero unless someone bails it out.",
    "Game",
    [
      {
        name: "seconds",
        label: "Countdown (seconds)",
        type: "number",
        defaultValue: "60",
        exampleValue: "60",
        minimum: 1,
        maximum: 600,
        step: 1,
        ui: { control: "slider", suffix: "seconds" },
      },
    ],
    "after.reset.phase === 'countdown' && after.reset.remaining > 0 && after.reset.paused === true",
    {
      intent: "challenge",
      intensity: "high",
      viewerFacing: "A BANKRUPTCY! countdown freezes the Mart; chat has until zero to bail it out or the store resets.",
      streamerSensitive: true,
    },
    500,
  ),
  command(
    "game/save",
    "Reset Game Save",
    "Bails the Mart out of a running Bankruptcy countdown and saves the store; with no countdown it just saves.",
    "Game",
    [],
    "after.reset.phase !== 'countdown' && after.reset.paused === false",
    {
      intent: "help",
      intensity: "high",
      viewerFacing: "BAILED OUT! The countdown stops, the store is saved and play resumes.",
      streamerSensitive: false,
    },
    500,
  ),
];

/**
 * Better Mart Simulator (Exanticx Studio, UE 5.7.4, Steam app 3498270) — UE4SS Lua mod with an
 * HMAC-signed HTTP bridge on 127.0.0.1:6108.
 *
 * Named Customers and Clean-up on Aisle 5 go through the game's own Twitch rewards (0.8.4+) for the
 * floating viewer name tags; the mod removes the game's Twitch-branded alerts those calls create.
 * Jail runs outside the lanes: it fires at once, repeats add time with no cap, and while it runs
 * gifts that move or resize the streamer wait. Leave Jail ends it.
 *
 * Every command runs through the mod's event engine: timed/long-running commands own a lane
 * (lights, clock, sign, body, speed, size, camera, crowd, crowdsize, stock, machines, doors), so
 * conflicting gifts queue instead of clobbering each other, and a themed top-centre banner shows
 * what is running, what is next, and who sent it. Gifts that need a game precondition wait in their
 * lane instead of fizzling: customers wait for the Mart to open, Till Meltdown for a working till,
 * Restock / Shoplifter for a stocked shelf. The Bankruptcy trio (game/timer, game/save,
 * game/reset) freezes the Mart behind a countdown card, bails it out with the game's own save, or
 * rebuilds it as a fresh level-1 store in the same save. Every command was fired live through the
 * signed bridge (games/unreal/Better-Mart/docs/event-design.md).
 *
 * Dev-only verbs (need scripts/dev/hms-dev.flag; never shipped): `diag/env`, `dev/load`,
 * `dev/shot`, `dev/reset`, `dev/probe`.
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "better-mart",
  gameId: "game-better-mart",
  name: "Better Mart Simulator",
  engine: "unreal",
  steamAppId: "3498270",
  mod: {
    stagingAutopublish: true,
    port: 6108,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      luaHandlerSource("store"),
      luaHandlerSource("money"),
      luaHandlerSource("customers"),
      luaHandlerSource("stock"),
      luaHandlerSource("player"),
      luaHandlerSource("fun"),
      luaHandlerSource("game"),
    ],
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "{binariesPath}/ue4ss/Mods/{modFolder}",
    sharedRuntime: "ue4ss",
  },
  engineConfig: {
    engine: "unreal",
    port: 6108,
    binariesPath: "BetterMart/Binaries/Win64",
    exeName: "BetterMart-Win64-Shipping.exe",
    modFolder: "HypeMyStreamMod",
    // UE 5.7 needs a current experimental UE4SS; discovery and every live test ran on
    // UE4SS_v3.0.1-1140-gf58e8f84.
    ue4ss: { variant: "stock", sourceTag: "experimental-latest", settingsPatch: UE4SS_SETTINGS_PATCH },
    antiCheat: null,
    ipcDirs: [],
  },
  commands,
};

export default manifest;
