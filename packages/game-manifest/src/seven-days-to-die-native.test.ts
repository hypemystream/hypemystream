import { describe, expect, it } from "vitest";
import { NATIVE_TWITCH_EFFECTS } from "../manifests/generated/seven-days-to-die-native";
import { getManifest, listManifests } from "./registry";

describe("7 Days to Die native Twitch catalog", () => {
  it("accounts for every native effect once, by code and by event name", () => {
    expect(new Set(NATIVE_TWITCH_EFFECTS.map((effect) => effect.code)).size).toBe(NATIVE_TWITCH_EFFECTS.length);
    expect(new Set(NATIVE_TWITCH_EFFECTS.map((effect) => effect.eventName)).size).toBe(NATIVE_TWITCH_EFFECTS.length);
  });

  it("marks upstream sequence defects as effects with no sequence", () => {
    const blocked = NATIVE_TWITCH_EFFECTS.filter((effect) => effect.manifestStatus === "blocked-native-defect");
    expect(blocked.every((effect) => !effect.sequenceExists)).toBe(true);
  });

  it("enables only valid native mappings, keeping upstream defects blocked", () => {
    const manifest = getManifest("seven-days-to-die");
    expect(manifest).toBeDefined();
    if (!manifest) return;
    expect(
      listManifests()
        .filter((candidate) => candidate.mod.port === manifest.mod.port)
        .map((candidate) => candidate.slug),
    ).toEqual(["seven-days-to-die"]);

    const effects = new Map<string, (typeof NATIVE_TWITCH_EFFECTS)[number]>(
      NATIVE_TWITCH_EFFECTS.map((effect) => [effect.code, effect]),
    );
    expect(manifest.commands.map((command) => command.code).sort()).toEqual([...effects.keys()].sort());
    for (const command of manifest.commands) {
      if (command.enabled) {
        expect(effects.get(command.code)?.sequenceExists, command.code).toBe(true);
        expect(command.design, command.code).toBeDefined();
      } else {
        expect(command.verify.kind, command.code).toBe("none");
      }
    }
  });
});
