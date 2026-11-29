import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type Target = "streamer" | "all";

type NumberArgument = {
  name: string;
  label: string;
  default: number;
  minimum: number;
  maximum: number;
  step: number;
};

type SelectArgument = {
  name: string;
  label: string;
  default: number;
  options: Array<{ value: number; label: string }>;
};

type ProtocolArgument = NumberArgument | SelectArgument;

type ProtocolEvent = {
  category: string;
  label: string;
  description: string;
  fixedTarget?: Target;
  arguments?: ProtocolArgument[];
  argumentOrder?: "ascending";
  cooldownMs: number;
};

type Protocol = {
  protocolVersion: number;
  targets: {
    default: Target;
    options: Array<{ value: Target; label: string }>;
  };
  categories: Record<string, string>;
  events: Record<string, ProtocolEvent>;
};

type RuntimeArgument =
  | { name: string; label: string; default: number; minimum: number; maximum: number; step: number }
  | { name: string; label: string; default: number; options: number[] };

type RuntimeProtocol = {
  protocolVersion: number;
  defaultTarget: Target;
  events: Record<
    string,
    {
      fixedTarget?: Target;
      arguments: RuntimeArgument[];
      argumentOrder?: "ascending";
    }
  >;
};

type GeneratedField = {
  name: string;
  label: string;
  type: "number" | "select";
  defaultValue: string;
  exampleValue?: string;
  minimum?: number;
  maximum?: number;
  step?: number;
  options?: Array<{ label: string; value: string }>;
  ui?: { control: "input" | "slider" | "select" | "segmented"; suffix?: string };
};

export const EXPECTED_EVENT_COUNT = 108;
const MAX_ARGUMENTS = 3;

const CATEGORY_LABELS: Record<string, string> = {
  powerups: "Power-Ups",
  health: "Health & Survival",
  weapons: "Weapons & Equipment",
  perks: "Perks",
  spawning: "Zombie Spawns & Bosses",
  zombies: "Zombie Control",
  points: "Points & Rewards",
  movement: "Movement & Abilities",
  round: "Rounds & Map",
};

// Every command also carries the gifter's name: spawned zombies wear it and the in-game feed
// credits the viewer. Same field shape as the other games so the app shows the familiar control.
const VIEWER_FIELD: GeneratedField = {
  name: "viewer",
  label: "Viewer attribution",
  type: "select",
  defaultValue: "{nickname}",
  exampleValue: "TestViewer",
  options: [
    { label: "Display name", value: "{nickname}" },
    { label: "@username", value: "@{username}" },
    { label: "Hidden", value: "hidden" },
  ],
  ui: { control: "segmented" },
};

const sourceUrl = new URL("../../../games/call-of-duty-zombies/Black-Ops-3/protocol/events.json", import.meta.url);
const outputUrl = new URL("../manifests/generated/call-of-duty-black-ops-3-protocol.ts", import.meta.url);
const runtimeOutputUrl = new URL(
  "../../../apps/desktop/resources/call-of-duty-zombies/black-ops-3-runtime-protocol.json",
  import.meta.url,
);
const scriptsUrl = new URL("../../../games/call-of-duty-zombies/Black-Ops-3/mod-src/scripts", import.meta.url);
const sourcePath = fileURLToPath(sourceUrl);
const outputPath = fileURLToPath(outputUrl);
const runtimeOutputPath = fileURLToPath(runtimeOutputUrl);
const scriptsPath = fileURLToPath(scriptsUrl);

function isSelect(argument: ProtocolArgument): argument is SelectArgument {
  return "options" in argument;
}

function gscSources(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...gscSources(full));
    else if (entry.endsWith(".gsc")) out.push(readFileSync(full, "utf8"));
  }
  return out;
}

