import { describe, expect, it } from "vitest";
import { ENGINE_LABELS, EngineSchema, FieldSchema, GameManifestSchema, ModSchema, getEngineLabel } from "./schema";

describe("EngineSchema", () => {
  it("accepts the hms-remote engine", () => {
    expect(EngineSchema.safeParse("hms-remote").success).toBe(true);
  });

  it("accepts Call of Duty Zombies and exposes its product label", () => {
    expect(EngineSchema.safeParse("call_of_duty_zombies").success).toBe(true);
    expect(ENGINE_LABELS.call_of_duty_zombies).toBe("Call of Duty Zombies");
    expect(getEngineLabel("call_of_duty_zombies")).toBe("Call of Duty Zombies");
  });

  it("keeps unknown legacy engine labels readable", () => {
    expect(getEngineLabel("future-engine")).toBe("future-engine");
  });
});

describe("FieldSchema numeric presentation", () => {
  it("preserves a friendly label and numeric bounds for mapping controls", () => {
    expect(
      FieldSchema.parse({
        name: "duration",
        label: "Duration (seconds)",
        type: "number",
        defaultValue: "15",
        minimum: 5,
        maximum: 60,
        step: 5,
        ui: { control: "slider", suffix: "seconds" },
      }),
    ).toMatchObject({
      label: "Duration (seconds)",
      minimum: 5,
      maximum: 60,
      step: 5,
      ui: { control: "slider", suffix: "seconds" },
    });
  });

  it("rejects numeric bounds on non-number fields", () => {
    expect(
      FieldSchema.safeParse({ name: "target", type: "select", minimum: 1, options: [{ label: "A", value: "a" }] })
        .success,
    ).toBe(false);
  });

  it("rejects sliders without numeric bounds and segmented non-select fields", () => {
    expect(FieldSchema.safeParse({ name: "duration", type: "number", ui: { control: "slider" } }).success).toBe(false);
    expect(FieldSchema.safeParse({ name: "name", type: "text", ui: { control: "segmented" } }).success).toBe(false);
    expect(FieldSchema.safeParse({ name: "name", type: "text", ui: { control: "select" } }).success).toBe(false);
  });
});

describe("ModSchema build source paths", () => {
  const base = { port: 9878, pathPrefix: "", hmacRequired: true, handlerSources: [] };

  it("accepts canonical and additional games/ source directories", () => {
    expect(
      ModSchema.safeParse({ ...base, sourceDir: "games/gta/Chaos-Mode", buildInputs: ["games/gta/shared"] }).success,
    ).toBe(true);
  });

  it("rejects traversal in source directories", () => {
    expect(ModSchema.safeParse({ ...base, sourceDir: "games/gta/../outside" }).success).toBe(false);
  });
});

const baseRemoteManifest = {
  manifestVersion: 1 as const,
  slug: "remote-demo",
  gameId: "game-remote-demo",
  name: "Remote Demo",
  engine: "hms-remote" as const,
  footprint: { archetype: "no-physical" as const },
  mod: { port: 1024, pathPrefix: "", hmacRequired: false, handlerSources: [] },
  engineConfig: {
    engine: "hms-remote" as const,
    gameKey: "remote-demo",
    entry: "index.html",
    webhookPort: 7312,
    window: { width: 1280, height: 720 },
  },
  commands: [
    {
      code: "add",
      name: "Add",
      description: "Add a block",
      category: "Build",
      fields: [],
      verify: { kind: "none" as const, reason: "stub" },
      webhook: { path: "/abc123", giftName: "Add" },
    },
  ],
};

describe("GameManifestSchema hms-remote validation", () => {
  it("accepts a well-formed hms-remote manifest", () => {
    expect(GameManifestSchema.safeParse(baseRemoteManifest).success).toBe(true);
  });

  it("rejects an hms-remote manifest with no engineConfig", () => {
    const { engineConfig, ...withoutCfg } = baseRemoteManifest;
    expect(GameManifestSchema.safeParse(withoutCfg).success).toBe(false);
  });

  it("rejects an hms-remote command with no webhook.path", () => {
    const bad = {
      ...baseRemoteManifest,
      commands: [{ ...baseRemoteManifest.commands[0], webhook: undefined }],
    };
    expect(GameManifestSchema.safeParse(bad).success).toBe(false);
  });
});
