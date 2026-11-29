import { describe, expect, it } from "vitest";
import { BLACK_OPS_3_COMMANDS, BLACK_OPS_3_PROTOCOL } from "../manifests/generated/call-of-duty-black-ops-3-protocol";
import { parseGtaEngineConfig, parseUnrealEngineConfig } from "./engine-config";
import { getManifest, listManifests } from "./registry";
import { GameManifestSchema } from "./schema";

describe("registered manifests", () => {
  it("every registered manifest parses against the schema", () => {
    for (const manifest of listManifests()) {
      const parsed = GameManifestSchema.safeParse(manifest);
      expect(parsed.success, `${manifest.slug}: ${parsed.error?.message ?? ""}`).toBe(true);
    }
  });
});

describe("Hogwarts Legacy polished command lifecycle", () => {
  it("exposes viewer attribution on every command, including one-shot notices", () => {
    const commands = getManifest("hogwarts-legacy")?.commands ?? [];
    expect(commands.length).toBeGreaterThan(0);
    for (const command of commands) {
      expect(
        command.fields.filter((field) => field.name === "attribution"),
        `${command.code}.attribution`,
      ).toHaveLength(1);
    }
  });
});

describe("Call of Duty: Black Ops III Zombies manifest", () => {
  it("rejects a missing profile, mismatched engine, or incorrect Steam app", () => {
    const manifest = getManifest("call-of-duty-black-ops-3-zombies");
    expect(manifest).toBeDefined();
    if (!manifest) throw new Error("Black Ops III manifest fixture is missing");

    const { engineConfig, ...withoutEngineConfig } = manifest;
    expect(GameManifestSchema.safeParse(withoutEngineConfig).success).toBe(false);
    expect(GameManifestSchema.safeParse({ ...manifest, engine: "unity" }).success).toBe(false);
    expect(GameManifestSchema.safeParse({ ...manifest, steamAppId: "455130" }).success).toBe(false);
  });

  it("exposes every protocol event exactly once", () => {
    const protocolCodes = Object.keys(BLACK_OPS_3_PROTOCOL.events);
    expect(BLACK_OPS_3_COMMANDS.map((command) => command.code)).toEqual(protocolCodes);
    expect(new Set(protocolCodes).size).toBe(protocolCodes.length);
  });

  it("keeps fixed targets in protocol metadata and exposes variable targets first", () => {
    for (const command of BLACK_OPS_3_COMMANDS) {
      const event = BLACK_OPS_3_PROTOCOL.events[command.code];
      expect(event).toBeDefined();
      const expectedArgumentNames = (event.arguments ?? []).map((argument) => argument.name);
      const expectedFieldNames = [...(event.fixedTarget ? [] : ["target"]), ...expectedArgumentNames, "viewer"];
      expect(command.fields.map((field) => field.name)).toEqual(expectedFieldNames);

      const target = command.fields.find((field) => field.name === "target");
      if (event.fixedTarget) {
        expect(target).toBeUndefined();
      } else {
        expect(command.fields[0]).toMatchObject({
          name: "target",
          label: "Players",
          type: "select",
          defaultValue: BLACK_OPS_3_PROTOCOL.targets.default,
          options: BLACK_OPS_3_PROTOCOL.targets.options,
        });
      }

      for (const argument of event.arguments ?? []) {
        const field = command.fields.find((candidate) => candidate.name === argument.name);
        if ("options" in argument) {
          expect(field).toMatchObject({
            name: argument.name,
            label: argument.label,
            type: "select",
            defaultValue: String(argument.default),
            options: argument.options.map((option) => ({ label: option.label, value: String(option.value) })),
          });
          continue;
        }
        expect(field).toMatchObject({
          name: argument.name,
          label: argument.label,
          type: "number",
          defaultValue: String(argument.default),
          exampleValue: String(argument.default),
          minimum: argument.minimum,
          maximum: argument.maximum,
          step: argument.step,
        });
      }

      // Every command credits the gifter; spawned zombies wear the name.
      expect(command.fields.at(-1)).toMatchObject({ name: "viewer", type: "select", defaultValue: "{nickname}" });
    }
  });
});