function parseProtocol(): Protocol {
  const parsed = JSON.parse(readFileSync(sourcePath, "utf8")) as Protocol;
  if (parsed.protocolVersion !== 3) {
    throw new Error(`Expected BO3 protocol version 3, received ${String(parsed.protocolVersion)}.`);
  }
  const categoryKeys = Object.keys(parsed.categories);
  const missingCategories = categoryKeys.filter((key) => !CATEGORY_LABELS[key]);
  const staleCategories = Object.keys(CATEGORY_LABELS).filter((key) => !(key in parsed.categories));
  if (missingCategories.length > 0 || staleCategories.length > 0) {
    throw new Error(
      `BO3 category mapping is out of sync (missing labels: ${missingCategories.join(", ") || "none"}; stale labels: ${staleCategories.join(", ") || "none"}).`,
    );
  }
  const eventEntries = Object.entries(parsed.events);
  if (eventEntries.length !== EXPECTED_EVENT_COUNT) {
    throw new Error(
      `Expected ${EXPECTED_EVENT_COUNT} BO3 events, received ${eventEntries.length}. Review the catalog change deliberately.`,
    );
  }
  for (const [code, event] of eventEntries) {
    if (!CATEGORY_LABELS[event.category]) throw new Error(`BO3 event ${code} uses unknown category ${event.category}.`);
    if (!event.label || !event.description) throw new Error(`BO3 event ${code} is missing display copy.`);
    const args = event.arguments ?? [];
    if (args.length > MAX_ARGUMENTS) throw new Error(`BO3 event ${code} has more than ${MAX_ARGUMENTS} arguments.`);
    for (const argument of args) {
      if (argument.name === "viewer" || argument.name === "target") {
        throw new Error(`BO3 event ${code} reuses the reserved parameter name ${argument.name}.`);
      }
      if (isSelect(argument)) {
        const values = argument.options.map((option) => option.value);
        if (values.length === 0 || !values.includes(argument.default) || values.some((v) => !Number.isSafeInteger(v))) {
          throw new Error(`BO3 event ${code}.${argument.name} has invalid select options.`);
        }
        continue;
      }
      if (argument.minimum > argument.maximum)
        throw new Error(`BO3 event ${code}.${argument.name} has an invalid range.`);
      if (argument.default < argument.minimum || argument.default > argument.maximum) {
        throw new Error(`BO3 event ${code}.${argument.name} has a default outside its range.`);
      }
    }
  }

  // Every catalog code must be registered by the GSC bridge, and every registered code must be
  // exposed. This catches a gift that looks configurable but can only ever get `unknown_event`.
  const source = gscSources(scriptsPath).join("\n");
  const handledCodes = new Set(
    [...source.matchAll(/(?:hms::)?register\(\s*"([a-z0-9_]+)"/g)]
      .map((match) => match[1]!)
      .filter((code) => !code.startsWith("debug_")),
  );
  const protocolCodes = new Set(eventEntries.map(([code]) => code));
  const missingHandlers = [...protocolCodes].filter((code) => !handledCodes.has(code));
  const hiddenHandlers = [...handledCodes].filter((code) => !protocolCodes.has(code));
  if (missingHandlers.length > 0 || hiddenHandlers.length > 0) {
    throw new Error(
      `BO3 protocol/GSC dispatch is out of sync (missing handlers: ${missingHandlers.join(", ") || "none"}; hidden handlers: ${hiddenHandlers.join(", ") || "none"}).`,
    );
  }
  return parsed;
}

/**
 * The desktop needs the command whitelist and argument bounds, but not catalog presentation copy.
 * Keeping this compact contract in an external resource prevents the full manifest registry from
 * being embedded in the Electron main bundle while retaining fail-closed event validation.
 */
function generatedRuntimeProtocol(protocol: Protocol): RuntimeProtocol {
  return {
    protocolVersion: protocol.protocolVersion,
    defaultTarget: protocol.targets.default,
    events: Object.fromEntries(
      Object.entries(protocol.events).map(([code, event]) => [
        code,
        {
          ...(event.fixedTarget ? { fixedTarget: event.fixedTarget } : {}),
          arguments: (event.arguments ?? []).map(
            (argument): RuntimeArgument =>
              isSelect(argument)
                ? {
                    name: argument.name,
                    label: argument.label,
                    default: argument.default,
                    options: argument.options.map((option) => option.value),
                  }
                : argument,
          ),
          ...(event.argumentOrder ? { argumentOrder: event.argumentOrder } : {}),
        },
      ]),
    ),
  };
}

function numberUi(argument: NumberArgument): GeneratedField["ui"] {
  if (argument.name === "duration") return { control: "slider", suffix: "seconds" };
  if (argument.label.endsWith("(%)")) return { control: "slider", suffix: "%" };
  return { control: "slider" };
}

function generatedCommands(protocol: Protocol): unknown[] {
  return Object.entries(protocol.events).map(([code, event]) => {
    const fields: GeneratedField[] = [];
    if (!event.fixedTarget) {
      fields.push({
        name: "target",
        label: "Players",
        type: "select",
        defaultValue: protocol.targets.default,
        options: protocol.targets.options,
      });
    }
    for (const argument of event.arguments ?? []) {
      if (isSelect(argument)) {
        fields.push({
          name: argument.name,
          label: argument.label,
          type: "select",
          defaultValue: String(argument.default),
          options: argument.options.map((option) => ({ label: option.label, value: String(option.value) })),
          ui: { control: "select" },
        });
        continue;
      }
      fields.push({
        name: argument.name,
        label: argument.label,
        type: "number",
        defaultValue: String(argument.default),
        exampleValue: String(argument.default),
        minimum: argument.minimum,
        maximum: argument.maximum,
        step: argument.step,
        ui: numberUi(argument),
      });
    }
    fields.push(VIEWER_FIELD);
    return {
      code,
      name: event.label,
      description: event.description,
      category: CATEGORY_LABELS[event.category],
      fields,
      enabled: true,
      // handler-ok is legitimate HERE only: parseProtocol() fails generation if a code lacks a real
      // GSC registration, and BO3 has no /api/state read-back to assert on — so "handler accepted"
      // is the strongest runtime check available. Do NOT copy this default into hand-written
      // manifests: a new command starts as verify:none+reason (visible debt) until it has a real
      // state-diff/log-match assertion. A 200 proves acceptance, not effect.
      verify: { kind: "handler-ok" },
    };
  });
}

function asRawJson(value: unknown): string {
  const json = JSON.stringify(value, null, 2);
  if (json.includes("`") || json.includes("${")) {
    throw new Error("BO3 protocol contains a template-literal delimiter and cannot be emitted safely.");
  }
  return json;
}

function render(protocol: Protocol): string {
  const commands = generatedCommands(protocol);
  return `// This file is generated from games/call-of-duty-zombies/Black-Ops-3/protocol/events.json.
// Run \`bun run generate:call-of-duty-zombies\` from packages/game-manifest after editing that protocol.
// Do not hand-edit this file.
import type { Command } from "../../src/schema";

export type BlackOps3Protocol = {
  protocolVersion: number;
  targets: {
    default: "streamer" | "all";
    options: Array<{ value: "streamer" | "all"; label: string }>;
  };
  categories: Record<string, string>;
  events: Record<
    string,
    {
      category: string;
      label: string;
      description: string;
      fixedTarget?: "streamer" | "all";
      arguments?: Array<
        | {
            name: string;
            label: string;
            default: number;
            minimum: number;
            maximum: number;
            step: number;
          }
        | {
            name: string;
            label: string;
            default: number;
            options: Array<{ value: number; label: string }>;
          }
      >;
      argumentOrder?: "ascending";
      cooldownMs: number;
    }
  >;
};

export const BLACK_OPS_3_PROTOCOL = JSON.parse(
  String.raw\`${asRawJson(protocol)}\`,
) as BlackOps3Protocol;

export const BLACK_OPS_3_COMMANDS = JSON.parse(
  String.raw\`${asRawJson(commands)}\`,
) as Command[];
`;
}

// Biome prints short number arrays on one line; emit them that way so `bun run format` leaves the
// resource byte-identical and `--check` stays green.
function renderRuntimeProtocol(protocol: Protocol): string {
  const json = JSON.stringify(generatedRuntimeProtocol(protocol), null, 2).replace(
    /\[\n\s+(-?\d+(?:,\n\s+-?\d+)*)\n\s+\]/g,
    (_match, values: string) => `[${values.split(/,\n\s+/).join(", ")}]`,
  );
  return `${json}\n`;
}

const protocol = parseProtocol();
const expected = render(protocol);
const expectedRuntime = renderRuntimeProtocol(protocol);
const checkOnly = process.argv.includes("--check");
const current = existsSync(outputPath) ? readFileSync(outputPath, "utf8") : null;
const currentRuntime = existsSync(runtimeOutputPath) ? readFileSync(runtimeOutputPath, "utf8") : null;
if (current === expected && currentRuntime === expectedRuntime) process.exit(0);
if (checkOnly) {
  const stale = [
    ...(current === expected ? [] : [outputPath]),
    ...(currentRuntime === expectedRuntime ? [] : [runtimeOutputPath]),
  ];
  console.error(
    `Generated BO3 protocol data is stale (${stale.join(", ")}). Run \`bun run generate:call-of-duty-zombies\` in packages/game-manifest.`,
  );
  process.exit(1);
}
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, expected, "utf8");
mkdirSync(dirname(runtimeOutputPath), { recursive: true });
writeFileSync(runtimeOutputPath, expectedRuntime, "utf8");
console.log(`Generated ${outputPath}`);
console.log(`Generated ${runtimeOutputPath}`);
