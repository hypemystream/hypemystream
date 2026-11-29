import { describe, expect, it } from "vitest";
import { isLuckySensitiveCategory, luckyMappingId } from "./constants";
import { eligibleEntries, resolveLuckyCommand } from "./eligible";
import { sanitizeLuckyEntries } from "./sanitize";
import { luckyAnchorMs, luckyInstantStaggerMs, luckyWatchdogMs } from "./schedule";
import type { LuckyCommandEntry } from "./types";

type Command = { id: string; code: string; enabled?: boolean; sensitive?: boolean };

const COMMANDS: Command[] = [
  { id: "cmd-1", code: "tornado" },
  { id: "cmd-2", code: "wipe", sensitive: true },
  { id: "cmd-3", code: "off", enabled: false },
];
const byId = new Map(COMMANDS.map((c) => [c.id, c]));
const byCode = new Map(COMMANDS.map((c) => [c.code, c]));

const ENTRIES = sanitizeLuckyEntries("wheel", [
  { id: "by-id", commandId: "cmd-1", commandCode: "renamed" },
  { id: "by-code", commandId: "local-peak-tornado", commandCode: "tornado" },
  { id: "missing", commandId: "gone", commandCode: "gone" },
  { id: "disabled-cmd", commandCode: "off" },
  { id: "disabled-entry", commandCode: "tornado", enabled: false },
  { id: "zero", commandCode: "tornado", weight: 0 },
  { id: "sensitive", commandCode: "wipe", weight: 20 },
  { id: "challenge", type: "challenge", label: "10 star jumps", weight: 5 },
]);

describe("resolveLuckyCommand", () => {
  it("resolves by id first, then by code, and never to a disabled command", () => {
    const [byIdEntry, byCodeEntry, missing, disabled] = ENTRIES as LuckyCommandEntry[];
    expect(resolveLuckyCommand(byIdEntry as LuckyCommandEntry, byId, byCode)?.id).toBe("cmd-1");
    expect(resolveLuckyCommand(byCodeEntry as LuckyCommandEntry, byId, byCode)?.id).toBe("cmd-1");
    expect(resolveLuckyCommand(missing as LuckyCommandEntry, byId, byCode)).toBeNull();
    expect(resolveLuckyCommand(disabled as LuckyCommandEntry, byId, byCode)).toBeNull();
  });
});

describe("eligibleEntries", () => {
  const resolveCommand = (entry: LuckyCommandEntry) => resolveLuckyCommand(entry, byId, byCode);

  it("keeps enabled, weighted entries whose command resolves, plus challenges", () => {
    const eligible = eligibleEntries(ENTRIES, { resolveCommand });
    expect(eligible.map((e) => e.id)).toEqual(["by-id", "by-code", "sensitive", "challenge"]);
    expect(eligible.find((e) => e.id === "challenge")?.command).toBeNull();
    expect(eligible.find((e) => e.id === "sensitive")?.weight).toBe(20);
  });

  it("applies cooldowns, command rules and the instant-overflow challenge exclusion", () => {
    const eligible = eligibleEntries(ENTRIES, {
      resolveCommand,
      isCoolingDown: (entry) => entry.id === "by-id",
      allowCommand: (command) => !command.sensitive,
      includeChallenges: false,
    });
    expect(eligible.map((e) => e.id)).toEqual(["by-code"]);
  });
});

describe("schedule", () => {
  it("anchors the fire on half the POST round trip, capped at 1500 ms", () => {
    expect(luckyAnchorMs(10_000, 600)).toBe(10_300);
    expect(luckyAnchorMs(10_000, 9000)).toBe(11_500);
    expect(luckyAnchorMs(10_000, null)).toBe(11_500);
    expect(luckyAnchorMs(10_000, Number.POSITIVE_INFINITY)).toBe(11_500);
  });

  it("arms the watchdog at max(duration + gap, 15 s) + 2 s", () => {
    expect(luckyWatchdogMs(8600, 1500)).toBe(17_000);
    expect(luckyWatchdogMs(14_000, 5000)).toBe(21_000);
  });

  it("staggers instant fires 2.5 s on Roblox and 1 s elsewhere", () => {
    expect(luckyInstantStaggerMs("roblox")).toBe(2500);
    expect(luckyInstantStaggerMs("unity")).toBe(1000);
    expect(luckyInstantStaggerMs(null)).toBe(1000);
  });
});

describe("constants helpers", () => {
  it("builds mapping ids and recognises run-wiping categories", () => {
    expect(luckyMappingId("wheel", "abc")).toBe("lucky:wheel:abc");
    expect(isLuckySensitiveCategory(" Game Resets ")).toBe(true);
    expect(isLuckySensitiveCategory("Full Reset Events")).toBe(true);
    expect(isLuckySensitiveCategory("Weather")).toBe(false);
    expect(isLuckySensitiveCategory(null)).toBe(false);
  });
});
