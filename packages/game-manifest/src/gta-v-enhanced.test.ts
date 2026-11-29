import { describe, expect, it } from "vitest";
import enhancedChaosMode from "../manifests/gta-v-enhanced-chaos-mode";
import enhancedMtChiliad from "../manifests/gta-v-enhanced-mt-chiliad";
import enhancedMtChiliadV2 from "../manifests/gta-v-enhanced-mt-chiliad-v2";
import { gtaVEnhancedTwin } from "../manifests/shared/gta-v-enhanced-twin";
import { parseGtaEngineConfig } from "./engine-config";
import { getManifest, listManifests } from "./registry";
import { GameManifestSchema } from "./schema";
import { resolveStoreLinks } from "./store-links";

const TWINS = [
  { enhanced: enhancedChaosMode, legacySlug: "gta-v-chaos-mode" },
  { enhanced: enhancedMtChiliad, legacySlug: "gta-v-mt-chiliad" },
  { enhanced: enhancedMtChiliadV2, legacySlug: "gta-v-mt-chiliad-v2" },
] as const;

describe.each(TWINS)("$legacySlug Enhanced twin", ({ enhanced, legacySlug }) => {
  const legacy = getManifest(legacySlug);
  if (!legacy) throw new Error(`missing Legacy twin ${legacySlug}`);
  const legacyConfig = parseGtaEngineConfig(legacy.engineConfig);
  const config = parseGtaEngineConfig(enhanced.engineConfig);
  if (!legacyConfig || !config || !("steamAppIds" in legacyConfig) || !("steamAppIds" in config)) {
    throw new Error("expected GTA V configs");
  }

  it("is a registered, schema-valid catalog entry with its own identity and port", () => {
    expect(GameManifestSchema.safeParse(enhanced).success).toBe(true);
    expect(getManifest(enhanced.slug)).toBe(enhanced);
    expect(enhanced).toMatchObject({
      slug: `gta-v-enhanced-${legacySlug.slice("gta-v-".length)}`,
      gameId: `game-gta-v-enhanced-${legacySlug.slice("gta-v-".length)}`,
      engine: "gta",
      mod: { stagingAutopublish: true, artifactFrom: legacy.gameId },
    });
    expect(config).toMatchObject({ edition: "enhanced", port: enhanced.mod.port });
    expect(enhanced.mod.port).not.toBe(legacy.mod.port);
    expect(legacyConfig.edition ?? "legacy").toBe("legacy");
    expect(legacy.name).not.toContain("Enhanced");
  });

  it("shares the Legacy commands, plugin, ChaosMod pin, footprint and source BY REFERENCE", () => {
    expect(enhanced.commands).toBe(legacy.commands);
    expect(enhanced.footprint).toBe(legacy.footprint);
    expect(config.modPlugin).toBe(legacyConfig.modPlugin);
    expect(config.runtimes).toEqual(legacyConfig.runtimes);
    expect(config.stores).toEqual(legacyConfig.stores);
    expect(enhanced.mod.sourceDir).toBe(legacy.mod.sourceDir);
    expect(enhanced.mod.handlerSources).toBe(legacy.mod.handlerSources);
    expect(enhanced.mod.hmacRequired).toBe(legacy.mod.hmacRequired);
  });

  it("points Steam launch options and the store link at the Enhanced app", () => {
    const { legacy: legacyApp, enhanced: enhancedApp } = config.steamAppIds;
    expect(config.steamAppIds).toEqual(legacyConfig.steamAppIds);
    expect(enhancedApp).toBeDefined();
    expect(enhancedApp).not.toBe(legacyApp);
    if (legacyConfig.antiCheat)
      expect(config.antiCheat).toEqual({ ...legacyConfig.antiCheat, steamAppId: enhancedApp });
    expect(resolveStoreLinks(enhanced).steam).toBe(`https://store.steampowered.com/app/${enhancedApp}/`);
    expect(resolveStoreLinks(legacy).steam).toBe(`https://store.steampowered.com/app/${legacyApp}/`);
  });
});

describe("GTA V Enhanced twins", () => {
  it("use bridge ports no other manifest binds", () => {
    const ports = listManifests().map((manifest) => manifest.mod.port);
    for (const { enhanced } of TWINS) expect(ports.filter((p) => p === enhanced.mod.port)).toHaveLength(1);
  });

  it("refuses to derive a twin from a non-GTA-V or already-Enhanced manifest", () => {
    const sanAndreas = getManifest("gta-san-andreas-definitive");
    if (!sanAndreas) throw new Error("missing San Andreas manifest");
    const identity = { slug: "x", gameId: "x", name: "x", port: 9999 };
    expect(() => gtaVEnhancedTwin(sanAndreas, identity)).toThrow("not a GTA V manifest");
    expect(() => gtaVEnhancedTwin(enhancedMtChiliad, identity)).toThrow("not a Legacy GTA V manifest");
  });
});
