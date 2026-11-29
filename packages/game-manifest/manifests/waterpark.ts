import type { Field, GameManifest, HandlerSource } from "../src/schema";

// The mod declares every command as a quoted "prefix/sub" code in its event catalogue (EffectModule.Events.cs /
// EffectModule.World.cs / EffectModule.Reset.cs); T2 scans those files for each prefix.
const MOD_DIR = "games/unity/Waterpark Simulator/src/EmbeddedServer.Mod";
const CATALOGUE_FILES = ["EffectModule.Events.cs", "EffectModule.World.cs", "EffectModule.Reset.cs"];
const handlerSources = (prefixes: string[]): HandlerSource[] =>
  prefixes.flatMap((prefix) =>
    CATALOGUE_FILES.map((file) => ({
      path: `${MOD_DIR}/${file}`,
      prefix: `${prefix}/`,
      pattern: `"${prefix}\/([a-z_]+)"`,
    })),
  );

const durationField = (seconds: string): Field => ({
  name: "duration",
  label: "Duration (seconds)",
  type: "number",
  defaultValue: seconds,
  exampleValue: seconds,
});
const countField = (count: string): Field => ({
  name: "count",
  type: "number",
  defaultValue: count,
  exampleValue: count,
});
const countdownField: Field = {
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
const viewerNameField: Field = { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "{nickname}" };

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "waterpark-simulator",
  // Resolves to the live staging row (UUID PK, mod_slug=waterpark-simulator); there is no
  // "game-waterpark-simulator" row. gameId-slug T0 check stays a warn for this (decision A).
  gameId: "34c7cd7a-83de-4c65-99d1-104ecc6bd536",
  name: "Waterpark Simulator",
  engine: "unity",
  steamAppId: "3293260",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: handlerSources([
      "park",
      "player",
      "teleport",
      "cheat",
      "guest",
      "staff",
      "attraction",
      "mess",
      "money",
      "weather",
      "water",
      "event",
      "game",
    ]),
  },
  // BepInEx plugin: we own the EmbeddedServer plugin folder under BepInEx/plugins, and depend on the
  // shared BepInEx runtime. Literal install-relative path (Unity engine_config is {} so the
  // FootprintCtx carries no binariesPath/modFolder to interpolate).
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/EmbeddedServer",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:3293260",
    ipcChannels: ["waterpark:effect", "waterpark:status"],
  },
  commands: [
    // ── Park ─────────────────────────────────────────────────────────────
    {
      code: "park/open",
      name: "Open Park",
      description: "Open the park for the day",
      category: "Park",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        // park/open now force-flips the GameStage when the game's same-day guard blocks
        // OpenPark(), so this genuinely asserts the park ended up open (no masking clause).
        assert: "after.parkOpen === true || after.gameStage === 'ParkOpened'",
      },
    },
    {
      code: "park/close",
      name: "Close Park",
      description: "Close the park early",
      category: "Park",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.parkOpen === false",
      },
    },
    {
      code: "park/name",
      name: "Rename Park",
      description: "Change the displayed park name",
      category: "Park",
      fields: [{ name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "Wave Crest" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2500,
        assert: "after.parkName === params.name",
      },
    },

    // ── Progression — park "level", "stars" and "prestige" are ONE 0–5 value ─
    {
      code: "park/add_level",
      name: "Add Level",
      description: "Raise the player level (the number in the XP badge) by N",
      category: "Progression",
      fields: [{ name: "amount", type: "number", defaultValue: "1", exampleValue: "1" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "park/remove_level",
      name: "Remove Level",
      description: "Lower the player level (the number in the XP badge) by N",
      category: "Progression",
      fields: [{ name: "amount", type: "number", defaultValue: "1", exampleValue: "1" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "park/add_star",
      name: "Add Star",
      description: "Add N stars to the park rating (up to 5)",
      category: "Progression",
      fields: [{ name: "amount", type: "number", defaultValue: "1", exampleValue: "1" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "park/remove_star",
      name: "Remove Star",
      description: "Remove N stars from the park rating",
      category: "Progression",
      fields: [{ name: "amount", type: "number", defaultValue: "1", exampleValue: "1" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ── Player ───────────────────────────────────────────────────────────
    {
      code: "player/jail",
      name: "Jail Player",
      description: "Lock the player in a barred cage above the park with an on-screen countdown; repeat jails add time",
      category: "Player",
      fields: [
        { name: "duration", type: "number", defaultValue: "5", exampleValue: "3" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "Alex" },
      ],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "Player is locked in a barred cage high above the park with an on-screen JAILED countdown; repeat jails stack more time; teleport/spawn won't free them; they respawn at the entrance when the timer ends",
      },
    },
    {
      code: "player/break_jail",
      name: "Break Jail",
      description: "Clear the entire sentence and release the player from jail",
      category: "Player",
      fields: [{ name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "Alex" }],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.jailSecondsRemaining === 0",
      },
    },
    {
      code: "player/reduce_sentence",
      name: "Reduce Sentence",
      description: "Remove seconds from the jail sentence; release the player when no time remains",
      category: "Player",
      fields: [
        { name: "duration", type: "number", defaultValue: "5", exampleValue: "3" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "Alex" },
      ],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "Stack two jail gifts, then reduce the sentence. The same timer flashes, then shows green -seconds (viewer) before resuming. Check attribution after release too. Does nothing when free.",
      },
    },
    {
      code: "teleport/spawn",
      name: "Respawn Player",
      description: "Respawn the player at the park entrance",
      category: "Player",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "player/ragdoll",
      name: "Ragdoll Me",
      description: "Make the streamer's character go limp and topple over",
      category: "Player",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "player/launch",
      name: "Sky Launch",
      description: "Blast the streamer into the sky — Small, Medium or Mega; gifts while still airborne stack higher",
      category: "Player",
      fields: [
        {
          name: "strength",
          label: "Strength",
          type: "select",
          defaultValue: "small",
          exampleValue: "mega",
          options: [
            { label: "Small", value: "small" },
            { label: "Medium", value: "medium" },
            { label: "Mega", value: "mega" },
          ],
          ui: { control: "segmented" },
        },
      ],
      enabled: true,
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing:
          "The streamer's character rockets skyward and flails back down; a gift mid-air stacks another launch.",
        streamerSensitive: true,
      },
      verify: {
        kind: "state-diff",
        settleMs: 900,
        assert: "after.launchesThisSession > before.launchesThisSession",
      },
    },

    // ── Cheats ───────────────────────────────────────────────────────────
    {
      code: "cheat/repair_park",
      name: "Repair Park",
      description: "Repair every attraction and infrastructure piece",
      category: "Cheats",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ── Economy ──────────────────────────────────────────────────────────
    {
      code: "money/add",
      name: "Give Money",
      description: "Give the park cash (default $500)",
      category: "Economy",
      fields: [{ name: "amount", type: "number", defaultValue: "500", exampleValue: "500" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "money/remove",
      name: "Remove Money",
      description: "Take cash away from the park (default $500)",
      category: "Economy",
      fields: [{ name: "amount", type: "number", defaultValue: "500", exampleValue: "500" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ── Guests ───────────────────────────────────────────────────────────
    {
      code: "guest/spawn",
      name: "Spawn Prepaid Guests",
      description: "N visitors appear already inside the park (ticket paid) with an optional name on the nameplate",
      category: "Guests",
      fields: [
        { name: "count", type: "number", defaultValue: "1", exampleValue: "5" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "{nickname}" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/spawn_queue",
      name: "Spawn Paying Guests",
      description:
        "N visitors walk up from the street, queue at the gate and buy a ticket, with an optional name on the nameplate (park must be open)",
      category: "Guests",
      fields: [
        { name: "count", type: "number", defaultValue: "1", exampleValue: "5" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "{nickname}" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/spawn_vandal",
      name: "Spawn Vandals",
      description: "Spawn troublemaker vandals who graffiti the park",
      category: "Guests",
      fields: [
        { name: "count", type: "number", defaultValue: "5", exampleValue: "3" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "{nickname}" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/spawn_pooper",
      name: "Spawn Pool Poopers",
      description: "Spawn pool poopers who leave presents in the water",
      category: "Guests",
      fields: [
        { name: "count", type: "number", defaultValue: "5", exampleValue: "3" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "{nickname}" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/spawn_drunk",
      name: "Spawn Drunks",
      description: "Spawn drunk guests who stagger and cause chaos",
      category: "Guests",
      fields: [
        { name: "count", type: "number", defaultValue: "5", exampleValue: "3" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "{nickname}" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/spawn_queso",
      name: "Spawn Queso",
      description: "Spawn a Queso-trait visitor",
      category: "Guests",
      fields: [
        { name: "count", type: "number", defaultValue: "1", exampleValue: "3" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "{nickname}" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/spawn_smelly",
      name: "Spawn Smelly",
      description: "Spawn a Smelly-trait visitor",
      category: "Guests",
      fields: [
        { name: "count", type: "number", defaultValue: "1", exampleValue: "3" },
        { name: "name", type: "text", defaultValue: "{nickname}", exampleValue: "{nickname}" },
      ],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/ragdoll_all",
      name: "Ragdoll All Customers",
      description: "Every park visitor collapses into a ragdoll at once",
      category: "Guests",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "guest/ragdoll_random",
      name: "Ragdoll Random Customer",
      description: "One random park visitor collapses into a ragdoll",
      category: "Guests",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ── Staff ────────────────────────────────────────────────────────────
    {
      code: "staff/hire",
      name: "Hire Staff",
      description:
        "Hire one staff member of a chosen type, even past the park's staff limit (Random prefers roles with room)",
      category: "Staff",
      fields: [
        {
          name: "type",
          type: "select",
          defaultValue: "random",
          options: [
            { label: "Random", value: "random" },
            { label: "Cashier", value: "cashier" },
            { label: "Janitor", value: "janitor" },
            { label: "Mechanic", value: "mechanic" },
            { label: "Vendor", value: "vendor" },
            { label: "Restocker", value: "restocker" },
            { label: "Medic", value: "medic" },
            { label: "Lifeguard", value: "lifeguard" },
          ],
        },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "staff/fire",
      name: "Fire Staff",
      description: "Fire one staff member of a chosen type (or a random one)",
      category: "Staff",
      fields: [
        {
          name: "type",
          type: "select",
          defaultValue: "random",
          options: [
            { label: "Random", value: "random" },
            { label: "Cashier", value: "cashier" },
            { label: "Janitor", value: "janitor" },
            { label: "Mechanic", value: "mechanic" },
            { label: "Vendor", value: "vendor" },
            { label: "Restocker", value: "restocker" },
            { label: "Medic", value: "medic" },
            { label: "Lifeguard", value: "lifeguard" },
          ],
        },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "staff/fire_all",
      name: "Fire All Staff",
      description: "Fire every employee in the park at once",
      category: "Staff",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ── Attractions ──────────────────────────────────────────────────────
    {
      code: "attraction/delete_all",
      name: "Delete All Buildings",
      description: "Demolish all placed park buildings, including rides",
      category: "Attractions",
      fields: [],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "On a disposable test park, place rides and other buildings, then fire. Buildings disappear through native demolition; check guests, rebuilding, and save/reload. Repeat on the empty park.",
      },
    },
    {
      code: "attraction/break_all",
      name: "Break All Attractions",
      description: "Break every attraction in the park at once",
      category: "Attractions",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "attraction/break_random",
      name: "Break Random Attraction",
      description: "Break a single random working attraction",
      category: "Attractions",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "attraction/repair_random",
      name: "Repair Random Attraction",
      description: "Repair a single random broken attraction",
      category: "Attractions",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ── Mess — real CleaningSystem prefabs via PooledSpawnSystem ─────────
    {
      code: "mess/spawn_puddle",
      name: "Spawn Puddles",
      description: "Spawn puddles that require mopping",
      category: "Cleanliness",
      fields: [{ name: "count", type: "number", defaultValue: "3", exampleValue: "5" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "mess/spawn_trash",
      name: "Spawn Trash",
      description: "Spawn trash that janitors must clean",
      category: "Cleanliness",
      fields: [{ name: "count", type: "number", defaultValue: "3", exampleValue: "5" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "mess/spawn_poo",
      name: "Spawn Bird Poo",
      description: "Spawn bird droppings around the player",
      category: "Cleanliness",
      fields: [{ name: "count", type: "number", defaultValue: "3", exampleValue: "5" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "mess/spawn_poop",
      name: "Spawn Poop",
      description: "Spawn human poop that pooper guests leave behind",
      category: "Cleanliness",
      fields: [{ name: "count", type: "number", defaultValue: "3", exampleValue: "5" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "mess/spawn_dirt",
      name: "Spawn Dirt",
      description: "Spawn dirt patches that need sweeping",
      category: "Cleanliness",
      fields: [{ name: "count", type: "number", defaultValue: "3", exampleValue: "5" }],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "park/clean",
      name: "Clean All",
      description: "Instantly clear all mess in the park at once — litter, dirt, puddles, and poo",
      category: "Cleanliness",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "mess/clean_one",
      name: "Clean One",
      description: "Clean a single piece of mess — the one nearest the player",
      category: "Cleanliness",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "mess/clean_water",
      name: "Clean Water",
      description: "Instantly clear the dirt from every swimming pool's water (pools only, not litter)",
      category: "Cleanliness",
      fields: [],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "mess/pee_water",
      name: "Pee Water",
      description: "Contaminate the pool water — choose a small or large amount of pee",
      category: "Cleanliness",
      fields: [
        {
          name: "amount",
          type: "select",
          defaultValue: "small",
          options: [
            { label: "Small amount", value: "small" },
            { label: "Large amount", value: "large" },
          ],
        },
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },

    // ── New in 2.0 ───────────────────────────────────────────────────────
    {
      code: "player/moon_gravity",
      name: "Moon Gravity",
      description: "Low gravity and huge floaty jumps for the streamer for a while",
      category: "Player",
      fields: [durationField("30")],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "player/sugar_rush",
      name: "Sugar Rush",
      description: "The streamer runs much faster for a while",
      category: "Player",
      fields: [durationField("30")],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "player/butterfingers",
      name: "Butterfingers",
      description: "Knock the tool out of the streamer's hands and send it flying",
      category: "Player",
      fields: [],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "The held tool (or a random hotbar tool) is flung away and has to be picked back up",
      },
    },
    {
      code: "guest/spawn_magnate",
      name: "Spawn Big Spender",
      description: "A top-hatted big spender arrives and drops piles of cash around the park",
      category: "Guests",
      fields: [countField("1"), viewerNameField],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/spawn_saboteur",
      name: "Spawn Saboteur",
      description: "A sledgehammer-wielding saboteur sneaks in and pulls the pool plugs",
      category: "Guests",
      fields: [countField("1"), viewerNameField],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/spawn_mafia",
      name: "Spawn Mafia Goons",
      description: "Suited mafia goons arrive and start breaking things",
      category: "Guests",
      fields: [countField("3"), viewerNameField],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 2000,
        assert: "after.visitorsSpawnedThisSession > before.visitorsSpawnedThisSession",
      },
    },
    {
      code: "guest/hot_foot",
      name: "Hot Foot",
      description: "Set a few guests on fire — they sprint for the water unless the streamer hoses them down",
      category: "Guests",
      fields: [countField("3")],
      enabled: true,
      verify: { kind: "visual", hint: "The chosen guests burn and run for water; the water gun puts them out" },
    },
    {
      code: "mess/banana_peels",
      name: "Banana Peels",
      description: "Scatter banana peels and make everyone slip for a while",
      category: "Cleanliness",
      fields: [countField("12"), durationField("45")],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "water/pull_plug",
      name: "Pull the Plug",
      description: "Every pool starts draining — the streamer has to put the plugs back",
      category: "Water",
      fields: [durationField("60")],
      enabled: true,
      verify: {
        kind: "visual",
        hint: "Pools drain; plugs can be closed by hand; any still open refill when the timer ends",
      },
    },
    {
      code: "water/foam_party",
      name: "Foam Party",
      description: "The pools fill with foam and the guests start dancing",
      category: "Water",
      fields: [durationField("45")],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "park/dumpster_fire",
      name: "Dumpster Fire",
      description: "Every bin in the park catches fire",
      category: "Park Events",
      fields: [],
      enabled: true,
      verify: { kind: "visual", hint: "Every trash can burns until put out" },
    },
    {
      code: "event/seagulls",
      name: "Seagull Attack",
      description: "A flock of seagulls circles the park and bombs it with droppings",
      category: "Park Events",
      fields: [durationField("30")],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    {
      code: "weather/change",
      name: "Change Weather",
      description: "Change the weather for a while — rain, a rainbow, fog, a heatwave and more",
      category: "Weather",
      fields: [
        {
          name: "weather",
          label: "Weather",
          type: "select",
          defaultValue: "rain",
          exampleValue: "rainbow",
          options: [
            { label: "Rain", value: "rain" },
            { label: "Rainbow", value: "rainbow" },
            { label: "Fog", value: "fog" },
            { label: "Heatwave", value: "heat" },
            { label: "Windy", value: "windy" },
            { label: "Cloudy", value: "cloudy" },
            { label: "Sunny", value: "sunny" },
          ],
        },
        durationField("90"),
      ],
      enabled: true,
      verify: { kind: "handler-ok" },
    },
    // ── Game resets (Reset Game / Reset Game Timer / Reset Game Save, like the other plugins) ──
    {
      code: "game/reset",
      name: "Reset Game",
      description: "Wipe the streamer's park and start a brand-new one from day 1 in the same save slot",
      category: "Game",
      fields: [],
      enabled: true,
      verify: {
        kind: "none",
        reason: "Destructive by design; runtime verification must use a disposable hms- save slot.",
      },
    },
    {
      code: "game/timer",
      name: "Reset Game Timer",
      description:
        "The park freezes behind a Save the Park? countdown and resets to day 1 at zero unless someone saves it",
      category: "Game",
      fields: [countdownField],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.reset.phase === 'countdown' && after.reset.remaining > 0 && after.reset.frozen === true",
      },
    },
    {
      code: "game/save",
      name: "Reset Game Save",
      description: "Stop a running reset countdown, save the park and show Game Saved!",
      category: "Game",
      fields: [],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.reset.phase === 'idle' && after.reset.savedNotice === true && after.reset.frozen === false",
      },
    },
  ],
};

export default manifest;
