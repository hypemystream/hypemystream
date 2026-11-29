import { getManifest } from "@hms/game-manifest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Game } from "../shared/game-types";

// Path classification must never scan the real machine's drives or Epic launcher manifests.
vi.mock("../epic/library", () => ({ findEpicAppByInstallPath: vi.fn(async () => null) }));
vi.mock("../xbox/library", () => ({ isXboxInstallPath: vi.fn(async () => false) }));

import { findEpicAppByInstallPath } from "../epic/library";
import { isXboxInstallPath } from "../xbox/library";
import { assertNoStoreAntiCheatConflict } from "./anti-cheat-guard";

const INSTALL = "C:\\Games\\Whatever";

const BATTLEYE = { type: "launch-flag", flag: "-nobattleye", steamAppId: "271590", label: "BattlEye" };
const EAC = { type: "direct-exe", steamAppId: "1623730", label: "Easy Anti-Cheat" };

/** GTA V Legacy's real config shape, with or without the Epic SKU the manifests declare. */
function gtaV(extra: Record<string, unknown> = {}): Game {
  return {
    id: "game-gta-v-mt-chiliad",
    name: "GTA V: Mt Chiliad",
    engine: "gta",
    engineConfig: {
      engine: "gta",
      steamAppIds: { legacy: "271590", enhanced: "3240220" },
      port: 9879,
      modPlugin: "HypeMyStreamChiliad.asi",
      antiCheat: BATTLEYE,
      ipcDirs: [],
      ...extra,
    },
  } as unknown as Game;
}

/** An Unreal EAC title with no store declaration — the gate's default blocked case. */
function unrealEac(): Game {
  return {
    id: "game-palworld-survival",
    name: "Palworld",
    engine: "unreal",
    engineConfig: { engine: "unreal", antiCheat: EAC },
  } as unknown as Game;
}

function mockEpicOwned(): void {
  vi.mocked(findEpicAppByInstallPath).mockResolvedValue({
    displayName: "Grand Theft Auto V",
    installLocation: INSTALL,
    appName: "9d2d0eb64d5c44529cece33fe2a46482",
    catalogNamespace: "0584d2013f0149a791e7b9bad0eec102",
    catalogItemId: "b30b6d1b4dfd4dcc93b5490be5e094e5",
    launchExecutable: "PlayGTAV.exe",
  });
}

describe("assertNoStoreAntiCheatConflict", () => {
  beforeEach(() => {
    vi.mocked(findEpicAppByInstallPath).mockResolvedValue(null);
    vi.mocked(isXboxInstallPath).mockResolvedValue(false);
  });

  it("refuses an Epic copy of an anti-cheat game with no declared Epic SKU", async () => {
    mockEpicOwned();
    await expect(assertNoStoreAntiCheatConflict(INSTALL, unrealEac())).rejects.toMatchObject({
      code: "EPIC_ANTICHEAT_UNSUPPORTED",
    });
    await expect(assertNoStoreAntiCheatConflict(INSTALL, gtaV())).rejects.toMatchObject({
      code: "EPIC_ANTICHEAT_UNSUPPORTED",
    });
  });

  it("passes GTA V Legacy on Epic through the declared stores.epic block (BattlEye opt-out is user-set)", async () => {
    mockEpicOwned();
    const declared = gtaV({ stores: { epic: { antiCheat: null, launch: "epic-launcher-uri" } } });
    await expect(assertNoStoreAntiCheatConflict(INSTALL, declared)).resolves.toBeUndefined();
  });

  it("every shipped GTA V Legacy manifest declares the same Epic SKU — one physical install serves them all", async () => {
    mockEpicOwned();
    const slugs = [
      "gta-v-chaos-mode",
      "gta-v-mt-chiliad",
      "gta-v-mt-chiliad-v2",
      "gta-v-runaway-train",
      "gta-v-sky-koth",
    ];
    for (const slug of slugs) {
      const manifest = getManifest(slug);
      if (!manifest) throw new Error(`manifest ${slug} missing`);
      const game = {
        id: slug,
        name: manifest.name,
        engine: "gta",
        engineConfig: manifest.engineConfig,
      } as unknown as Game;
      await expect(assertNoStoreAntiCheatConflict(INSTALL, game), slug).resolves.toBeUndefined();
    }
  });

  it("the Epic declaration is Epic-only: GTA V on a Game Pass path is still refused", async () => {
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    const declared = gtaV({ stores: { epic: { antiCheat: null, launch: "epic-launcher-uri" } } });
    await expect(assertNoStoreAntiCheatConflict(INSTALL, declared)).rejects.toMatchObject({
      code: "XBOX_ANTICHEAT_UNSUPPORTED",
    });
  });

  it("only trusts a whole declaration: a non-null store antiCheat stays gated (fails safe)", async () => {
    mockEpicOwned();
    // The wire format is frozen at `antiCheat: null` (see storeOverlaySchema); any richer statement
    // must read as undeclared rather than open the gate on a shape this build doesn't understand.
    const unknownShape = gtaV({ stores: { epic: { antiCheat: BATTLEYE, launch: "epic-launcher-uri" } } });
    await expect(assertNoStoreAntiCheatConflict(INSTALL, unknownShape)).rejects.toMatchObject({
      code: "EPIC_ANTICHEAT_UNSUPPORTED",
    });
  });

  it("is a no-op for games that configure no anti-cheat at all", async () => {
    mockEpicOwned();
    vi.mocked(isXboxInstallPath).mockResolvedValue(true);
    await expect(assertNoStoreAntiCheatConflict(INSTALL, gtaV({ antiCheat: null }))).resolves.toBeUndefined();
  });
});
