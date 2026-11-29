import type { Field, GameManifest } from "../src/schema";

const presentationToggle = (name: string, label: string, shown: boolean): Field => ({
  name,
  label,
  type: "select",
  defaultValue: shown ? "true" : "false",
  exampleValue: shown ? "true" : "false",
  options: [
    { label: "Hide", value: "false" },
    { label: "Show", value: "true" },
  ],
  ui: { control: "segmented" },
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

const timerFields = (shown: boolean): Field[] => [
  presentationToggle("showTimer", "Show timer", shown),
  attributionField,
];
const messageFields = (shown: boolean): Field[] => [
  presentationToggle("displayText", "Show on-screen message", shown),
  attributionField,
];

/**
 * R.E.P.O. (Steam, Unity 2022.3.67f2 Mono) — co-op physics extraction horror.
 *
 * The approved 35-command set and repeat-duration contract live in
 * games/unity/REPO/docs/command-status.md.
 */
const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "repo",
  gameId: "game-repo",
  name: "R.E.P.O.",
  engine: "unity",
  steamAppId: "3241660",
  mod: {
    stagingAutopublish: true,
    port: 6090,
    pathPrefix: "/api",
    hmacRequired: true,
    handlerSources: [
      {
        path: "games/unity/REPO/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "grabber/",
        pattern: String.raw`case\s+"grabber/([^"]+)"`,
      },
      {
        path: "games/unity/REPO/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "semibot/",
        pattern: String.raw`case\s+"semibot/([^"]+)"`,
      },
      {
        path: "games/unity/REPO/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "loot/",
        pattern: String.raw`case\s+"loot/([^"]+)"`,
      },
      {
        path: "games/unity/REPO/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "monster/",
        pattern: String.raw`case\s+"monster/([^"]+)"`,
      },
      {
        path: "games/unity/REPO/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "gear/",
        pattern: String.raw`case\s+"gear/([^"]+)"`,
      },
      {
        path: "games/unity/REPO/src/EmbeddedServer.Mod/EffectModule.cs",
        prefix: "environment/",
        pattern: String.raw`case\s+"environment/([^"]+)"`,
      },
    ],
    sourceDir: "games/unity/REPO",
  },
  footprint: {
    archetype: "self-contained",
    ownedFolder: "BepInEx/plugins/HypeMyStream",
    sharedRuntime: "bepinex",
  },
  desktop: {
    detector: "steam:3241660",
    ipcChannels: ["repo:status"],
  },
  commands: [
    {
      code: "grabber/drop",
      name: "Drop Item",
      description: "Force the streamer to release the physical object held by their grabber.",
      category: "Grabber",
      fields: messageFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "before.grabber.grabbed === true && after.grabber.grabbed === false",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The beam snaps off and the object drops back into live physics.",
        streamerSensitive: false,
      },
    },
    {
      code: "semibot/heal",
      name: "Heal",
      description: "Restore 35 health to the streamer, clamped to their current maximum.",
      category: "Semibot",
      fields: messageFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.health.current > before.health.current && after.health.current <= after.health.max",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "Native green feedback plays and the health bar visibly refills.",
        streamerSensitive: false,
      },
    },
    {
      code: "semibot/damage",
      name: "Damage",
      description: "Deal 20 damage to the streamer without reducing them below 1 health.",
      category: "Semibot",
      fields: messageFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.health.current < before.health.current && after.health.current >= 1",
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "A capped hit fires the native red damage response and drops health.",
        streamerSensitive: true,
      },
    },
    {
      code: "semibot/tumble",
      name: "Knock Over",
      description: "Knock the streamer over with a native tumble and shove. Every gift hits again immediately.",
      category: "Semibot",
      fields: messageFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.semibot.tumbling === true && after.effects.tumble.remainingMs > 0",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The streamer folds into a rolling semibot and must recover.",
        streamerSensitive: false,
      },
    },
    {
      code: "semibot/reverse_controls",
      name: "Reverse Controls",
      description: "Reverse movement for 8 seconds. Repeat gifts add the full duration.",
      category: "Semibot",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert: "after.effects.reverseControls.active === true && after.effects.reverseControls.remainingMs > 0",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "Movement reverses while the camera and menus remain normal.",
        streamerSensitive: true,
      },
    },
    {
      code: "loot/spawn_valuable",
      name: "Spawn Valuable",
      description: "Drop one safe ordinary valuable near the streamer to carry and extract.",
      category: "Loot & Gear",
      fields: messageFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1000,
        assert: "after.loot.valuableCount > before.loot.valuableCount",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "A real grabbable valuable drops on safe ground nearby.",
        streamerSensitive: false,
      },
    },
    {
      code: "monster/spawn",
      name: "Spawn Monster",
      description: "Spawn one low-tier monster nearby. Every gift creates another monster immediately.",
      category: "Monsters",
      fields: messageFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 6000,
        assert: "after.monsters.giftedCount > before.monsters.giftedCount && after.monsters.activeGiftedCount > 0",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "One low-tier monster enters nearby without warning.",
        streamerSensitive: true,
      },
    },
    {
      code: "gear/care_package",
      name: "Care Package",
      description: "Drop one whitelisted ordinary item on safe ground near the streamer.",
      category: "Loot & Gear",
      fields: messageFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert: "after.gear.spawnedItemCount > before.gear.spawnedItemCount",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "One useful ordinary item lands nearby to pick up and use.",
        streamerSensitive: false,
      },
    },
    {
      code: "semibot/restore_energy",
      name: "Refill Stamina",
      description: "Restore the streamer's stamina to its upgrade-adjusted maximum.",
      category: "Semibot",
      fields: messageFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 250,
        assert: "after.energy.current > before.energy.current && after.energy.current <= after.energy.max",
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing: "The stamina meter immediately fills.",
        streamerSensitive: false,
      },
    },
    {
      code: "semibot/speed_up",
      name: "Speed Up",
      description:
        "Increase the streamer's movement speed to 1.75x for 10 seconds. Repeat gifts add the full duration.",
      category: "Semibot",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          'after.effects.movementSpeed.active === true && after.effects.movementSpeed.mode === "turbo" && after.effects.movementSpeed.multiplier === 1.75',
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The streamer accelerates sharply while retaining normal steering.",
        streamerSensitive: false,
      },
    },
    {
      code: "semibot/slow_down",
      name: "Slow Down",
      description: "Reduce the streamer's movement speed to 0.5x for 8 seconds. Repeat gifts add the full duration.",
      category: "Semibot",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          'after.effects.movementSpeed.active === true && after.effects.movementSpeed.mode === "slow" && after.effects.movementSpeed.multiplier === 0.5',
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The streamer visibly trudges at half speed but keeps full control.",
        streamerSensitive: true,
      },
    },
    {
      code: "semibot/launch",
      name: "Launch",
      description: "Launch the streamer upward with a clearance-capped native tumble and protected landing.",
      category: "Semibot",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 350,
        assert:
          "after.effects.launch.protectionActive === true && after.effects.launch.verticalVelocity > 0 && after.semibot.tumbling === true",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The semibot is thrown upward into a recoverable native tumble.",
        streamerSensitive: true,
      },
    },
    {
      code: "semibot/anti_gravity",
      name: "Zero Gravity",
      description:
        "Disable most gravity for 8 seconds using the game's native float mode. Repeat gifts add the full duration.",
      category: "Semibot",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          'after.effects.gravity.active === true && after.effects.gravity.mode === "zero" && after.effects.gravity.useGravity === false && after.effects.gravity.drag === 2',
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "Jumps and drops turn into a long, steerable float.",
        streamerSensitive: true,
      },
    },
    {
      code: "grabber/jam",
      name: "Jam Grabber",
      description: "Disable the grabber for 4 seconds and release its held object. Repeat gifts add the full duration.",
      category: "Grabber",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 350,
        assert:
          'after.effects.grabber.active === true && after.effects.grabber.mode === "jam" && after.effects.grabber.nativeDisableTimer > 0',
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The beam drops its object and refuses to reconnect briefly.",
        streamerSensitive: true,
      },
    },
    {
      code: "grabber/super_strength",
      name: "Super Strength",
      description: "Boost grabber strength for 12 seconds. Repeat gifts add the full duration.",
      category: "Grabber",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 350,
        assert:
          'before.grabber.grabbed === true && after.effects.grabber.active === true && after.effects.grabber.mode === "strength" && after.effects.grabber.nativeStrength > after.effects.grabber.baseStrength',
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "The held load becomes dramatically easier to control through the native grabber.",
        streamerSensitive: false,
      },
    },
    {
      code: "grabber/heavy_cargo",
      name: "Heavy Cargo",
      description: "Make the held object much heavier for 8 seconds. Repeat gifts add the full duration.",
      category: "Grabber",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 350,
        assert:
          'before.grabber.grabbed === true && after.effects.heldCargo.active === true && after.effects.heldCargo.mode === "heavy" && after.effects.heldCargo.appliedMass > after.effects.heldCargo.originalMass',
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The object suddenly sags and fights the streamer's beam.",
        streamerSensitive: true,
      },
    },
    {
      code: "monster/freeze",
      name: "Freeze All",
      description: "Freeze every active monster for 6 seconds. Repeat gifts add the full duration.",
      category: "Monsters",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 350,
        assert:
          "after.monsterFreeze.active === true && after.monsterFreeze.nativeTimer > 0 && after.monsterFreeze.targetCount > 0",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Every active threat locks in place for a visible rescue window.",
        streamerSensitive: false,
      },
    },
    {
      code: "monster/lure",
      name: "Lure Monsters",
      description: "Send every nearby investigable monster toward the streamer's position.",
      category: "Monsters",
      fields: messageFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 350,
        assert:
          "after.monsterInvestigate.pulseCount > before.monsterInvestigate.pulseCount && after.monsterInvestigate.lastAffectedCount > 0",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "A native alert pulls every qualifying nearby monster toward the streamer.",
        streamerSensitive: true,
      },
    },
    {
      code: "environment/trigger_trap",
      name: "Trigger Trap",
      description: "Immediately activate the dormant timer trap currently held in the streamer's grabber.",
      category: "Environment",
      fields: messageFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "before.grabber.grabbed === true && after.environment.triggerTrap.count > before.environment.triggerTrap.count && after.environment.triggerTrap.lastStartBefore === false && after.environment.triggerTrap.currentTriggered === true",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The trap in the beam begins its full native warning and attack sequence immediately.",
        streamerSensitive: true,
      },
    },
    {
      code: "semibot/invincible",
      name: "Invincible",
      description:
        "Block incoming damage for 8 seconds with the game's native invincibility timer. Repeat gifts add the full duration.",
      category: "Semibot",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 350,
        assert:
          "after.effects.invincible.active === true && after.effects.invincible.nativeTimer > 0 && after.effects.invincible.repeatCount > 0",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A visible shield window blocks incoming damage through the game's native health system.",
        streamerSensitive: false,
      },
    },
    {
      code: "semibot/feather_fall",
      name: "Feather Fall",
      description:
        "Make jumps and falls floaty for 12 seconds with the game's native feather mode. Repeat gifts add the full duration.",
      category: "Semibot",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 350,
        assert:
          'after.effects.gravity.active === true && after.effects.gravity.mode === "feather" && after.effects.gravity.nativeFeatherTimer > 0 && after.effects.gravity.nativeAntiGravityTimer <= 0 && after.effects.gravity.useGravity === false',
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "Jumps and falls become floaty without fully removing downward force.",
        streamerSensitive: false,
      },
    },
    {
      code: "grabber/weightless_cargo",
      name: "Floating Cargo",
      description: "Make the held object light and floaty for 10 seconds. Repeat gifts add the full duration.",
      category: "Grabber",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          'before.grabber.grabbed === true && after.effects.heldCargo.active === true && after.effects.heldCargo.mode === "floating" && after.effects.heldCargo.appliedMass < after.effects.heldCargo.originalMass && after.effects.heldCargo.useGravity === false',
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The held object loses weight and wanders through the beam in zero gravity.",
        streamerSensitive: true,
      },
    },
    {
      code: "grabber/overcharge",
      name: "Overcharge",
      description: "Overload the grabber, drop its held object, and kick the object away without damaging the player.",
      category: "Grabber",
      fields: messageFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "before.grabber.grabbed === true && after.grabber.grabbed === false && after.effects.overcharge.count > before.effects.overcharge.count && after.effects.overcharge.lastKickSpeed > 0",
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "The beam flashes, snaps, and throws the cargo away in a protected tumble.",
        streamerSensitive: true,
      },
    },
    {
      code: "gear/activated_item",
      name: "Spawn Hazard",
      description:
        "Spawn one whitelisted chaos item 6 metres away and switch it on immediately. Every gift creates another hazard.",
      category: "Loot & Gear",
      fields: messageFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 350,
        assert:
          'after.gear.spawnedItemCount > before.gear.spawnedItemCount && after.gear.activeDeliveryCount > before.gear.activeDeliveryCount && after.gear.lastActivatedToggleState === true && after.gear.lastActivatedItemName !== "none"',
      },
      design: {
        intent: "chaos",
        intensity: "high",
        viewerFacing: "A safe chaos item appears nearby already switched on.",
        streamerSensitive: true,
      },
    },
    {
      code: "gear/recharge",
      name: "Recharge Gear",
      description:
        "Refill the most depleted rechargeable item currently equipped in your inventory. Rejects when every equipped battery is full.",
      category: "Loot & Gear",
      fields: messageFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          'after.gear.rechargeCount > before.gear.rechargeCount && after.gear.lastRechargeBatteryBefore >= 0 && after.gear.lastRechargeBatteryBefore < 99 && after.gear.lastRechargeBatteryAfter >= 99 && after.gear.lastRechargedItemName !== "none" && after.gear.lastRechargedSlot >= 0',
      },
      design: {
        intent: "help",
        intensity: "low",
        viewerFacing:
          "The most depleted battery-powered item in the streamer’s inventory refills through its native meter.",
        streamerSensitive: false,
      },
    },
    {
      code: "environment/slam_doors",
      name: "Slam Doors",
      description: "Slam every currently open normal room door in the loaded level shut.",
      category: "Environment",
      fields: messageFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.environment.doorSlamCount > before.environment.doorSlamCount && after.environment.lastDoorSlamAffectedCount > 0 && after.environment.lastSlammedClosedCount > 0",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Every open normal room door bangs shut through its native heavy-close response.",
        streamerSensitive: false,
      },
    },
    {
      code: "monster/jumpscare",
      name: "Jumpscare",
      description:
        "Show a random low-tier monster in front of the streamer for 1.6 seconds with its native scare sound, then remove it.",
      category: "Monsters",
      fields: messageFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 6000,
        assert:
          'after.monsterJumpscare.count > before.monsterJumpscare.count && after.monsterJumpscare.lastEnemyName !== "none" && after.monsterJumpscare.scarePlayed === true',
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A monster snaps into view with a shock sting, then vanishes before it can attack.",
        streamerSensitive: false,
      },
    },
    {
      code: "environment/poltergeist",
      name: "Poltergeist",
      description:
        "Make up to six nearby loose objects float and twitch for 6 seconds. Repeat gifts add the full duration.",
      category: "Environment",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 700,
        assert:
          "after.environment.poltergeistActive === true && after.environment.poltergeistObjectCount > 0 && after.environment.poltergeistPulseCount > 0",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "Loose props rise, orbit, twitch, and drop back into normal physics.",
        streamerSensitive: false,
      },
    },
    {
      code: "environment/vacuum",
      name: "Vacuum",
      description:
        "Pull up to sixteen nearby loose objects toward the streamer for 3 seconds. Repeat gifts add the full duration.",
      category: "Environment",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.environment.vacuumActive === true && after.environment.vacuumLastTickAffectedCount > 0 && after.environment.vacuumUniqueAffectedCount > 0",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The room's loose valuables lift and rush toward the streamer.",
        streamerSensitive: false,
      },
    },
    {
      code: "environment/haunted_house",
      name: "Haunted House",
      description:
        "Flicker nearby room lights and jolt safe open doors for 8 seconds. Repeat gifts add the full duration.",
      category: "Environment",
      fields: timerFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1500,
        assert:
          "after.environment.hauntedHouseActive === true && after.environment.hauntedHouseLightCount > 0 && after.environment.hauntedHouseFlickerCount > 0 && after.environment.hauntedHouseGlitchCount > 0",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "The room pulses dark and purple while the camera glitches and doors jolt.",
        streamerSensitive: false,
      },
    },
    {
      code: "grabber/possessed_cargo",
      name: "Possessed Cargo",
      description:
        "Make the held object fight the grabber with bounded jolts for 6 seconds. Repeat gifts add the full duration.",
      category: "Grabber",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 700,
        assert:
          "before.grabber.grabbed === true && after.effects.possessedCargo.active === true && after.effects.possessedCargo.pulseCount > 0 && after.effects.possessedCargo.lastSpeed > 0",
      },
      design: {
        intent: "challenge",
        intensity: "medium",
        viewerFacing: "The cargo kicks and twists against the streamer's beam without breaking.",
        streamerSensitive: true,
      },
    },
    {
      code: "grabber/sticky",
      name: "Sticky Grabber",
      description:
        "Prevent the streamer from releasing the held object for 5 seconds. Repeat gifts add the full duration.",
      category: "Grabber",
      fields: timerFields(true),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          'before.grabber.grabbed === true && after.effects.stickyGrabber.active === true && after.effects.stickyGrabber.forcedFrameCount > 0 && after.effects.stickyGrabber.nativeOverrideTimer > 0 && after.effects.stickyGrabber.nativeTargetName !== "none"',
      },
      design: {
        intent: "hinder",
        intensity: "medium",
        viewerFacing: "The beam refuses to let go while the streamer tries to release their cargo.",
        streamerSensitive: true,
      },
    },
    {
      code: "environment/repulsion_blast",
      name: "Repulsion Blast",
      description: "Blast nearby loose objects away from the streamer in a bright, protected shockwave.",
      category: "Environment",
      fields: messageFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 500,
        assert:
          "after.environment.repulsionBlastCount > before.environment.repulsionBlastCount && after.environment.lastRepulsionAffectedCount > 0 && after.environment.lastRepulsionVisualPlayed === true",
      },
      design: {
        intent: "chaos",
        intensity: "medium",
        viewerFacing: "A cyan shockwave bursts outward and scatters the room's loose props.",
        streamerSensitive: false,
      },
    },
    {
      code: "loot/rain",
      name: "Loot Rain",
      description: "Rain down three to five low-value valuables within strict value and live-object caps.",
      category: "Loot & Gear",
      fields: messageFields(false),
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 1200,
        assert:
          "after.loot.rainCount > before.loot.rainCount && after.loot.lastRainSpawnedCount >= 3 && after.loot.valuableCount > before.loot.valuableCount && after.loot.lastRainProjectedMaxValue <= 3000",
      },
      design: {
        intent: "help",
        intensity: "medium",
        viewerFacing: "A shower of small real valuables tumbles from the air around the streamer.",
        streamerSensitive: false,
      },
    },
    {
      code: "grabber/hot_potato",
      name: "Hot Potato",
      description:
        "Start a 3-second countdown on held cargo; dropping defuses it, holding deals 20 non-lethal damage and blasts it away.",
      category: "Grabber",
      fields: [attributionField],
      enabled: true,
      verify: {
        kind: "state-diff",
        settleMs: 3500,
        assert:
          'before.grabber.grabbed === true && after.grabber.grabbed === false && after.effects.hotPotato.detonationCount > before.effects.hotPotato.detonationCount && after.effects.hotPotato.lastOutcome === "detonated" && after.effects.hotPotato.lastThrowSpeed > 0 && after.effects.hotPotato.lastDamage === 20',
      },
      design: {
        intent: "challenge",
        intensity: "high",
        viewerFacing: "A large countdown dares the streamer to drop the cargo before it blasts from the beam.",
        streamerSensitive: true,
      },
    },
  ],
};

export default manifest;
