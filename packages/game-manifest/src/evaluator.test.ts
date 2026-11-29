import { describe, expect, it } from "vitest";
import { evaluateAssert, evaluateLogMatch } from "./evaluator";

describe("evaluateAssert", () => {
  it("evaluates simple before/after comparisons", () => {
    const r = evaluateAssert("after.player.health > before.player.health", {
      params: {},
      before: { player: { health: 50 } },
      after: { player: { health: 100 } },
    });
    expect(r).toEqual({ ok: true, value: true });
  });

  it("supports params with Number coercion (matches Valheim set_time assert)", () => {
    const r = evaluateAssert("Math.abs(after.world.timeOfDay - Number(params.time)) < 0.05", {
      params: { time: "0.5" },
      before: { world: { timeOfDay: 0.0 } },
      after: { world: { timeOfDay: 0.51 } },
    });
    expect(r).toEqual({ ok: true, value: true });
  });

  it("exposes state as alias for after", () => {
    const r = evaluateAssert("state.world.weather === 'Clear'", {
      params: {},
      before: { world: { weather: "ThunderStorm" } },
      after: { world: { weather: "Clear" } },
    });
    expect(r).toEqual({ ok: true, value: true });
  });

  it("handles deep undefined access with optional chaining", () => {
    const r = evaluateAssert("after?.foo?.bar === 1", {
      params: {},
      before: {},
      after: {},
    });
    expect(r).toEqual({ ok: true, value: false });
  });

  it("returns false (not error) when comparison legitimately fails", () => {
    const r = evaluateAssert("after.player.health < before.player.health", {
      params: {},
      before: { player: { health: 50 } },
      after: { player: { health: 100 } },
    });
    expect(r).toEqual({ ok: true, value: false });
  });

  it("returns ok:false with a SyntaxError message", () => {
    const r = evaluateAssert("after.player.health > > >", {
      params: {},
      before: {},
      after: {},
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Unexpected|SyntaxError/);
  });

  it("returns ok:false on runtime error (null deref)", () => {
    const r = evaluateAssert("after.player.skills[params.skill] > 0", {
      params: { skill: "Run" },
      before: { player: null },
      after: { player: null },
    });
    expect(r.ok).toBe(false);
  });

  it("coerces non-boolean truthy results to boolean true", () => {
    const r = evaluateAssert("after.player.health", {
      params: {},
      before: {},
      after: { player: { health: 50 } },
    });
    expect(r).toEqual({ ok: true, value: true });
  });

  it("evaluates Valheim heal manifest assertion against realistic state", () => {
    const r = evaluateAssert("after.player.health >= before.player.health", {
      params: {},
      before: { player: { health: 25 } },
      after: { player: { health: 100 } },
    });
    expect(r).toEqual({ ok: true, value: true });
  });

  it("evaluates Valheim ghost_mode toggle assertion", () => {
    const r = evaluateAssert("after.player.ghost === true && before.player.ghost === false", {
      params: { duration: "30" },
      before: { player: { ghost: false } },
      after: { player: { ghost: true } },
    });
    expect(r).toEqual({ ok: true, value: true });
  });
});

describe("evaluateLogMatch", () => {
  it("matches a regex pattern against log lines", () => {
    const r = evaluateLogMatch("Healed\\s+\\d+", ["[INFO] Sleep", "[INFO] Healed 50 hp", "[INFO] Wake"]);
    expect(r).toEqual({ ok: true, matched: true, matchedLine: "[INFO] Healed 50 hp" });
  });

  it("returns matched:false when no log line matches", () => {
    const r = evaluateLogMatch("Tamed\\s+\\d+", ["[INFO] Sleep", "[INFO] Wake"]);
    expect(r).toEqual({ ok: true, matched: false, matchedLine: undefined });
  });

  it("returns ok:false on invalid regex", () => {
    const r = evaluateLogMatch("[unclosed", []);
    expect(r.ok).toBe(false);
  });

  it("handles empty log array", () => {
    const r = evaluateLogMatch("anything", []);
    expect(r).toEqual({ ok: true, matched: false, matchedLine: undefined });
  });

  it("matches Valheim spawn_creature pattern from manifest", () => {
    const r = evaluateLogMatch("Spawned\\s+\\d+\\s+\\w+", ["[INFO] Spawned 1 Greydwarf"]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.matched).toBe(true);
  });
});
