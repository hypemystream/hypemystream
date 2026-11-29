import { describe, expect, it } from "vitest";
import { engineConfigSchema } from "./engine-config";
import { checkMinecraftPack } from "./minecraft-pack";

const plugin = ["hms-pack.json", "plugins/OneBlock.jar", "plugins/OneBlock/config.yml"];
const map = ["hms-map/", "hms-map/level.dat", "hms-map/region/r.0.0.mca"];

describe("checkMinecraftPack", () => {
  it("accepts a plugin-only pack for a game without a map", () => {
    const res = checkMinecraftPack(plugin, { format: 1, properties: { gamemode: "survival" } }, false);
    expect(res).toMatchObject({ ok: true, hasMap: false });
  });

  it("accepts a map pack with a mapVersion and level name", () => {
    const res = checkMinecraftPack([...plugin, ...map], { format: 1, mapVersion: 2, levelName: "oneblock" }, true);
    expect(res).toMatchObject({ ok: true, hasMap: true, pack: { mapVersion: 2, levelName: "oneblock" } });
  });

  it("holds the manifest and the pack to the same answer about a map", () => {
    const missing = checkMinecraftPack(plugin, { format: 1 }, true);
    const extra = checkMinecraftPack([...plugin, ...map], { format: 1, mapVersion: 1 }, false);
    expect(missing.ok).toBe(false);
    expect(extra.ok).toBe(false);
  });

  it("rejects a map without level.dat at its root, or without a mapVersion", () => {
    const nested = checkMinecraftPack([...plugin, "hms-map/MyWorld/level.dat"], { format: 1, mapVersion: 1 }, true);
    const noVersion = checkMinecraftPack([...plugin, ...map], { format: 1 }, true);
    expect(nested.ok).toBe(false);
    expect(noVersion.ok).toBe(false);
  });

  it("rejects a world/ folder, server files the desktop owns, and unsafe paths", () => {
    for (const bad of ["world/level.dat", "server.properties", "plugins/../eula.txt"]) {
      expect(checkMinecraftPack([...plugin, bad], { format: 1 }, false).ok).toBe(false);
    }
  });

  it("only lets a pack set game-rule properties", () => {
    expect(checkMinecraftPack(plugin, { format: 1, properties: { "online-mode": false } }, false).ok).toBe(false);
    expect(checkMinecraftPack(plugin, { format: 1, properties: { "rcon.port": 1 } }, false).ok).toBe(false);
  });

  it("needs a plugin jar and hms-pack.json", () => {
    expect(checkMinecraftPack(["hms-pack.json"], { format: 1 }, false).ok).toBe(false);
    expect(checkMinecraftPack(["plugins/A.jar"], undefined, false).ok).toBe(false);
  });
});

describe("minecraft engineConfig", () => {
  it("accepts the optional map flag", () => {
    expect(
      engineConfigSchema.safeParse({ engine: "minecraft", hosting: "local", serverVersion: "26.3", map: true }).success,
    ).toBe(true);
  });
});
