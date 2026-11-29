import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Game } from "../shared/game-types";
import { detectCached, invalidateDetectCache, resolveInstall } from "./resolve-install";
import type { EngineHandler, EngineInstallation } from "./types";

const game = { id: "g1", name: "Egging On" } as Game;

function handlerWith(installs: EngineInstallation[], resolvePath?: string): EngineHandler {
  return {
    descriptor: { engine: "unity", transport: null },
    ...(resolvePath !== undefined ? { resolvePath: () => resolvePath } : {}),
    detect: vi.fn(async () => installs),
  } as unknown as EngineHandler;
}

function install(path: string, source?: "steam" | "xbox"): EngineInstallation {
  return { gameId: game.id, path, label: source === "xbox" ? "Xbox" : "Steam", details: [], source };
}

/** The candidate shape resolveInstall derives from an EngineInstallation. */
function candidate(path: string, source: "steam" | "xbox" = "steam"): object {
  return { path, label: source === "xbox" ? "Xbox" : "Steam", source, details: [] };
}

let dir: string;
beforeEach(() => {
  // The detect memo is module-level and keyed by game id; every test starts cold.
  invalidateDetectCache();
  dir = mkdtempSync(join(tmpdir(), "resolve-install-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("resolveInstall", () => {
  it("labels a recorded path with the matching detection's source (installMod records Steam installs)", async () => {
    const handler = handlerWith([install(dir, "steam")]);
    await expect(resolveInstall(handler, game, dir)).resolves.toEqual({
      path: dir,
      source: "steam",
      recorded: true,
      candidates: [candidate(dir, "steam")],
    });
  });

  it("matches a recorded path against detection case-insensitively", async () => {
    const handler = handlerWith([install(dir.toUpperCase(), "xbox")]);
    await expect(resolveInstall(handler, game, dir)).resolves.toMatchObject({
      path: dir,
      source: "xbox",
      recorded: true,
    });
  });

  it("labels a recorded path detection can't account for as manual", async () => {
    const unrelated = `${dir}-elsewhere`;
    const handler = handlerWith([install(unrelated, "steam")]);
    await expect(resolveInstall(handler, game, dir)).resolves.toEqual({
      path: dir,
      source: "manual",
      recorded: true,
      candidates: [candidate(unrelated, "steam")],
    });
  });

  it("repairs a broad recorded container when exactly one detected install is below it", async () => {
    const gameDir = join(dir, "Egging On");
    mkdirSync(gameDir);
    const handler = handlerWith([install(gameDir, "steam")]);

    await expect(resolveInstall(handler, game, dir)).resolves.toEqual({
      path: gameDir,
      source: "steam",
      recorded: true,
      candidates: [candidate(gameDir, "steam")],
    });
  });

  it("keeps a broad recorded container manual when multiple detected installs are below it", async () => {
    const first = join(dir, "first");
    const second = join(dir, "second");
    mkdirSync(first);
    mkdirSync(second);
    const handler = handlerWith([install(first, "steam"), install(second, "xbox")]);

    await expect(resolveInstall(handler, game, dir)).resolves.toEqual({
      path: dir,
      source: "manual",
      recorded: true,
      candidates: [candidate(first, "steam"), candidate(second, "xbox")],
    });
  });

  it("defaults a matched detection with no source field to steam (pre-source handlers)", async () => {
    const handler = handlerWith([install(dir)]);
    await expect(resolveInstall(handler, game, dir)).resolves.toEqual({
      path: dir,
      source: "steam",
      recorded: true,
      candidates: [candidate(dir, "steam")],
    });
  });

  it("ignores a recorded path that no longer exists on disk and falls through to detection", async () => {
    const handler = handlerWith([install(dir, "xbox")]);
    const gone = join(dir, "deleted");
    await expect(resolveInstall(handler, game, gone)).resolves.toEqual({
      path: dir,
      source: "xbox",
      recorded: false,
      candidates: [candidate(dir, "xbox")],
    });
  });

  it("labels an engine-owned fixed path as fixed, preferring it over detection", async () => {
    const handler = handlerWith([install(dir, "steam")], join(dir, "fixed"));
    await expect(resolveInstall(handler, game, null)).resolves.toEqual({
      path: join(dir, "fixed"),
      source: "fixed",
      recorded: false,
      candidates: [],
    });
  });

  it("falls back to the first detection with its source", async () => {
    const handler = handlerWith([install(dir, "xbox"), install(join(dir, "other"), "steam")]);
    await expect(resolveInstall(handler, game, null)).resolves.toEqual({
      path: dir,
      source: "xbox",
      recorded: false,
      candidates: [candidate(dir, "xbox"), candidate(join(dir, "other"), "steam")],
    });
  });

  it("returns null with no recorded path, no fixed path, and nothing detected", async () => {
    await expect(resolveInstall(handlerWith([]), game, null)).resolves.toBeNull();
  });

  // Surfacing candidates must not cost anything: the list rides on the ONE detect() call each
  // branch already made. Issue #1011's acceptance criterion — no additional scans.
  it("calls detect() exactly once per resolution, with or without a recorded path", async () => {
    const recorded = handlerWith([install(dir, "steam"), install(join(dir, "xbox"), "xbox")]);
    await resolveInstall(recorded, game, dir);
    expect(recorded.detect).toHaveBeenCalledTimes(1);

    invalidateDetectCache(game.id);
    const detected = handlerWith([install(dir, "steam"), install(join(dir, "xbox"), "xbox")]);
    await resolveInstall(detected, game, null);
    expect(detected.detect).toHaveBeenCalledTimes(1);
  });
});

describe("detectCached", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("serves a second call within the TTL from the memo, sharing one in-flight scan", async () => {
    const handler = handlerWith([install(dir, "steam")]);
    const [a, b] = await Promise.all([detectCached(handler, game), detectCached(handler, game)]);
    expect(a).toBe(b);
    await resolveInstall(handler, game, dir);
    await resolveInstall(handler, game, null);
    expect(handler.detect).toHaveBeenCalledTimes(1);
  });

  it("re-detects after the TTL lapses", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const handler = handlerWith([install(dir, "steam")]);
    await detectCached(handler, game);
    vi.setSystemTime(Date.now() + 16_000);
    await detectCached(handler, game);
    expect(handler.detect).toHaveBeenCalledTimes(2);
  });

  it("re-detects after invalidation (one game or all)", async () => {
    const handler = handlerWith([install(dir, "steam")]);
    await detectCached(handler, game);
    invalidateDetectCache(game.id);
    await detectCached(handler, game);
    invalidateDetectCache();
    await detectCached(handler, game);
    expect(handler.detect).toHaveBeenCalledTimes(3);
  });

  it("does not cache a rejected scan", async () => {
    const detect = vi
      .fn()
      .mockRejectedValueOnce(new Error("library unreadable"))
      .mockResolvedValueOnce([install(dir, "steam")]);
    const handler = { descriptor: { engine: "unity", transport: null }, detect } as unknown as EngineHandler;
    await expect(detectCached(handler, game)).rejects.toThrow("library unreadable");
    await expect(detectCached(handler, game)).resolves.toEqual([install(dir, "steam")]);
    expect(detect).toHaveBeenCalledTimes(2);
  });

  it("resolves to [] for a handler with no detect()", async () => {
    const handler = { descriptor: { engine: "unity", transport: null } } as unknown as EngineHandler;
    await expect(detectCached(handler, game)).resolves.toEqual([]);
  });
});
