import { describe, expect, it } from "vitest";
import {
  SAN_ANDREAS_UNSUPPORTED_VEHICLE_IDS,
  SAN_ANDREAS_VEHICLE_OPTIONS,
} from "../manifests/shared/gta-san-andreas-vehicles";
import { getManifest } from "./registry";

describe("GTA San Andreas vehicle selector", () => {
  it("offers every supported model exactly once and excludes unsafe models", () => {
    const supportedIds = SAN_ANDREAS_VEHICLE_OPTIONS.map(({ value }) => Number(value));
    const unsupportedIds = new Set<number>(SAN_ANDREAS_UNSUPPORTED_VEHICLE_IDS);

    expect(new Set(supportedIds).size).toBe(supportedIds.length);

    for (let modelId = 400; modelId <= 611; modelId += 1) {
      expect(supportedIds.includes(modelId) || unsupportedIds.has(modelId)).toBe(true);
      expect(supportedIds.includes(modelId) && unsupportedIds.has(modelId)).toBe(false);
    }
  });

  it("uses the named vehicle list for the selected vehicle command", () => {
    const command = getManifest("gta-san-andreas-definitive")?.commands.find(({ code }) => code === "vehicle/spawn");

    expect(command?.fields.find((field) => field.name === "modelId")?.options).toBe(SAN_ANDREAS_VEHICLE_OPTIONS);
  });
});
