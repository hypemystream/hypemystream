import { describe, expect, it } from "vitest";
import { resolveStoreLinks, storeLinksSchema } from "./store-links";

describe("game store links", () => {
  it("generates Steam links from app IDs and supports multi-edition manifests", () => {
    expect(resolveStoreLinks({ engine: "unity", steamAppId: "892970" })).toEqual({
      steam: "https://store.steampowered.com/app/892970/",
    });
    expect(resolveStoreLinks({ engine: "gtav", engineConfig: { steamAppIds: { legacy: "271590" } } })).toEqual({
      steam: "https://store.steampowered.com/app/271590/",
    });
  });
  it("links a GTA V entry to its own edition's Steam page", () => {
    const steamAppIds = { legacy: "271590", enhanced: "3240220" };
    expect(resolveStoreLinks({ engine: "gta", engineConfig: { steamAppIds, edition: "enhanced" } })).toEqual({
      steam: "https://store.steampowered.com/app/3240220/",
    });
    expect(resolveStoreLinks({ engine: "gta", engineConfig: { steamAppIds, edition: "legacy" } })).toEqual({
      steam: "https://store.steampowered.com/app/271590/",
    });
    expect(resolveStoreLinks({ engine: "gta", engineConfig: { steamAppIds } })).toEqual({
      steam: "https://store.steampowered.com/app/271590/",
    });
  });
  it("lets a manual Steam URL override the default, leaving unsupported stores blank", () => {
    expect(
      resolveStoreLinks({
        engine: "unity",
        steamAppId: "892970",
        storeLinks: { steam: "https://example.com/bundle", epic: "https://store.epicgames.com/p/game" },
      }),
    ).toEqual({
      steam: "https://example.com/bundle",
      epic: "https://store.epicgames.com/p/game",
    });
    expect(resolveStoreLinks({ engine: "hms-internal" })).toEqual({});
    expect(resolveStoreLinks({ engine: "unknown", steamAppId: "junk" })).toEqual({});
  });
  it("rejects executable links, credentials and unknown fields, including when reading legacy data", () => {
    for (const url of [
      "javascript:alert(1)",
      "file:///C:/game.exe",
      "http://store.example/game",
      "https://user:password@store.example/game",
    ]) {
      expect(storeLinksSchema.safeParse({ epic: url }).success).toBe(false);
      expect(resolveStoreLinks({ engine: "unity", storeLinks: { epic: url } })).toEqual({});
    }
    expect(storeLinksSchema.safeParse({ invented: "https://example.com" }).success).toBe(false);
    expect(storeLinksSchema.safeParse({}).success).toBe(true);
  });
});
