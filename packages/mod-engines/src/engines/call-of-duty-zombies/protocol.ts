import { readFileSync } from "node:fs";
import * as path from "node:path";
import { getEngineHost } from "../../host";

export type BlackOps3Target = "streamer" | "all";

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
  options: number[];
};

type RuntimeProtocolArgument = NumberArgument | SelectArgument;

type RuntimeProtocolEvent = {
  fixedTarget?: BlackOps3Target;
  arguments: RuntimeProtocolArgument[];
  argumentOrder?: "ascending";
};

type RuntimeProtocol = {
  protocolVersion: 3;
  defaultTarget: BlackOps3Target;
  events: Record<string, RuntimeProtocolEvent>;
};

export type SerializedBlackOps3Event = {
  command: string;
  target: BlackOps3Target;
  /** Exactly three integers, in argument order; unused slots are 0. */
  values: [number, number, number];
  /** Sanitised viewer name (may be empty). */
  viewer: string;
};

export const BLACK_OPS_3_EVENT_COUNT = 108;
export const BLACK_OPS_3_VIEWER_MAX_LENGTH = 24;
const MAX_ARGUMENTS = 3;
const INTEGER = /^-?\d+$/;
const IDENTIFIER = /^[a-z0-9_]+$/;
const VALID_TARGETS: readonly BlackOps3Target[] = ["streamer", "all"];
let cachedRuntimeProtocol: RuntimeProtocol | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function protocolError(message: string): never {
  throw new Error(`Black Ops III runtime protocol resource is invalid: ${message}`);
}

function assertOnlyKeys(value: Record<string, unknown>, allowed: readonly string[], label: string): void {
  const allowedSet = new Set(allowed);
  const unexpected = Object.keys(value).filter((key) => !allowedSet.has(key));
  if (unexpected.length > 0) protocolError(`${label} contains unexpected fields: ${unexpected.join(", ")}`);
}

function targetOf(value: unknown, label: string): BlackOps3Target {
  if (value !== "streamer" && value !== "all") protocolError(`${label} must be streamer or all`);
  return value;
}

function integerOf(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value)) protocolError(`${label} must be a safe integer`);
  return value as number;
}

function isSelect(argument: RuntimeProtocolArgument): argument is SelectArgument {
  return "options" in argument;
}

function parseArgument(code: string, index: number, rawArgument: unknown): RuntimeProtocolArgument {
  if (!isRecord(rawArgument)) protocolError(`event ${code}.arguments[${index}] must be an object`);
  const label = `event ${code}.arguments[${index}]`;
  if (typeof rawArgument.name !== "string" || !IDENTIFIER.test(rawArgument.name)) {
    protocolError(`${label}.name is not a safe identifier`);
  }
  if (rawArgument.name === "target" || rawArgument.name === "viewer") {
    protocolError(`${label}.name reuses a reserved parameter`);
  }
  if (typeof rawArgument.label !== "string" || rawArgument.label.trim().length === 0) {
    protocolError(`event ${code}.${rawArgument.name}.label must be a non-empty string`);
  }
  const defaultValue = integerOf(rawArgument.default, `event ${code}.${rawArgument.name}.default`);

  if ("options" in rawArgument) {
    assertOnlyKeys(rawArgument, ["name", "label", "default", "options"], label);
    if (!Array.isArray(rawArgument.options) || rawArgument.options.length === 0) {
      protocolError(`event ${code}.${rawArgument.name}.options must be a non-empty array`);
    }
    const options = rawArgument.options.map((option, optionIndex) =>
      integerOf(option, `event ${code}.${rawArgument.name}.options[${optionIndex}]`),
    );
    if (!options.includes(defaultValue)) protocolError(`event ${code}.${rawArgument.name} default is not an option`);
    return { name: rawArgument.name, label: rawArgument.label, default: defaultValue, options };
  }

  assertOnlyKeys(rawArgument, ["name", "label", "default", "minimum", "maximum", "step"], label);
  const minimum = integerOf(rawArgument.minimum, `event ${code}.${rawArgument.name}.minimum`);
  const maximum = integerOf(rawArgument.maximum, `event ${code}.${rawArgument.name}.maximum`);
  const step = integerOf(rawArgument.step, `event ${code}.${rawArgument.name}.step`);
  if (minimum > maximum) protocolError(`event ${code}.${rawArgument.name} has an inverted range`);
  if (defaultValue < minimum || defaultValue > maximum) {
    protocolError(`event ${code}.${rawArgument.name} has a default outside its range`);
  }
  if (step <= 0 || (defaultValue - minimum) % step !== 0) {
    protocolError(`event ${code}.${rawArgument.name} has an invalid step or default`);
  }
  return { name: rawArgument.name, label: rawArgument.label, default: defaultValue, minimum, maximum, step };
}