describe("hms-remote identity uniqueness", () => {
  const remoteManifests = listManifests().filter((manifest) => manifest.engineConfig?.engine === "hms-remote");
  const remoteConfigs = remoteManifests.flatMap((manifest) =>
    manifest.engineConfig?.engine === "hms-remote" ? [{ slug: manifest.slug, config: manifest.engineConfig }] : [],
  );

  it("gives every remote game a unique game key", () => {
    const keys = remoteConfigs.map(({ config }) => config.gameKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("gives every remote game a unique webhook port", () => {
    const ports = remoteConfigs.map(({ config }) => config.webhookPort);
    expect(new Set(ports).size).toBe(ports.length);
  });

  it("gives every command of a remote game its own webhook path", () => {
    for (const manifest of remoteManifests) {
      const paths = manifest.commands.map((command) => command.webhook?.path);
      expect(new Set(paths).size, manifest.slug).toBe(paths.length);
    }
  });
});

describe("Tower Stack effect fields (regression: rainbow 12 must NOT become 144)", () => {
  // The game computes an add/remove total as `amount ?? per × count`, where `count` is the gift COMBO
  // multiplier (default 1) and `amount` — fed by the webhook server from `?blocks=`/`?seconds=` — is the
  // explicit effect size. A block command must expose its size as `blocks` (or `seconds`/`amount`),
  // NEVER as `count`: a `count` field makes the game multiply per × count and square the effect
  // (rainbow per 12 × count 12 = 144). See both manifests' header comment.
  for (const slug of ["hms-tower-stack", "hms-tower-stack-remote"] as const) {
    it(`${slug} exposes no raw "count" field (size is an amount override, not a combo multiplier)`, () => {
      const m = getManifest(slug);
      expect(m).toBeDefined();
      const offenders = (m?.commands ?? [])
        .filter((c) => (c.fields ?? []).some((f) => f.name === "count"))
        .map((c) => c.code);
      expect(offenders).toEqual([]);
    });
  }
});

describe("Unreal UE4SS acquisition pinning (regression: Hogwarts shipped unpinned /releases/latest)", () => {
  // ensureRuntime only downloads UE4SS on a machine that has none — a pre-existing runtime is
  // respected and used as-is. Dev machines always have one from mod development, so an unpinned
  // `variant: "stock"` (→ GitHub /releases/latest) passes every internal test and only bites the
  // first fresh customer install, which may get a build the mod was never verified against
  // (Hogwarts, 2026-07-09: verified on experimental v3.0.1-988, customers got stable v3.0.1, the
  // bridge never bound → ERR_CONNECTION_REFUSED). Every stock-variant manifest must pin the tag it
  // was verified on. "okaetsu-palworld" is exempt: its variant default is already a pinned tag.
  const stockUnreal = listManifests().flatMap((m) => {
    const cfg = m.engine === "unreal" ? parseUnrealEngineConfig(m.engineConfig) : null;
    return cfg?.ue4ss.variant === "stock" ? [{ slug: m.slug, ue4ss: cfg.ue4ss }] : [];
  });

  it("covers the stock-variant Unreal titles", () => {
    expect(stockUnreal.length).toBeGreaterThan(0);
  });

  it("every stock-variant Unreal manifest pins ue4ss.sourceTag", () => {
    const unpinned = stockUnreal.filter((m) => !m.ue4ss.sourceTag).map((m) => m.slug);
    expect(unpinned).toEqual([]);
  });
});

describe("GTA San Andreas: Mt Chiliad manifest", () => {
  const manifest = getManifest("gta-san-andreas-mt-chiliad");

  it('scans one Command("family/name") registry file per manifest prefix', () => {
    const prefixes = new Set(manifest?.commands.map((command) => `${command.code.split("/")[0]}/`));
    expect(new Set(manifest?.mod.handlerSources.map((source) => source.prefix))).toEqual(prefixes);
    const vehicle = manifest?.mod.handlerSources.find((source) => source.prefix === "vehicle/");
    const match = new RegExp(vehicle?.pattern ?? "").exec('    Command("vehicle/bmx_time", "", Needs::Player, Bmx);');
    expect(match?.[1]).toBe("bmx_time");
  });
});

describe("GTA SKU footprint uniqueness (regression: both stubs shipped on 9878 + HypeMyStreamGTA.asi)", () => {
  // GTA mods use a port-attributed localhost bridge and interleaved install footprints. Every GTA
  // SKU therefore needs a unique engineConfig.port AND a unique engineConfig.modPlugin; a collision
  // silently mis-attributes connections or lets one footprint overwrite another.
  const gtaManifests = listManifests().filter((m) => m.engine === "gta");

  it("covers the GTA SKUs", () => {
    expect(gtaManifests.length).toBeGreaterThan(0);
  });

  it("every GTA SKU has a unique engineConfig.port", () => {
    const ports = gtaManifests.map((m) => (m.engineConfig?.engine === "gta" ? m.engineConfig.port : undefined));
    expect(ports).not.toContain(undefined);
    expect(new Set(ports).size).toBe(ports.length);
  });

  it("every GTA SKU has a unique engineConfig.modPlugin within its edition's install", () => {
    // Footprints collide only inside ONE install. GTA V Legacy and Enhanced are always different
    // folders, so an Enhanced twin deliberately reuses its Legacy SKU's plugin filename.
    const plugins = gtaManifests.map((m) => {
      if (m.engineConfig?.engine !== "gta") return undefined;
      const config = parseGtaEngineConfig(m.engineConfig);
      if (!config) return undefined;
      // Both San Andreas profiles (CLEO and native) install into the same Definitive Edition folder.
      const edition =
        config.profile === "san-andreas-de" || config.profile === "san-andreas-de-native"
          ? "san-andreas-de"
          : (config.edition ?? "legacy");
      return `${edition}:${m.engineConfig.modPlugin}`;
    });
    expect(plugins).not.toContain(undefined);
    expect(new Set(plugins).size).toBe(plugins.length);
  });

  it("each GTA SKU's mod.port matches its engineConfig.port (one dispatch target per SKU)", () => {
    for (const m of gtaManifests) {
      expect(m.engineConfig?.engine).toBe("gta");
      if (m.engineConfig?.engine === "gta") {
        expect(m.mod.port).toBe(m.engineConfig.port);
      }
    }
  });
});

describe("desktop.detector integrity", () => {
  // `detector` is documentation, not configuration — NOTHING parses it at runtime (the desktop
  // reads the catalog row, and the reflector never copies the manifest's `desktop` block across).
  // The live detection keys are the steam_app_id column (Steam) and the game's display name
  // (Epic .item DisplayName / Xbox gaming-root folder). This test keeps the documented string
  // from silently contradicting the real key or rotting into a bad AppName.
  it("every declared detector is well-formed and consistent with the real detection key", () => {
    for (const manifest of listManifests()) {
      const detector = manifest.desktop?.detector;
      if (!detector) continue;
      expect(detector, `${manifest.slug}: detector must name a known store`).toMatch(/^(steam|epic):/);
      if (detector.startsWith("steam:")) {
        // A steam detector documents the steamAppId — they must never diverge.
        expect(detector, `${manifest.slug}: steam detector must match steamAppId`).toBe(`steam:${manifest.steamAppId}`);
      } else {
        // An Epic catalog AppName is a 32-hex id, and an Epic-distributed game has no Steam SKU
        // (a dual-store game would document Steam, the base store).
        expect(detector, `${manifest.slug}: epic detector must carry a catalog AppName`).toMatch(/^epic:[0-9a-f]{32}$/);
        expect(manifest.steamAppId, `${manifest.slug}: epic detector implies no steamAppId`).toBeUndefined();
      }
    }
  });
});
