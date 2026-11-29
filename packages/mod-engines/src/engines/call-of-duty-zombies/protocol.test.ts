import { readFileSync } from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { DESKTOP_RESOURCES_DIR, installTestHost } from "../../test-support/test-host";
import {
  BLACK_OPS_3_EVENT_COUNT,
  sanitizeBlackOps3Viewer,
  serializeBlackOps3Envelope,
  validateBlackOps3Event,
} from "./protocol";

installTestHost();

describe("Black Ops III event protocol", () => {
  it("loads a compact generated runtime contract without catalog presentation fields", () => {
    const resource = JSON.parse(
      readFileSync(
        path.join(DESKTOP_RESOURCES_DIR, "call-of-duty-zombies", "black-ops-3-runtime-protocol.json"),
        "utf8",
      ),
    ) as { protocolVersion: number; events: Record<string, Record<string, unknown>> };

    expect(resource.protocolVersion).toBe(3);
    expect(Object.keys(resource.events)).toHaveLength(BLACK_OPS_3_EVENT_COUNT);
    for (const event of Object.values(resource.events)) {
      expect(event).not.toHaveProperty("category");
      expect(event).not.toHaveProperty("label");
      expect(event).not.toHaveProperty("description");
      expect(event).not.toHaveProperty("cooldownMs");
    }
  });

  it("applies the streamer target, numeric defaults and an empty viewer", () => {
    expect(validateBlackOps3Event("damage_player")).toEqual({
      command: "damage_player",
      target: "streamer",
      values: [50, 0, 0],
      viewer: "",
    });
  });

  it("maps spawn count, placement and viewer into the envelope slots", () => {
    const event = validateBlackOps3Event("spawn_horde", { count: "12", placement: "2", viewer: "CoolViewer" });
    expect(event).toEqual({ command: "spawn_horde", target: "streamer", values: [12, 2, 0], viewer: "CoolViewer" });
    expect(serializeBlackOps3Envelope(1_789_000_001, event)).toBe("1789000001|spawn_horde|streamer|12|2|0|CoolViewer");
  });

  it("defaults placement per event: near the streamer for hordes, windows for map spawners", () => {
    expect(validateBlackOps3Event("spawn_horde").values).toEqual([8, 1, 0]);
    expect(validateBlackOps3Event("spawn_horde_at_spawners").values).toEqual([8, 4, 0]);
    expect(validateBlackOps3Event("spawn_map_tier_3").values).toEqual([1, 100, 2]);
  });

  it("rejects placements that are not one of the offered choices", () => {
    expect(() => validateBlackOps3Event("spawn_horde", { placement: "9" })).toThrow("available choices");
  });

  it("honours fixed targets and ignores a caller override", () => {
    expect(validateBlackOps3Event("nuke", { target: "streamer" })).toMatchObject({ command: "nuke", target: "all" });
  });

  it("ignores parameters an older catalog left on a mapping but never serialises them", () => {
    const event = validateBlackOps3Event("spawn_horde", { interval_ms: "50", extra: "exec quit" });
    expect(serializeBlackOps3Envelope(1_789_000_002, event)).toBe("1789000002|spawn_horde|streamer|8|1|0|");
  });

  it("rejects unknown events, non-integers and values outside the manifest bounds", () => {
    expect(() => validateBlackOps3Event("exec_arbitrary", {})).toThrow("Unknown");
    expect(() => validateBlackOps3Event("damage_player", { amount: "1.5" })).toThrow("whole number");
    expect(() => validateBlackOps3Event("damage_player", { amount: "501" })).toThrow("between 1 and 500");
    expect(() => validateBlackOps3Event("damage_player", { target: "everyone" })).toThrow("Target");
  });

  it("enforces ordered random-point bounds", () => {
    expect(() => validateBlackOps3Event("random_points", { minimum: "2000", maximum: "1000" })).toThrow("lowest value");
  });

  it("serializes only the fixed protocol-v3 envelope", () => {
    expect(serializeBlackOps3Envelope(1_789_000_001, validateBlackOps3Event("heal_full"))).toBe(
      "1789000001|heal_full|streamer|0|0|0|",
    );
    expect(() => serializeBlackOps3Envelope(0, validateBlackOps3Event("heal_full"))).toThrow("sequence");
  });
});

describe("Black Ops III viewer names", () => {
  it("keeps plain names and @usernames", () => {
    expect(sanitizeBlackOps3Viewer("CoolViewer_99")).toBe("CoolViewer_99");
    expect(sanitizeBlackOps3Viewer("@cool.viewer")).toBe("@cool.viewer");
  });

  it("folds accents and drops characters the game font or cfg inbox cannot carry", () => {
    expect(sanitizeBlackOps3Viewer("José ✨")).toBe("Jose");
    expect(sanitizeBlackOps3Viewer('a"b|c^1d;e')).toBe("a b c 1d e");
    expect(sanitizeBlackOps3Viewer("🔥🔥🔥")).toBe("");
  });

  it("treats hidden attribution and unsubstituted placeholders as no name", () => {
    expect(sanitizeBlackOps3Viewer("hidden")).toBe("");
    expect(sanitizeBlackOps3Viewer("{nickname}")).toBe("");
    expect(sanitizeBlackOps3Viewer(undefined)).toBe("");
  });

  it("caps names at 24 characters", () => {
    expect(sanitizeBlackOps3Viewer("x".repeat(40))).toHaveLength(24);
  });
});