function parseRuntimeProtocol(value: unknown): RuntimeProtocol {
  if (!isRecord(value)) protocolError("root must be an object");
  assertOnlyKeys(value, ["protocolVersion", "defaultTarget", "events"], "root");
  if (value.protocolVersion !== 3) protocolError("protocolVersion must be 3");

  const defaultTarget = targetOf(value.defaultTarget, "defaultTarget");

  if (!isRecord(value.events)) protocolError("events must be an object");
  const eventEntries = Object.entries(value.events);
  if (eventEntries.length !== BLACK_OPS_3_EVENT_COUNT) {
    protocolError(`expected ${BLACK_OPS_3_EVENT_COUNT} events, received ${eventEntries.length}`);
  }
  const events: Record<string, RuntimeProtocolEvent> = {};

  for (const [code, rawEvent] of eventEntries) {
    if (!IDENTIFIER.test(code)) protocolError(`event code ${JSON.stringify(code)} is not a safe identifier`);
    if (!isRecord(rawEvent)) protocolError(`event ${code} must be an object`);
    assertOnlyKeys(rawEvent, ["fixedTarget", "arguments", "argumentOrder"], `event ${code}`);

    const fixedTarget =
      rawEvent.fixedTarget === undefined ? undefined : targetOf(rawEvent.fixedTarget, `event ${code}.fixedTarget`);
    if (!Array.isArray(rawEvent.arguments) || rawEvent.arguments.length > MAX_ARGUMENTS) {
      protocolError(`event ${code}.arguments must be an array with at most ${MAX_ARGUMENTS} entries`);
    }

    const seenArguments = new Set<string>();
    const arguments_ = rawEvent.arguments.map((rawArgument, index) => {
      const argument = parseArgument(code, index, rawArgument);
      if (seenArguments.has(argument.name)) protocolError(`event ${code} repeats argument ${argument.name}`);
      seenArguments.add(argument.name);
      return argument;
    });

    const argumentOrder = rawEvent.argumentOrder;
    if (argumentOrder !== undefined && argumentOrder !== "ascending") {
      protocolError(`event ${code}.argumentOrder is unsupported`);
    }
    if (argumentOrder === "ascending" && arguments_.length < 2) {
      protocolError(`event ${code}.argumentOrder requires two arguments`);
    }
    events[code] = {
      ...(fixedTarget ? { fixedTarget } : {}),
      arguments: arguments_,
      ...(argumentOrder ? { argumentOrder } : {}),
    };
  }

  return { protocolVersion: 3, defaultTarget, events };
}

function runtimeProtocolPath(): string {
  const root = getEngineHost().resourcesDir();
  return path.join(root, "call-of-duty-zombies", "black-ops-3-runtime-protocol.json");
}

function runtimeProtocol(): RuntimeProtocol {
  if (cachedRuntimeProtocol) return cachedRuntimeProtocol;
  const resourcePath = runtimeProtocolPath();
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(resourcePath, "utf8"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    protocolError(`could not read ${resourcePath}: ${message}`);
  }
  cachedRuntimeProtocol = parseRuntimeProtocol(parsed);
  return cachedRuntimeProtocol;
}

function parseInteger(value: string | undefined, fallback: number, label: string): number {
  if (value == null || value.trim() === "") return fallback;
  const trimmed = value.trim();
  if (!INTEGER.test(trimmed)) throw new Error(`${label} must be a whole number.`);
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) throw new Error(`${label} is outside the supported number range.`);
  return parsed;
}

/**
 * Reduce a viewer's display name to what BO3's HUD font and the cfg inbox can carry: ASCII letters,
 * digits and a few separators, no quotes, pipes or ^ colour codes. Accents are folded ("José" →
 * "Jose"); anything that folds to nothing (emoji-only names) is dropped and the game shows "Chat".
 */
export function sanitizeBlackOps3Viewer(raw: string | undefined): string {
  if (raw == null) return "";
  const value = raw.trim();
  if (value === "" || value.toLowerCase() === "hidden" || value.includes("{")) return "";
  const folded = value
    .normalize("NFKD")
    .replace(/\p{Mn}/gu, "")
    .replace(/[^A-Za-z0-9 _.@-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return folded.slice(0, BLACK_OPS_3_VIEWER_MAX_LENGTH).trim();
}

/**
 * Turn a catalog command into the primitive values accepted by the BO3 GSC inbox. The desktop
 * validates against the same generated protocol source as the manifest, so neither a malicious
 * mapping nor a stale catalog row can smuggle an arbitrary console command into BO3. Parameters the
 * command does not declare (for example ones left on a mapping by an older catalog) are ignored:
 * only declared arguments are ever serialised.
 */
export function validateBlackOps3Event(
  command: string,
  rawParams: Record<string, string> = {},
): SerializedBlackOps3Event {
  const protocol = runtimeProtocol();
  const event = protocol.events[command];
  if (!event) throw new Error(`Unknown Black Ops III Zombies event: ${command}`);

  const targetValue = event.fixedTarget ?? rawParams.target ?? protocol.defaultTarget;
  if (!VALID_TARGETS.includes(targetValue as BlackOps3Target)) {
    throw new Error("Target must be either streamer or all players.");
  }
  const target = targetValue as BlackOps3Target;

  const values = event.arguments.map((argument) => {
    const value = parseInteger(rawParams[argument.name], argument.default, argument.label);
    if (isSelect(argument)) {
      if (!argument.options.includes(value)) throw new Error(`${argument.label} is not one of the available choices.`);
      return value;
    }
    if (value < argument.minimum || value > argument.maximum) {
      throw new Error(`${argument.label} must be between ${argument.minimum} and ${argument.maximum}.`);
    }
    if ((value - argument.minimum) % argument.step !== 0) {
      throw new Error(`${argument.label} must use increments of ${argument.step}.`);
    }
    return value;
  });

  if (event.argumentOrder === "ascending" && values.length >= 2 && values[0]! > values[1]!) {
    throw new Error("The lowest value cannot be higher than the highest value.");
  }

  return {
    command,
    target,
    values: [values[0] ?? 0, values[1] ?? 0, values[2] ?? 0],
    viewer: sanitizeBlackOps3Viewer(rawParams.viewer),
  };
}

export function serializeBlackOps3Envelope(sequence: number, event: SerializedBlackOps3Event): string {
  if (!Number.isSafeInteger(sequence) || sequence <= 0 || sequence > 2_147_483_647) {
    throw new Error("Black Ops III event sequence is outside the supported range.");
  }
  const viewer = sanitizeBlackOps3Viewer(event.viewer);
  return `${sequence}|${event.command}|${event.target}|${event.values.join("|")}|${viewer}`;
}
