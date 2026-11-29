import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  flushLocalPersistence,
  handleLocalApiRequest,
  initializeLocalPersistence,
  isLocalUnlimitedEnabled,
  LOCAL_UNLIMITED_USER_ID,
  resetLocalUnlimitedState,
} from "./local-dev-api";

beforeEach(() => resetLocalUnlimitedState());

describe("isLocalUnlimitedEnabled", () => {
  const original = process.env.HMS_CLOUD;
  afterEach(() => {
    if (original === undefined) delete process.env.HMS_CLOUD;
    else process.env.HMS_CLOUD = original;
  });

  it("is on by default so the app runs fully offline without an account", () => {
    delete process.env.HMS_CLOUD;
    expect(isLocalUnlimitedEnabled()).toBe(true);
  });

  it("turns off only for HMS_CLOUD=1", () => {
    process.env.HMS_CLOUD = "1";
    expect(isLocalUnlimitedEnabled()).toBe(false);
    for (const value of ["0", "", "true", "yes"]) {
      process.env.HMS_CLOUD = value;
      expect(isLocalUnlimitedEnabled()).toBe(true);
    }
  });
});

describe("local unlimited HMS adapter", () => {
  it("boots a verified local user without payments or plan limits", async () => {
    const me = await handleLocalApiRequest("GET", "/api/me");
    expect(me.ok).toBe(true);
    expect(me.data.user.id).toBe(LOCAL_UNLIMITED_USER_ID);
    expect(me.data.user.emailVerifiedAt).toBeTruthy();
    expect(me.data.planDetails.allowedGameIds).toBeNull();
    expect(Object.values(me.data.activeLimits).every((limit) => limit === null)).toBe(true);

    const tiers = await handleLocalApiRequest("GET", "/api/tiers");
    expect(tiers.data.paymentsEnabled).toBe(false);
    expect(tiers.data.tiers[0].limits.mappings).toBeNull();

    const status = await handleLocalApiRequest("GET", "/api/app-status");
    expect(status.data.maintenance.active).toBe(false);
  });

  it("starts without a LIVE username so first run asks for the user's own", async () => {
    const before = await handleLocalApiRequest("GET", "/api/me");
    expect(before.data.liveIdentities).toEqual([]);

    await handleLocalApiRequest("POST", "/api/me/live-handle", { platform: "tiktok", handle: "my_channel" });
    const after = await handleLocalApiRequest("GET", "/api/me");
    expect(after.data.liveIdentities).toEqual([{ platform: "tiktok", handle: "my_channel", avatarUrl: null }]);
  });

  it("serves the original game library with commands", async () => {
    const response = await handleLocalApiRequest("GET", "/api/games");
    expect(response.ok).toBe(true);
    expect(response.data.games.length).toBeGreaterThan(100);

    const game = response.data.games[0];
    const commands = await handleLocalApiRequest("GET", `/api/games/${game.id}/commands`);
    expect(commands.ok).toBe(true);
    expect(commands.data.commands.length).toBeGreaterThan(0);
  });

  it("keeps created mappings unlocked beyond the old plan caps", async () => {
    const gameId = "game-minecraft-survival";
    for (let index = 0; index < 30; index++) {
      const result = await handleLocalApiRequest("POST", "/api/user-trigger-mappings", {
        gameId,
        trigger: "like",
        likesRequired: index + 1,
      });
      expect(result.ok).toBe(true);
      expect(result.data.mapping.locked).toBe(false);
    }
    const list = await handleLocalApiRequest("GET", `/api/user-trigger-mappings?gameId=${gameId}`);
    expect(list.data.mappings).toHaveLength(30);
    expect(list.data.mappings.every((mapping) => mapping.locked === false)).toBe(true);
  });

  it("unlocks webhook profiles, TTS voices, Lucky and Mute Wheel", async () => {
    const [profiles, tts, lucky, mute, flags] = await Promise.all([
      handleLocalApiRequest("GET", "/api/webhook-profiles"),
      handleLocalApiRequest("GET", "/api/tts-settings"),
      handleLocalApiRequest("GET", "/api/lucky-widgets"),
      handleLocalApiRequest("GET", "/api/mute-wheel"),
      handleLocalApiRequest("GET", "/api/feature-flags"),
    ]);
    expect(profiles.data.locked).toBe(false);
    expect(tts.data.voiceLocked).toBe(false);
    expect(lucky.data.widgets.wheel.locked).toBe(false);
    expect(lucky.data.widgets.cards.locked).toBe(false);
    expect(mute.data.locked).toBe(false);
    expect(flags.data.flags["lucky.widgets"]).toBe(true);
    expect(flags.data.flags["payments.pricing"]).toBe(false);
  });

  it("adds an Always read TTS viewer switched on", async () => {
    const created = await handleLocalApiRequest("POST", "/api/tts-user-overrides", {
      tiktokUsername: "PixelPanda",
      voice: "random",
    });
    expect(created.data.override.enabled).toBe(true);
    const off = await handleLocalApiRequest("PATCH", `/api/tts-user-overrides/${created.data.override.id}`, {
      enabled: false,
    });
    expect(off.data.override.enabled).toBe(false);
  });

  it("supports more than twenty fully unlocked stream overlays", async () => {
    for (let index = 0; index < 25; index++) {
      const result = await handleLocalApiRequest("POST", "/api/stream-overlays", {
        type: index % 2 === 0 ? "like_goal" : "coin_jar",
        name: `Local ${index + 1}`,
      });
      expect(result.ok).toBe(true);
      expect(result.data.overlay.locked).toBe(false);
    }
    const list = await handleLocalApiRequest("GET", "/api/stream-overlays");
    expect(list.data.overlays).toHaveLength(25);
    expect(list.data.access.designs).toBe(true);
    expect(list.data.access.styling).toBe(true);
    expect(list.data.access.coinJar).toBe(true);
    expect(list.data.access.maxOverlays).toBe(Number.MAX_SAFE_INTEGER);
    expect(list.data.overlays.every((overlay) => overlay.locked === false)).toBe(true);
  });

  it("returns a complete local banner preview state", async () => {
    const gameId = "game-minecraft-survival";
    await handleLocalApiRequest("POST", "/api/user-trigger-mappings", {
      gameId,
      trigger: "like",
      likesRequired: 10,
      enabled: true,
      platform: "tiktok",
    });
    const current = await handleLocalApiRequest("GET", "/api/banner-overlays/current");
    const bannerId = current.data.bannerOverlay.id;
    const response = await handleLocalApiRequest("GET", `/api/banner-overlays/${bannerId}/games/${gameId}`);
    expect(response.ok).toBe(true);
    expect(response.data.state.items).toHaveLength(1);
    expect(response.data.state.visibleItems).toHaveLength(1);
    expect(response.data.state.scenes).toHaveLength(1);
    expect(response.data.state.settings).toBeNull();
  });

  it("persists user games, settings and media for the running dev session", async () => {
    const catalog = await handleLocalApiRequest("GET", "/api/games");
    const gameId = catalog.data.games[0].id;
    const added = await handleLocalApiRequest("POST", "/api/user-games", { gameId });
    expect(added.ok).toBe(true);
    const userGames = await handleLocalApiRequest("GET", "/api/user-games");
    expect(userGames.data.userGames.map((item) => item.gameId)).toContain(gameId);

    await handleLocalApiRequest("PUT", "/api/tts-settings", { key: "voice", value: "local-voice" });
    const tts = await handleLocalApiRequest("GET", "/api/tts-settings");
    expect(tts.data.settings.voice).toBe("local-voice");
    expect(tts.data.effectiveVoice).toBe("local-voice");

    const upload = await handleLocalApiRequest("POST", "/api/audio/upload", {
      fileName: "test.wav",
      bytes: new Uint8Array([1, 2, 3]),
    });
    expect(upload.data.upload.url).toMatch(/^data:audio\/wav;base64,/);
    expect(upload.data.upload.sizeBytes).toBe(3);
    const audio = await handleLocalApiRequest("GET", "/api/audio");
    expect(audio.data.uploads).toHaveLength(1);
  });

  it("persists development data and id sequence across restarts", async () => {
    const directory = mkdtempSync(join(tmpdir(), "hms-local-persistence-"));
    try {
      initializeLocalPersistence(directory);
      const catalog = await handleLocalApiRequest("GET", "/api/games");
      const created = await handleLocalApiRequest("POST", "/api/user-games", { gameId: catalog.data.games[0].id });
      await handleLocalApiRequest("PUT", "/api/tts-settings", { key: "voice", value: "persistent-voice" });
      flushLocalPersistence();

      resetLocalUnlimitedState();
      initializeLocalPersistence(directory);
      const userGames = await handleLocalApiRequest("GET", "/api/user-games");
      const tts = await handleLocalApiRequest("GET", "/api/tts-settings");
      expect(userGames.data.userGames.map((item) => item.gameId)).toContain(catalog.data.games[0].id);
      expect(tts.data.settings.voice).toBe("persistent-voice");

      const next = await handleLocalApiRequest("POST", "/api/user-games", { gameId: catalog.data.games[1].id });
      expect(next.data.userGame.id).not.toBe(created.data.userGame.id);
    } finally {
      flushLocalPersistence();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
