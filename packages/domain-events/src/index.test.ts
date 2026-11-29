import { describe, expect, it } from "vitest";
import {
  COMMAND_DISPATCH_STATUSES,
  type DomainEvent,
  GIFT_UNRESOLVED_REASONS,
  classifyModFailure,
  classifyUnresolvedGift,
  toDomainEventReport,
} from "./index";

describe("classifyModFailure", () => {
  it("separates the two transport failure classes from mod-side rejections", () => {
    expect(classifyModFailure("MOD_UNREACHABLE")).toBe("unreachable");
    expect(classifyModFailure("MOD_NON_JSON")).toBe("non_json");
    expect(classifyModFailure("MOD_HMAC_INVALID_SIG")).toBe("failed");
    expect(classifyModFailure("COMMAND_ERROR")).toBe("failed");
    expect(classifyModFailure(undefined)).toBe("failed");
  });

  it("only ever returns a bounded status", () => {
    for (const code of ["MOD_UNREACHABLE", "MOD_NON_JSON", "x", null]) {
      expect(COMMAND_DISPATCH_STATUSES).toContain(classifyModFailure(code));
    }
  });
});

describe("classifyUnresolvedGift", () => {
  it("is no_mapping with no candidates, locked when any candidate is locked, else disabled", () => {
    expect(classifyUnresolvedGift([])).toBe("no_mapping");
    expect(classifyUnresolvedGift([{ enabled: false }, { enabled: false, locked: true }])).toBe("locked");
    expect(classifyUnresolvedGift([{ enabled: false }, { enabled: false, locked: null }])).toBe("disabled");
    for (const reason of GIFT_UNRESOLVED_REASONS) expect(typeof reason).toBe("string");
  });
});

describe("toDomainEventReport", () => {
  it("puts gift.received and mapping.unresolved on the wire and nothing else", () => {
    const at = 1;
    const events: DomainEvent[] = [
      { kind: "gift.received", at, platform: "tiktok", units: 3 },
      { kind: "mapping.unresolved", at, platform: "kick", reason: "locked" },
      { kind: "mapping.resolved", at, platform: "tiktok", mappings: 2 },
      { kind: "command.dispatched", at, engine: "unity", commandCode: "spawn" },
      { kind: "mod.ack", at, engine: "unity", commandCode: "spawn" },
      {
        kind: "mod.error",
        at,
        engine: "unity",
        commandCode: "spawn",
        status: "non_json",
        code: "MOD_NON_JSON",
        message: "",
      },
    ];
    expect(events.map(toDomainEventReport)).toEqual([
      { kind: "gift.received", platform: "tiktok" },
      { kind: "mapping.unresolved", platform: "kick", reason: "locked" },
      null,
      null,
      null,
      null,
    ]);
  });
});
