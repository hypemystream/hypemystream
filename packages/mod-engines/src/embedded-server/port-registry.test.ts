import { beforeEach, describe, expect, it } from "vitest";
import { getGamePort, getGameRuntime, setGamePorts } from "./port-registry";

describe("per-game runtime registry", () => {
  beforeEach(() => setGamePorts([]));

  it("retains runtime metadata and resolves both database and stripped game ids", () => {
    const engineConfig = {
      engine: "call_of_duty_zombies",
      profile: "black-ops-3",
      transport: { kind: "bo3-config-inbox" },
    };
    setGamePorts([
      {
        id: "game-call-of-duty-black-ops-3-zombies",
        engine: "call_of_duty_zombies",
        engineConfig,
        steamAppId: "311210",
      },
    ]);

    const expected = {
      id: "game-call-of-duty-black-ops-3-zombies",
      engine: "call_of_duty_zombies",
      engineConfig,
      steamAppId: "311210",
    };
    expect(getGameRuntime("game-call-of-duty-black-ops-3-zombies")).toEqual(expected);
    expect(getGameRuntime("call-of-duty-black-ops-3-zombies")).toEqual(expected);
  });

  it("preserves localhost port lookup while retaining games without a port", () => {
    setGamePorts([
      { id: "game-palworld", engine: "unreal", engineConfig: { port: 6091 }, steamAppId: "1623730" },
      { id: "game-native", engine: "call_of_duty_zombies", engineConfig: { profile: "black-ops-3" } },
    ]);

    expect(getGamePort("game-palworld")).toBe(6091);
    expect(getGamePort("palworld")).toBe(6091);
    expect(getGamePort("game-native")).toBeUndefined();
    expect(getGameRuntime("game-native")?.engineConfig).toEqual({ profile: "black-ops-3" });
  });

  it("clears stale ports and runtime rows on every catalog replacement", () => {
    setGamePorts([{ id: "game-old", engine: "unreal", engineConfig: { port: 6092 }, steamAppId: "1" }]);
    setGamePorts([{ id: "game-new", engine: "unity", engineConfig: { port: 6090 }, steamAppId: "2" }]);

    expect(getGamePort("game-old")).toBeUndefined();
    expect(getGameRuntime("game-old")).toBeUndefined();
    expect(getGameRuntime("old")).toBeUndefined();
    expect(getGamePort("game-new")).toBe(6090);
    expect(getGameRuntime("new")?.steamAppId).toBe("2");
  });

  it("returns undefined for nullish and unknown ids", () => {
    expect(getGameRuntime()).toBeUndefined();
    expect(getGameRuntime(null)).toBeUndefined();
    expect(getGameRuntime("missing")).toBeUndefined();
  });
});
