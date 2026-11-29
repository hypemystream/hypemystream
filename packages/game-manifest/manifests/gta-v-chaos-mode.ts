import type { GameManifest } from "../src/schema";
import { chaosModEffectCommands } from "./shared/chaosmod-effects";

const manifest: GameManifest = {
  manifestVersion: 1,
  slug: "gta-v-chaos-mode",
  gameId: "0d8825d3-3d9d-4af5-b38f-f88c7d01abe0",
  name: "GTA V Legacy: Chaos Mode",
  engine: "gta",
  mod: {
    stagingAutopublish: true,
    port: 9878,
    pathPrefix: "",
    // The mod verifies the desktop's signed {actionId, ts, params, sig} envelopes against the
    // /init session token (src/HmacSession.cpp). Ship builds are signed-only from boot; unsigned
    // bodies are accepted only in dev builds (before /init) for the manifest-first loop.
    hmacRequired: true,
    // Intentionally empty: the effect codes below are passthrough dispatch keys forwarded verbatim
    // to stock ChaosMod V — they never appear in our C++ source (games/gta/Chaos-Mode/), so there is
    // nothing for verify T2 to scan. T2 emits a clean skip for this SKU.
    handlerSources: [],
    sourceDir: "games/gta/Chaos-Mode",
    buildInputs: ["games/gta/shared"],
  },
  footprint: {
    archetype: "interleaved",
    installRootFrom: "installPath",
    sharedRuntime: "scripthookv",
  },
  // Declared engineConfig flips fusion from deferred to enforced for this SKU and lets steam-update
  // polling cover both GTA editions. (The legacy SHVDN `runtimes.scriptHookVDotNet` block was
  // dropped when the desktop stopped installing SHVDN; `runtimes.chaosModV` below is live — the
  // desktop consumes it to auto-install this SKU's ChaosMod V prerequisite.)
  engineConfig: {
    engine: "gta",
    steamAppIds: { legacy: "271590", enhanced: "3240220" },
    port: 9878,
    modPlugin: "HypeMyStreamGTA.asi",
    // Stock ChaosMod V is this SKU's prerequisite (the effect codes below are passthrough into it).
    // The desktop auto-installs this pinned release during setup — hash-gated + refcounted; a
    // streamer's own ChaosMod install is respected and never overwritten. The tag is pinned to the
    // exact build the shipped signatures target (games/gta/Chaos-Mode/signatures/active.json:
    // version_tag 2.2.1, chaosmod_sha256 b262b6b4…) — bump tag + signatures together via
    // tools/update-signatures.
    runtimes: {
      chaosModV: {
        sourceRepo: "gta-chaos-mod/ChaosModV",
        tag: "2.2.1",
        asset: "chaosmod.zip",
        sha256: "b262b6b4b40845afc02a1b0ea2760d7985ea4645bd925965138e4afef6b3bb04",
      },
    },
    antiCheat: {
      type: "launch-flag",
      flag: "-nobattleye",
      steamAppId: "271590",
      label: "BattlEye",
    },
    // Same Epic SKU declaration as gta-v-mt-chiliad — one physical GTA V Legacy install serves
    // every GTA V manifest, so the Epic statement must match across all of them.
    stores: {
      epic: { antiCheat: null, launch: "epic-launcher-uri" },
    },
    ipcDirs: [],
  },
  // The command surface IS the stock ChaosMod effect catalog (shared module,
  // spread verbatim with per-effect categories) plus this SKU's own game-mode
  // commands below.
  commands: [
    ...chaosModEffectCommands,
    {
      code: "add_win",
      name: "Add Win",
      description: "Add Win",
      category: "General",
      fields: [
        {
          name: "amount",
          type: "number",
          defaultValue: "1",
        },
      ],
      enabled: true,
      verify: {
        kind: "none",
        reason: "stub — verify pending (mod source / live rig)",
      },
    },
  ],
};

export default manifest;
