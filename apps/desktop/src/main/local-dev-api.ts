import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ageMuteWheelFrame, DEFAULT_MUTE_WHEEL_CONFIG, mergeMuteWheelConfig } from "@hms/api-contract";
import { DEFAULT_LUCKY_PLAY_CONFIG, DEFAULT_LUCKY_STYLE } from "@hms/lucky";
import { FULL_STREAM_OVERLAY_ACCESS, STREAM_OVERLAY_REGISTRY } from "@hms/stream-overlays";
import {
  buildBannerOverlayState as buildClassicBannerState,
  DEFAULT_BANNER_STYLE as DEFAULT_CLASSIC_BANNER_STYLE,
} from "../shared/banner-overlay-state";
import {
  bannerItemsV2Of,
  bannerStyleV2Of,
  DEFAULT_BANNER_STYLE,
  normalizeBannerStyle,
} from "../shared/banner-v2/state";
import { DEFAULT_TTS_VOICE_ID } from "../shared/tts-voices";

export const LOCAL_UNLIMITED_USER_ID = "local-unlimited-user";
export const LOCAL_UNLIMITED_FLAG_REVISION = "local-unlimited-v1";
const UNLIMITED = Number.MAX_SAFE_INTEGER;

/**
 * Local mode is the default: the app runs fully offline with a local user and no account.
 * HMS_CLOUD=1 is an escape hatch back to the original cloud backend (login, plans, hosted overlays).
 */
export function isLocalUnlimitedEnabled() {
  return process.env.HMS_CLOUD !== "1";
}

const ok = (data = { success: true }) => ({ ok: true, data: structuredClone(data) });
const fail = (code, message) => ({ ok: false, code, message });
const timestamp = () => new Date().toISOString();
let sequence = 0;
const localId = (prefix) => `local-${prefix}-${++sequence}`;

function deepMerge(current, patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return structuredClone(patch);
  const output = current && typeof current === "object" && !Array.isArray(current) ? { ...current } : {};
  for (const [key, value] of Object.entries(patch)) {
    output[key] =
      value && typeof value === "object" && !Array.isArray(value)
        ? deepMerge(output[key], value)
        : structuredClone(value);
  }
  return output;
}

function dataUrl(mimeType, bytes) {
  return `data:${mimeType};base64,${Buffer.from(bytes).toString("base64")}`;
}

function mimeForFile(fileName, fallback = "application/octet-stream") {
  const extension = fileName.split(".").pop()?.toLowerCase();
  return (
    {
      mp3: "audio/mpeg",
      wav: "audio/wav",
      ogg: "audio/ogg",
      webm: "audio/webm",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
      webp: "image/webp",
    }[extension] ?? fallback
  );
}

// The original HypeMyStream game library (catalog, per-game commands, artwork, gift catalogs), bundled as app
// resources by tools/import-original-catalog.py. Artwork paths (/catalog/...) are served by local-obs-server.
const DEFAULT_CATALOG_DIRECTORY = join(__dirname, "../../resources/catalog");
const GIFT_PLATFORMS = ["tiktok", "youtube", "twitch", "kick"];
// Hosted web games ran on the HypeMyStream cloud. The ones whose original files were published on the GitHub
// release "web-games-v1" carry a webGame record: they are downloaded on first play and served by the local server
// (internal-game/web-games.ts). The others stay hidden.
function isSelfHostedHidden(game) {
  return game.engine === "hms-remote" && !game.webGame;
}
let catalogDirectory = null;
let bundledCatalog = null;

export function setLocalCatalogDirectory(directory) {
  catalogDirectory = directory;
  bundledCatalog = null;
}

function readJson(file, fallback) {
  if (!existsSync(file)) return fallback;
  return JSON.parse(readFileSync(file, "utf8"));
}

function loadBundledCatalog() {
  if (bundledCatalog) return bundledCatalog;
  const directory = catalogDirectory ?? DEFAULT_CATALOG_DIRECTORY;
  try {
    const games = readJson(join(directory, "games.json"), null)?.games;
    if (!Array.isArray(games)) throw new Error(`No game catalog at ${directory}`);
    const commands = {};
    for (const game of games) commands[game.id] = readJson(join(directory, "commands", `${game.id}.json`), []);
    const gifts = {};
    for (const platform of GIFT_PLATFORMS) gifts[platform] = readJson(join(directory, "gifts", `${platform}.json`), []);
    bundledCatalog = { directory, games, commands, gifts };
  } catch (error) {
    console.warn("Could not load the bundled game catalog", error);
    bundledCatalog = { directory, games: [], commands: {}, gifts: {} };
  }
  return bundledCatalog;
}

export function getLocalCatalogDirectory() {
  return loadBundledCatalog().directory;
}

/** Features that only the HypeMyStream cloud can provide: answered with a clear error, never sent anywhere. */
export const SELF_HOSTED_UNAVAILABLE = "SELF_HOSTED_UNAVAILABLE";
function selfHostedUnavailable(feature) {
  return fail(SELF_HOSTED_UNAVAILABLE, `${feature} isn't available in the self-hosted version.`);
}

function localAssetUrl(value) {
  if (typeof value !== "string" || !value.startsWith("/catalog/")) return value ?? null;
  return obsRuntime.origin ? `${obsRuntime.origin}${value}` : null;
}

function catalogGames() {
  return loadBundledCatalog()
    .games.filter((game) => !isSelfHostedHidden(game))
    .map((game) => ({
      ...game,
      iconUrl: localAssetUrl(game.iconUrl),
      bannerUrl: localAssetUrl(game.bannerUrl),
      posterUrl: localAssetUrl(game.posterUrl),
    }));
}

function catalogGame(gameId) {
  return loadBundledCatalog().games.find((game) => game.id === gameId && !isSelfHostedHidden(game));
}

/** The catalog record of the hosted web game served at /play/<gameKey>/, or null (unknown, hidden or not a web game). */
export function getLocalWebGame(gameKey) {
  if (typeof gameKey !== "string" || gameKey.length === 0) return null;
  const game = loadBundledCatalog().games.find(
    (item) => item.engine === "hms-remote" && item.webGame && item.engineConfig?.gameKey === gameKey,
  );
  return game ? structuredClone(game) : null;
}

function commandsFor(gameId) {
  return loadBundledCatalog().commands[gameId] ?? [];
}

function catalogGifts(platform = null) {
  const { gifts } = loadBundledCatalog();
  const platforms = platform ? [platform] : GIFT_PLATFORMS;
  return platforms.flatMap((name) =>
    (gifts[name] ?? []).map((gift) => ({ ...gift, iconUrl: localAssetUrl(gift.iconUrl) })),
  );
}

/** A fresh per-session HMAC key; action ids are the catalog command ids (the mod learns the map at /init). */
function mintModAuth(gameId) {
  return {
    modToken: randomBytes(32).toString("hex"),
    actionMap: commandsFor(gameId).map((command) => ({ commandCode: command.code, actionId: String(command.id) })),
  };
}

function sessionModAuth(gameId) {
  const game = gameId ? catalogGame(gameId) : null;
  return game?.hmacEnabled ? mintModAuth(gameId) : {};
}

const DEFAULT_TTS_SETTINGS = {
  enabled: "false",
  voice: DEFAULT_TTS_VOICE_ID,
  language: "en",
  min_message_length: "2",
  volume: "0.8",
  allowed_users: "everyone",
  fan_club_min_level: "0",
  allow_moderators: "true",
  user_cooldown_ms: "5000",
  max_comment_length: "280",
  block_letter_spam: "false",
  block_mentions: "false",
  blocked_words: "",
  random_mode: "false",
  playback_gap_ms: "1000",
  require_prefix: "false",
  command_prefix: "!",
};

const DEFAULT_OVERLAP_SETTINGS = {
  mode: "off",
  bouncer_max: "3",
  bouncer_overflow: "stop-oldest",
  priority_default: "50",
  priority_overlap: "duck",
  cooldown_ms: "500",
  cooldown_scope: "category",
};

function luckyWidget(kind) {
  return {
    id: `local-lucky-${kind}`,
    kind,
    enabled: true,
    locked: false,
    style: structuredClone(DEFAULT_LUCKY_STYLE[kind]),
    playConfig: structuredClone(DEFAULT_LUCKY_PLAY_CONFIG),
    obsUrl: "",
    source: { connected: false, lastSeenAt: null },
  };
}

function createState() {
  return {
    // No LIVE username until the user enters their own: the first-run prompt asks for it.
    liveIdentity: null,
    userGames: [],
    mappings: {
      "user-trigger-mappings": [],
      "soundboard-mappings": [],
      "jumpscare-mappings": [],
      "webhook-mappings": [],
    },
    audioUploads: [],
    ttsUserOverrides: [],
    settings: {
      "tts-settings": { ...DEFAULT_TTS_SETTINGS },
      "sound-overlap-settings": { ...DEFAULT_OVERLAP_SETTINGS },
      "soundboard-settings": { enabled: "true" },
      "jumpscare-settings": { enabled: "true" },
      "webhook-settings": { enabled: "true", activeProfile: "default" },
      "overlay-settings": { enabled: "true", follower_alert_enabled: "true" },
    },
    webhookProfiles: [{ id: "default", name: "Local", isDefault: true }],
    activeWebhookProfileId: "default",
    muteWheel: {
      exists: true,
      enabled: true,
      locked: false,
      config: structuredClone(DEFAULT_MUTE_WHEEL_CONFIG),
      obsUrl: "",
      updatedAt: timestamp(),
    },
    luckyWidgets: { wheel: luckyWidget("wheel"), cards: luckyWidget("cards") },
    luckyProfiles: { wheel: {}, cards: {} },
    luckyTriggers: { wheel: [], cards: [] },
    streamOverlays: [],
    legacyOverlays: [],
    bannerOverlay: {
      id: "local-banner-overlay",
      activeGameId: null,
      styleConfig: {
        ...structuredClone(DEFAULT_CLASSIC_BANNER_STYLE),
        v2: structuredClone(DEFAULT_BANNER_STYLE),
      },
    },
    bannerGameStates: {},
    tickets: [],
    // OBS URL secrets, persisted so a browser source pasted into OBS keeps working after a restart.
    obsSecrets: {},
    liveSessions: new Map(),
  };
}

let state = createState();
let persistenceFile = null;
let persistenceTimer = null;
const PERSISTED_KEYS = [
  "liveIdentity",
  "userGames",
  "mappings",
  "audioUploads",
  "ttsUserOverrides",
  "settings",
  "webhookProfiles",
  "activeWebhookProfileId",
  "muteWheel",
  "luckyWidgets",
  "luckyProfiles",
  "luckyTriggers",
  "streamOverlays",
  "legacyOverlays",
  "bannerOverlay",
  "bannerGameStates",
  "tickets",
  "obsSecrets",
];

export function initializeLocalPersistence(directory) {
  persistenceFile = join(directory, "local-unlimited-state.json");
  if (!existsSync(persistenceFile)) return;
  try {
    const saved = JSON.parse(readFileSync(persistenceFile, "utf8"));
    if (Number.isInteger(saved.sequence)) sequence = saved.sequence;
    for (const key of PERSISTED_KEYS) if (saved[key] !== undefined) state[key] = saved[key];
  } catch (error) {
    console.warn("Could not load local unlimited state", error);
  }
}

function persistLocalState() {
  if (!persistenceFile) return;
  const snapshot = { sequence };
  for (const key of PERSISTED_KEYS) snapshot[key] = state[key];
  mkdirSync(dirname(persistenceFile), { recursive: true });
  const temporary = `${persistenceFile}.tmp`;
  writeFileSync(temporary, JSON.stringify(snapshot), "utf8");
  renameSync(temporary, persistenceFile);
}

function scheduleLocalPersistence() {
  if (!persistenceFile || persistenceTimer) return;
  persistenceTimer = setTimeout(() => {
    persistenceTimer = null;
    try {
      persistLocalState();
    } catch (error) {
      console.warn("Could not save local unlimited state", error);
    }
  }, 30);
  persistenceTimer.unref();
}

export function flushLocalPersistence() {
  if (persistenceTimer) {
    clearTimeout(persistenceTimer);
    persistenceTimer = null;
  }
  persistLocalState();
}

function createObsRuntime() {
  return {
    origin: null,
    streamProgress: new Map(),
    lucky: { wheel: null, cards: null },
    luckyCancelled: [],
    muteFrame: null,
    muteSavedAt: 0,
    bannerFired: {},
  };
}

let obsRuntime = createObsRuntime();

/** Origin of the local loopback server (art, gift icons, OBS pages), or null before it starts. */
export function getLocalObsOrigin() {
  return obsRuntime.origin ?? null;
}

function obsKey(family, id) {
  return `${family}:${id}`;
}

function localObsUrl(family, id) {
  if (!obsRuntime.origin) return null;
  const key = obsKey(family, id);
  if (!state.obsSecrets[key]) {
    state.obsSecrets[key] = randomUUID();
    scheduleLocalPersistence();
  }
  const secret = state.obsSecrets[key];
  return `${obsRuntime.origin}/obs/${family}/${encodeURIComponent(id)}/${secret}`;
}

export function setLocalObsOrigin(origin) {
  obsRuntime.origin = origin;
  for (const kind of ["wheel", "cards"]) state.luckyWidgets[kind].obsUrl = localObsUrl("lucky", kind) ?? "";
  state.muteWheel.obsUrl = localObsUrl("mute-wheel", "default") ?? "";
}

function localObsSecretIsValid(family, id, secret) {
  const key = obsKey(family, id);
  if (!localObsUrl(family, id)) return false;
  return state.obsSecrets[key] === secret;
}

export function getLocalObsSnapshot(family, id, secret) {
  if (family === "stream") {
    const overlay = state.streamOverlays.find((item) => item.id === id);
    if (!overlay) return { status: 404, error: "Overlay not found" };
    if (!localObsSecretIsValid(family, id, secret)) return { status: 410, error: "Overlay URL was regenerated" };
    const definition = STREAM_OVERLAY_REGISTRY[overlay.type];
    const progress = obsRuntime.streamProgress.get(id);
    let liveState = progress?.state ?? definition.initialState(overlay.defaultConfig, overlay.enabled);
    if (!overlay.enabled || overlay.locked) liveState = definition.hiddenState(liveState);
    return {
      status: 200,
      snapshot: {
        family,
        type: overlay.type,
        style: overlay.style,
        state: liveState,
        completion: progress?.completion ?? 0,
        serverNow: Date.now(),
      },
    };
  }
  if (family === "lucky") {
    const widget = state.luckyWidgets[id];
    if (!widget) return { status: 404, error: "Lucky widget not found" };
    if (!localObsSecretIsValid(family, id, secret)) return { status: 410, error: "Lucky URL was regenerated" };
    const current = obsRuntime.lucky[id];
    const finished = current && Date.now() - current.sentAtMs > current.play.timeline.durationMs + 2500;
    return {
      status: 200,
      snapshot: {
        family,
        kind: id,
        play: finished ? null : (current?.play ?? null),
        sentAtMs: finished ? null : (current?.sentAtMs ?? null),
        canceledPlayIds: obsRuntime.luckyCancelled.filter((item) => Date.now() - item.canceledAtMs < 60000),
        serverNow: Date.now(),
      },
    };
  }
  if (family === "mute-wheel") {
    if (!localObsSecretIsValid(family, id, secret)) return { status: 410, error: "Mute Wheel URL was regenerated" };
    return {
      status: 200,
      snapshot: {
        family,
        style: state.muteWheel.config.style,
        frame: obsRuntime.muteFrame
          ? ageMuteWheelFrame(obsRuntime.muteFrame, Math.max(0, Date.now() - obsRuntime.muteSavedAt))
          : null,
        serverNow: Date.now(),
      },
    };
  }
  if (family === "banner") {
    if (!localObsSecretIsValid(family, id, secret)) return { status: 410, error: "Banner URL was regenerated" };
    const gameId = state.bannerOverlay.activeGameId;
    const gameState = gameId ? bannerGameState(gameId).state : null;
    const mappings = gameId
      ? state.mappings["user-trigger-mappings"].filter((mapping) => mapping.gameId === gameId)
      : [];
    const style = bannerStyleV2Of(state.bannerOverlay.styleConfig);
    const items = gameState?.enabled ? bannerItemsV2Of(gameState, mappings).filter((item) => item.showOnBanner) : [];
    return {
      status: 200,
      snapshot: {
        family,
        enabled: Boolean(items.length),
        style,
        items,
        fired: obsRuntime.bannerFired,
        serverNow: Date.now(),
      },
    };
  }
  return { status: 404, error: "Unknown overlay family" };
}

function regenerateObsSecret(family, id) {
  state.obsSecrets[obsKey(family, id)] = randomUUID();
  scheduleLocalPersistence();
  return localObsUrl(family, id);
}

export function resetLocalUnlimitedState() {
  sequence = 0;
  state = createState();
  obsRuntime = createObsRuntime();
}

function localMe() {
  return {
    user: {
      id: LOCAL_UNLIMITED_USER_ID,
      email: "local@localhost",
      name: "Self-hosted",
      emailVerifiedAt: "2026-01-01T00:00:00.000Z",
      role: "local-unlimited",
      roles: ["local-unlimited"],
      localDevelopment: true,
    },
    plan: { planKey: "local-unlimited", label: "Local Unlimited" },
    planDetails: { allowedGameIds: null, mediaFilesAllowed: UNLIMITED },
    activeLimits: {
      mappings: null,
      soundboard: null,
      jumpscares: null,
      webhooks: null,
      mediaFiles: null,
      ttsVoices: null,
    },
    liveIdentities: state.liveIdentity ? [state.liveIdentity] : [],
    giftSettings: {
      enabled: false,
      needsSetup: false,
      availableMarkets: [],
      marketCode: null,
      dismissedAt: null,
      catalogVersion: null,
    },
    giftCatalogChanges: null,
  };
}

function mappingList(kind, url) {
  const gameId = url.searchParams.get("gameId");
  const mappings = state.mappings[kind].filter((mapping) => !gameId || mapping.gameId === gameId);
  return mappings.map((mapping) => ({ ...mapping, locked: false }));
}

function mappingCreate(kind, body) {
  const now = timestamp();
  const mapping = {
    ...body,
    id: localId(kind),
    enabled: body.enabled ?? true,
    locked: false,
    sortOrder: body.sortOrder ?? state.mappings[kind].length,
    createdAt: now,
    updatedAt: now,
  };
  state.mappings[kind].push(mapping);
  return mapping;
}

function mappingUpdate(kind, id, body) {
  const mapping = state.mappings[kind].find((item) => item.id === id);
  if (!mapping) return null;
  Object.assign(mapping, body, { id, locked: false, updatedAt: timestamp() });
  return mapping;
}

function mappingDelete(kind, id) {
  const previousLength = state.mappings[kind].length;
  state.mappings[kind] = state.mappings[kind].filter((item) => item.id !== id);
  return state.mappings[kind].length !== previousLength;
}

function createStreamOverlay(body) {
  const definition = STREAM_OVERLAY_REGISTRY[body.type];
  if (!definition) return null;
  const now = timestamp();
  const overlay = {
    id: localId("stream-overlay"),
    type: body.type,
    name: body.name || body.type,
    enabled: true,
    sortOrder: state.streamOverlays.length,
    style: definition.sanitizeStyle(definition.defaultStyle),
    defaultConfig: definition.sanitizeDefaultConfig(definition.defaultConfig(body.label)),
    games: [],
    locked: false,
    createdAt: now,
    updatedAt: now,
  };
  state.streamOverlays.push(overlay);
  return overlay;
}

function streamOverlayResponse() {
  return {
    overlays: state.streamOverlays,
    limit: UNLIMITED,
    access: { ...FULL_STREAM_OVERLAY_ACCESS, maxOverlays: UNLIMITED },
    linkBase: obsRuntime.origin ? `${obsRuntime.origin}/obs/stream` : null,
  };
}

function bannerCurrent() {
  return { bannerOverlay: state.bannerOverlay, obsUrl: localObsUrl("banner", "default") };
}

function bannerGameState(gameId, create = false) {
  if (create && !state.bannerGameStates[gameId]) {
    const now = timestamp();
    state.bannerGameStates[gameId] = {
      id: localId("banner-game"),
      bannerOverlayId: state.bannerOverlay.id,
      gameId,
      enabled: true,
      mappingOrder: [],
      mappingOverrides: {},
      createdAt: now,
      updatedAt: now,
    };
  }
  const settings = state.bannerGameStates[gameId] ?? null;
  const bannerState = buildClassicBannerState({
    bannerOverlayId: state.bannerOverlay.id,
    activeGameId: state.bannerOverlay.activeGameId,
    gameId,
    overlayEnabled: true,
    gameEnabled: settings?.enabled ?? true,
    style: state.bannerOverlay.styleConfig,
    settings,
    mappings: state.mappings["user-trigger-mappings"].filter((mapping) => mapping.gameId === gameId),
    commands: commandsFor(gameId),
    gifts: catalogGifts(),
  });
  return { state: { ...bannerState, settings } };
}

function luckyProfiles(kind, live = false) {
  return Object.values(state.luckyProfiles[kind]).map((profile) =>
    live ? { ...profile, widgetId: state.luckyWidgets[kind].id, kind } : profile,
  );
}

function createTicket(body) {
  const now = timestamp();
  const ticket = {
    id: localId("ticket"),
    subject: body.subject || "Local development ticket",
    status: "open",
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: localId("message"),
        author: "user",
        body: body.body || body.message || "",
        attachments: [],
        createdAt: now,
      },
    ],
  };
  state.tickets.unshift(ticket);
  return ticket;
}

export function addLocalMedia(kind, fileName, bytes, mimeType = mimeForFile(fileName)) {
  const url = dataUrl(mimeType, bytes);
  if (kind === "audio") {
    const upload = {
      id: localId("audio"),
      originalName: fileName,
      fileName,
      url,
      mimeType,
      size: bytes.byteLength,
      sizeBytes: bytes.byteLength,
      createdAt: timestamp(),
    };
    state.audioUploads.push(upload);
    scheduleLocalPersistence();
    return upload;
  }
  scheduleLocalPersistence();
  return { url, fileUrl: url, fileName };
}

function localFeatureFlags() {
  return {
    "lucky.widgets": true,
    "mappings.random-events": true,
    "minecraft.local-server-v2": true,
    "desktop.quiet-launcher": true,
    "payments.pricing": false,
    "gifts.regional-catalog": false,
    "gifts.removal-notice-on-open": false,
    "minecraft.remote-minigames": false,
  };
}

async function routeLocalApiRequest(method, path, body = undefined) {
  const url = new URL(path, "http://local.invalid");
  const route = url.pathname;
  let match: RegExpMatchArray | null = null;

  if (route === "/api/me" && method === "GET") return ok(localMe());
  if (["/api/auth/login", "/api/auth/signup", "/api/auth/adopt-session"].includes(route)) return ok(localMe());
  if (route.startsWith("/api/auth/")) return ok();
  if (route === "/api/me/live-handle" && method === "POST") {
    state.liveIdentity = { platform: body.platform, handle: body.handle, avatarUrl: null };
    return ok(state.liveIdentity);
  }
  if (route === "/api/me/live-avatar/refresh") return ok(state.liveIdentity);
  if (route.startsWith("/api/me/")) return ok();

  if (route === "/api/tiers") {
    return ok({
      paymentsEnabled: false,
      tiers: [
        {
          roleKey: "everyone",
          label: "Local Unlimited",
          price: { amount: 0, currency: "USD", intervalUnit: "monthly" },
          limits: {
            mappings: null,
            soundboard: null,
            jumpscares: null,
            webhooks: null,
            mediaFiles: null,
            ttsVoices: null,
          },
        },
      ],
    });
  }
  if (route === "/api/payments/subscription") return ok({ subscription: null, billingPortal: false });
  if (route === "/api/payments/history") return ok({ payments: [] });
  if (route === "/api/payments/quote") return ok({ quote: null });
  if (route.startsWith("/api/payments/")) {
    return fail("PAYMENTS_DISABLED", "Payments are not part of self-hosted HypeMyStream.");
  }
  if (route === "/api/app-status") {
    return ok({ maintenance: { active: false, startedAt: null, until: null, message: null }, minDesktopVersion: null });
  }
  if (route === "/api/feature-flags")
    return ok({ flags: localFeatureFlags(), revision: LOCAL_UNLIMITED_FLAG_REVISION });
  if (route === "/api/presence/heartbeat") return ok({ flagsRevision: LOCAL_UNLIMITED_FLAG_REVISION });
  if (route.startsWith("/api/presence/")) return ok();

  if (route === "/api/games" && method === "GET") return ok({ games: catalogGames() });
  match = route.match(/^\/api\/games\/([^/]+)\/commands$/);
  if (match && method === "GET") {
    const gameId = decodeURIComponent(match[1]);
    return ok({ commands: commandsFor(gameId) });
  }
  match = route.match(/^\/api\/games\/([^/]+)\/(mod-download|mod-init|keyboard-defaults\/clone)$/);
  if (match) {
    const game = catalogGame(decodeURIComponent(match[1]));
    if (!game) return fail("NOT_FOUND", "Unknown game.");
    if (match[2] === "mod-init" && method === "POST") return ok(mintModAuth(game.id));
    // POST mod-download was the cloud's download telemetry; there is nothing to record locally.
    if (match[2] === "mod-download" && method === "POST") return ok();
    if (match[2] === "mod-download" && method === "GET") {
      if (!game.modFileUrl) {
        return fail("NOT_FOUND", game.selfHosted?.reason ?? "There is no mod package for this game.");
      }
      return ok({ url: game.modFileUrl, sha256: game.modSha256, version: game.modVersion, size: game.modSize });
    }
    // The cloud's default keyboard mappings were not part of the original package.
    if (match[2] === "keyboard-defaults/clone" && method === "POST") return ok({ mappings: [] });
  }
  if (route === "/api/user-games" && method === "GET") return ok({ userGames: state.userGames });
  if (route === "/api/user-games" && method === "POST") {
    if (!catalogGame(body.gameId)) return fail("NOT_FOUND", "Unknown local game.");
    let userGame = state.userGames.find((item) => item.gameId === body.gameId);
    if (!userGame) {
      userGame = {
        id: localId("user-game"),
        gameId: body.gameId,
        sortOrder: state.userGames.length,
        createdAt: timestamp(),
      };
      state.userGames.push(userGame);
    }
    return ok({ userGame });
  }
  if (route === "/api/user-games/reorder" && method === "PUT") {
    const order = new Map(body.gameIds.map((id, index) => [id, index]));
    for (const userGame of state.userGames) userGame.sortOrder = order.get(userGame.gameId) ?? userGame.sortOrder;
    state.userGames.sort((a, b) => a.sortOrder - b.sortOrder);
    return ok({ userGames: state.userGames });
  }
  match = route.match(/^\/api\/user-games\/([^/]+)\/keyboard-settings$/);
  if (match && method === "PATCH") {
    const gameId = decodeURIComponent(match[1]);
    const userGame = state.userGames.find((item) => item.gameId === gameId);
    if (!userGame) return fail("NOT_FOUND", "Add the game to your local library first.");
    userGame.keyboardGapMs = body.keyboardGapMs ?? null;
    return ok({ success: true });
  }
  match = route.match(/^\/api\/user-games\/([^/]+)$/);
  if (match && method === "DELETE") {
    const gameId = decodeURIComponent(match[1]);
    state.userGames = state.userGames.filter((item) => item.gameId !== gameId);
    return ok();
  }

  if (route === "/api/gifts/v2") return fail("NOT_FOUND", "Regional gift catalog is disabled locally.");
  if (route === "/api/gifts") {
    const platform = url.searchParams.get("platform");
    return ok({ gifts: catalogGifts(GIFT_PLATFORMS.includes(platform) ? platform : null), aliases: {} });
  }
  if (route === "/api/news") return ok({ news: [] });
  if (route === "/api/changelogs") return ok({ changelogs: [] });
  if (route === "/api/banner") return ok({ banner: null });
  if (route === "/api/bug-report-categories") {
    return ok({ categories: [{ id: "local", label: "Local development", name: "Local development" }] });
  }
  if (route === "/api/bug-reports" && method === "POST") return selfHostedUnavailable("Sending bug reports");

  if (route === "/api/mappings" && method === "GET") {
    return ok({
      mappings: mappingList("user-trigger-mappings", url).map((mapping) => ({
        ...mapping,
        templateText: mapping.templateText ?? "Local mapping",
      })),
    });
  }
  match = route.match(/^\/api\/mappings\/([^/]+)$/);
  if (match && method === "PUT") {
    const mapping = mappingUpdate("user-trigger-mappings", decodeURIComponent(match[1]), body ?? {});
    return mapping ? ok({ mapping }) : fail("NOT_FOUND", "Local mapping not found.");
  }
  for (const kind of Object.keys(state.mappings)) {
    const base = `/api/${kind}`;
    if (route === base && method === "GET") return ok({ mappings: mappingList(kind, url) });
    if (route === base && method === "POST") return ok({ mapping: mappingCreate(kind, body ?? {}) });
    if (route === `${base}/reorder` && method === "POST") {
      const ids = body.orderedIds ?? body.ids ?? [];
      const positions = new Map(ids.map((id, index) => [id, index]));
      state.mappings[kind].sort((a, b) => (positions.get(a.id) ?? a.sortOrder) - (positions.get(b.id) ?? b.sortOrder));
      state.mappings[kind].forEach((mapping, index) => {
        mapping.sortOrder = index;
      });
      return ok({
        mappings: mappingList(kind, new URL(`${base}?gameId=${body.gameId ?? ""}`, "http://local.invalid")),
      });
    }
    match = route.match(new RegExp(`^${base}/([^/]+)$`));
    if (match) {
      const id = decodeURIComponent(match[1]);
      if (method === "PATCH" || method === "PUT") {
        const mapping = mappingUpdate(kind, id, body ?? {});
        return mapping ? ok({ mapping }) : fail("NOT_FOUND", "Local mapping not found.");
      }
      if (method === "DELETE") return mappingDelete(kind, id) ? ok() : fail("NOT_FOUND", "Local mapping not found.");
    }
  }

  if (route === "/api/audio" && method === "GET") return ok({ uploads: state.audioUploads });
  if (route === "/api/audio/upload" && method === "POST") {
    return ok({ upload: addLocalMedia("audio", body.fileName, body.bytes, body.mimeType) });
  }
  match = route.match(/^\/api\/audio\/([^/]+)$/);
  if (match && method === "DELETE") {
    state.audioUploads = state.audioUploads.filter((upload) => upload.id !== decodeURIComponent(match[1]));
    return ok();
  }
  if (route === "/api/jumpscare-media" && method === "POST") {
    return ok(addLocalMedia("jumpscare", body.fileName, body.bytes, body.mimeType));
  }

  const settingMatch = route.match(
    /^\/api\/(tts-settings|sound-overlap-settings|soundboard-settings|jumpscare-settings|webhook-settings|overlay-settings)$/,
  );
  if (settingMatch) {
    const key = settingMatch[1];
    if (method === "GET") {
      const response = { settings: state.settings[key] };
      if (key === "tts-settings") {
        response.voiceLocked = false;
        response.effectiveVoice = state.settings[key].voice;
      }
      return ok(response);
    }
    if (method === "PUT") {
      state.settings[key][body.key] = String(body.value);
      const response = { settings: state.settings[key] };
      if (key === "tts-settings") {
        response.voiceLocked = false;
        response.effectiveVoice = state.settings[key].voice;
      }
      return ok(response);
    }
  }

  if (route === "/api/tts-user-overrides" && method === "GET") return ok({ overrides: state.ttsUserOverrides });
  if (route === "/api/tts-user-overrides" && method === "POST") {
    // The renderer sends only the username and voice: a viewer added to Always read starts switched on.
    const override = { enabled: true, ...body, id: localId("tts-override"), createdAt: timestamp() };
    state.ttsUserOverrides.push(override);
    return ok({ override });
  }
  match = route.match(/^\/api\/tts-user-overrides\/([^/]+)$/);
  if (match) {
    const id = decodeURIComponent(match[1]);
    const override = state.ttsUserOverrides.find((item) => item.id === id);
    if ((method === "PATCH" || method === "PUT") && override) {
      Object.assign(override, body, { id });
      return ok({ override });
    }
    if (method === "DELETE") {
      state.ttsUserOverrides = state.ttsUserOverrides.filter((item) => item.id !== id);
      return ok();
    }
  }

  if (route === "/api/webhook-profiles" && method === "GET") {
    return ok({ locked: false, activeProfileId: state.activeWebhookProfileId, profiles: state.webhookProfiles });
  }
  if (route === "/api/webhook-profiles" && method === "POST") {
    const profile = { id: localId("webhook-profile"), name: body.name || null, isDefault: false };
    state.webhookProfiles.push(profile);
    return ok({ profile });
  }
  if (route === "/api/webhook-profiles/active" && method === "PUT") {
    state.activeWebhookProfileId = body.profileId || "default";
    state.settings["webhook-settings"].activeProfile = state.activeWebhookProfileId;
    return ok({ activeProfileId: state.activeWebhookProfileId });
  }
  match = route.match(/^\/api\/webhook-profiles\/([^/]+)$/);
  if (match) {
    const id = decodeURIComponent(match[1]);
    const profile = state.webhookProfiles.find((item) => item.id === id);
    if ((method === "PATCH" || method === "PUT") && profile) {
      Object.assign(profile, body, { id });
      return ok({ profile });
    }
    if (method === "DELETE" && profile && !profile.isDefault) {
      state.webhookProfiles = state.webhookProfiles.filter((item) => item.id !== id);
      state.mappings["webhook-mappings"].forEach((mapping) => {
        if (mapping.profileId === id) mapping.profileId = "default";
      });
      if (state.activeWebhookProfileId === id) state.activeWebhookProfileId = "default";
      return ok();
    }
  }

  if (route === "/api/mute-wheel" && method === "GET") return ok(state.muteWheel);
  if (route === "/api/mute-wheel" && method === "PUT") {
    if (typeof body.enabled === "boolean") state.muteWheel.enabled = body.enabled;
    if (body.config) state.muteWheel.config = mergeMuteWheelConfig(state.muteWheel.config, body.config);
    state.muteWheel.updatedAt = timestamp();
    return ok(state.muteWheel);
  }
  if (route === "/api/mute-wheel/regenerate-url") {
    state.muteWheel.obsUrl = regenerateObsSecret("mute-wheel", "default") ?? "";
    return ok(state.muteWheel);
  }
  if (route === "/api/mute-wheel/live" && method === "POST") {
    obsRuntime.muteFrame = body?.frame ? structuredClone(body.frame) : null;
    obsRuntime.muteSavedAt = Date.now();
    return ok({ accepted: true });
  }

  if (route === "/api/lucky-widgets" && method === "GET") return ok({ widgets: state.luckyWidgets });
  if (route === "/api/lucky-widgets/live-config" && method === "GET") {
    return ok({
      widgets: Object.values(state.luckyWidgets).map(({ obsUrl: _obsUrl, source: _source, ...widget }) => widget),
      triggers: [...state.luckyTriggers.wheel, ...state.luckyTriggers.cards],
      profiles: [...luckyProfiles("wheel", true), ...luckyProfiles("cards", true)],
    });
  }
  match = route.match(/^\/api\/lucky-widgets\/(wheel|cards)(?:\/(.*))?$/);
  if (match) {
    const kind = match[1];
    const action = match[2] ?? "";
    if (!action && method === "PUT") {
      if (typeof body.enabled === "boolean") state.luckyWidgets[kind].enabled = body.enabled;
      if (body.style) state.luckyWidgets[kind].style = deepMerge(state.luckyWidgets[kind].style, body.style);
      if (body.playConfig)
        state.luckyWidgets[kind].playConfig = deepMerge(state.luckyWidgets[kind].playConfig, body.playConfig);
      return ok({ widget: state.luckyWidgets[kind], ...state.luckyWidgets[kind] });
    }
    if (action === "regenerate-url") {
      state.luckyWidgets[kind].obsUrl = regenerateObsSecret("lucky", kind) ?? "";
      return ok({ obsUrl: state.luckyWidgets[kind].obsUrl });
    }
    if (action === "profiles" && method === "GET") return ok({ profiles: luckyProfiles(kind) });
    if (action === "triggers" && method === "GET") return ok({ triggers: state.luckyTriggers[kind] });
    if (action === "triggers" && method === "POST") {
      const now = timestamp();
      const trigger = { ...body, id: localId(`lucky-${kind}-trigger`), kind, createdAt: now, updatedAt: now };
      state.luckyTriggers[kind].push(trigger);
      return ok({ trigger });
    }
    if (action === "play" && method === "POST") {
      obsRuntime.lucky[kind] = { play: structuredClone(body), sentAtMs: Date.now() };
      return ok({ dispatched: true });
    }
    if (action === "cancel" && method === "POST") {
      obsRuntime.luckyCancelled.push({ playId: body.playId, canceledAtMs: Date.now() });
      obsRuntime.luckyCancelled = obsRuntime.luckyCancelled.filter((item) => Date.now() - item.canceledAtMs < 60000);
      return ok();
    }
    const profileMatch = action.match(/^profiles\/([^/]+)$/);
    if (profileMatch) {
      const gameId = decodeURIComponent(profileMatch[1]);
      if (method === "GET") return ok({ profile: state.luckyProfiles[kind][gameId] ?? null });
      if (method === "PUT") {
        const profile = { gameId, enabled: body.enabled, entries: body.entries ?? [], updatedAt: timestamp() };
        state.luckyProfiles[kind][gameId] = profile;
        return ok({ profile });
      }
      if (method === "DELETE") {
        const deleted = Boolean(state.luckyProfiles[kind][gameId]);
        delete state.luckyProfiles[kind][gameId];
        return ok({ deleted });
      }
    }
    const triggerMatch = action.match(/^triggers\/([^/]+)$/);
    if (triggerMatch) {
      const id = decodeURIComponent(triggerMatch[1]);
      const trigger = state.luckyTriggers[kind].find((item) => item.id === id);
      if (method === "PATCH" && trigger) {
        Object.assign(trigger, body, { id, updatedAt: timestamp() });
        return ok({ trigger });
      }
      if (method === "DELETE") {
        state.luckyTriggers[kind] = state.luckyTriggers[kind].filter((item) => item.id !== id);
        return ok();
      }
    }
  }

  if (route === "/api/stream-overlays" && method === "GET") return ok(streamOverlayResponse());
  if (route === "/api/stream-overlays" && method === "POST") {
    const overlay = createStreamOverlay(body ?? {});
    return overlay ? ok({ overlay }) : fail("VALIDATION_ERROR", "Unknown local overlay type.");
  }
  if (route === "/api/stream-overlays/live-config" && method === "GET") {
    return ok({
      overlays: state.streamOverlays.map((overlay) => ({
        id: overlay.id,
        type: overlay.type,
        enabled: overlay.enabled,
        defaultConfig: overlay.defaultConfig,
        games: overlay.games,
      })),
    });
  }
  if (route === "/api/stream-overlays/progress" && method === "POST") {
    const items = Array.isArray(body?.items) ? body.items : [];
    for (const item of items) {
      const overlay = state.streamOverlays.find((candidate) => candidate.id === item.overlayId);
      if (!overlay) return fail("NOT_FOUND", `Local overlay ${item.overlayId} not found.`);
      const definition = STREAM_OVERLAY_REGISTRY[overlay.type];
      const previous = obsRuntime.streamProgress.get(item.overlayId);
      const liveState = definition.sanitizeLiveState(item.state);
      obsRuntime.streamProgress.set(item.overlayId, {
        state: liveState ?? definition.initialState(overlay.defaultConfig, overlay.enabled),
        completion: (previous?.completion ?? 0) + (item.justCompleted ? 1 : 0),
      });
    }
    return ok({ accepted: items.length });
  }
  match = route.match(/^\/api\/stream-overlays\/([^/]+)(?:\/(.*))?$/);
  if (match) {
    const id = decodeURIComponent(match[1]);
    const action = match[2] ?? "";
    const overlay = state.streamOverlays.find((item) => item.id === id);
    if (!overlay) return fail("NOT_FOUND", "Local overlay not found.");
    if (!action && method === "PATCH") {
      if (body.style)
        overlay.style = STREAM_OVERLAY_REGISTRY[overlay.type].sanitizeStyle(deepMerge(overlay.style, body.style));
      if (body.defaultConfig) {
        overlay.defaultConfig = STREAM_OVERLAY_REGISTRY[overlay.type].sanitizeDefaultConfig(
          deepMerge(overlay.defaultConfig, body.defaultConfig),
        );
      }
      for (const key of ["name", "enabled", "sortOrder"]) if (body[key] !== undefined) overlay[key] = body[key];
      overlay.updatedAt = timestamp();
      return ok({ overlay });
    }
    if (!action && method === "DELETE") {
      state.streamOverlays = state.streamOverlays.filter((item) => item.id !== id);
      return ok();
    }
    if (action === "duplicate" && method === "POST") {
      const copy = structuredClone(overlay);
      copy.id = localId("stream-overlay");
      copy.name = `${overlay.name} copy`;
      copy.sortOrder = state.streamOverlays.length;
      copy.createdAt = timestamp();
      copy.updatedAt = copy.createdAt;
      state.streamOverlays.push(copy);
      return ok({ overlay: copy });
    }
    if (action === "obs-url") return ok({ obsUrl: localObsUrl("stream", id) });
    if (action === "regenerate-url") return ok({ obsUrl: regenerateObsSecret("stream", id) });
    const gameAction = action.match(/^games\/([^/]+)$/);
    if (gameAction) {
      const gameId = decodeURIComponent(gameAction[1]);
      const existing = overlay.games.find((game) => game.gameId === gameId);
      if (method === "PUT") {
        const game = {
          gameId,
          config: STREAM_OVERLAY_REGISTRY[overlay.type].sanitizeGameConfig(body.config),
          updatedAt: timestamp(),
        };
        if (existing) Object.assign(existing, game);
        else overlay.games.push(game);
        return ok({ overlay });
      }
      if (method === "DELETE") {
        overlay.games = overlay.games.filter((game) => game.gameId !== gameId);
        return ok({ overlay });
      }
    }
  }

  if (route === "/api/overlays" && method === "GET") return ok({ overlays: state.legacyOverlays });
  if (route === "/api/overlays" && method === "POST") {
    const overlay = { ...body, id: localId("overlay"), elements: body.elements ?? [], createdAt: timestamp() };
    state.legacyOverlays.push(overlay);
    return ok({ overlay });
  }
  match = route.match(/^\/api\/overlays\/([^/]+)(?:\/(.*))?$/);
  if (match) {
    const overlay = state.legacyOverlays.find((item) => item.id === decodeURIComponent(match[1]));
    if (!overlay) return fail("NOT_FOUND", "Local overlay not found.");
    if (!match[2] && method === "PUT") {
      Object.assign(overlay, body);
      return ok({ overlay });
    }
    if (!match[2] && method === "DELETE") {
      state.legacyOverlays = state.legacyOverlays.filter((item) => item.id !== overlay.id);
      return ok();
    }
    if (match[2] === "obs-url" || match[2] === "secret/rotate") return ok({ obsUrl: "", url: "" });
  }

  if (route === "/api/banner-overlays/current") return ok(bannerCurrent());
  if (route === "/api/banner-overlays/fired" && method === "POST") {
    for (const mappingId of body?.mappingIds ?? []) {
      obsRuntime.bannerFired[mappingId] = (obsRuntime.bannerFired[mappingId] ?? 0) + 1;
    }
    return ok({ fired: obsRuntime.bannerFired });
  }
  match = route.match(/^\/api\/banner-overlays\/([^/]+)(?:\/(.*))?$/);
  if (match) {
    const bannerOverlayId = decodeURIComponent(match[1]);
    if (bannerOverlayId !== state.bannerOverlay.id) return fail("NOT_FOUND", "Local banner overlay not found.");
    const action = match[2] ?? "";
    if (action === "obs-url") {
      const url = localObsUrl("banner", "default");
      return ok({ url, obsUrl: url });
    }
    if (action === "secret/rotate") {
      const url = regenerateObsSecret("banner", "default");
      return ok({ bannerOverlay: state.bannerOverlay, url });
    }
    if (action === "active-game" && method === "POST") {
      state.bannerOverlay.activeGameId = body.gameId ?? null;
      return ok(bannerCurrent());
    }
    if (action === "style" && method === "PUT") {
      const previousStyle = state.bannerOverlay.styleConfig;
      const v2 = body.style?.v2 ?? previousStyle.v2 ?? body.style ?? {};
      state.bannerOverlay.styleConfig = { ...previousStyle, ...body.style, v2: normalizeBannerStyle(v2) };
      return ok(bannerCurrent());
    }
    const artAction = action.match(/^games\/([^/]+)\/art\/([^/]+)$/);
    if (artAction) {
      const gameId = decodeURIComponent(artAction[1]);
      const mappingId = decodeURIComponent(artAction[2]);
      const settings = bannerGameState(gameId, method === "POST" || method === "DELETE").state.settings;
      if (method === "POST") {
        const uploaded = addLocalMedia(
          "banner",
          body.fileName || "card-art.png",
          body.bytes,
          body.mimeType || "image/png",
        );
        settings.mappingOverrides[mappingId] = { ...settings.mappingOverrides[mappingId], imageUrl: uploaded.url };
        settings.updatedAt = timestamp();
      } else if (method === "DELETE") {
        if (settings.mappingOverrides[mappingId]) delete settings.mappingOverrides[mappingId].imageUrl;
      }
      return ok(bannerGameState(gameId));
    }
    const mappingAction = action.match(/^games\/([^/]+)\/mappings\/([^/]+)$/);
    if (mappingAction && method === "PATCH") {
      const gameId = decodeURIComponent(mappingAction[1]);
      const mappingId = decodeURIComponent(mappingAction[2]);
      const settings = bannerGameState(gameId, true).state.settings;
      settings.mappingOverrides[mappingId] = { ...settings.mappingOverrides[mappingId], ...body };
      settings.updatedAt = timestamp();
      return ok(bannerGameState(gameId));
    }
    const gameAction = action.match(/^games\/([^/]+)$/);
    if (gameAction) {
      const gameId = decodeURIComponent(gameAction[1]);
      if (method === "GET") return ok(bannerGameState(gameId));
      if (method === "PUT") {
        const previous = bannerGameState(gameId, true).state.settings;
        Object.assign(previous, {
          enabled: body.enabled ?? previous.enabled,
          mappingOrder: body.mappingOrder ?? previous.mappingOrder,
          mappingOverrides: body.mappingOverrides ?? previous.mappingOverrides,
          updatedAt: timestamp(),
        });
        return ok(bannerGameState(gameId));
      }
    }
  }

  if (route === "/api/tickets" && method === "GET") return ok({ tickets: state.tickets });
  if (route === "/api/tickets" && method === "POST") return ok({ ticket: createTicket(body ?? {}) });
  if (route === "/api/tickets/unread") return ok({ total: 0 });
  match = route.match(/^\/api\/tickets\/([^/]+)(?:\/(.*))?$/);
  if (match) {
    const ticket = state.tickets.find((item) => item.id === decodeURIComponent(match[1]));
    if (!ticket) return fail("NOT_FOUND", "Local ticket not found.");
    const action = match[2] ?? "";
    if (!action && method === "GET") return ok({ ticket });
    if (action === "messages" && method === "POST") {
      ticket.messages.push({
        id: localId("message"),
        author: "user",
        body: body.body ?? "",
        attachments: [],
        createdAt: timestamp(),
      });
      ticket.updatedAt = timestamp();
      return ok();
    }
    if (action === "read") return ok();
    if (action === "attachments" && method === "POST") {
      const attachment = {
        id: localId("attachment"),
        fileName: body.fileName,
        fileUrl: dataUrl(body.mimeType, body.bytes),
      };
      ticket.messages.at(-1).attachments.push(attachment);
      return ok({ attachment });
    }
    const attachment = action.match(/^attachments\/([^/]+)$/);
    if (attachment) {
      const found = ticket.messages
        .flatMap((message) => message.attachments)
        .find((item) => item.id === decodeURIComponent(attachment[1]));
      return found ? ok({ attachment: found }) : fail("NOT_FOUND", "Local attachment not found.");
    }
  }

  if (route === "/api/test-gift" && method === "POST") {
    const mapping = state.mappings["user-trigger-mappings"].find(
      (item) => item.gameId === body.gameId && item.giftId === body.giftId && item.enabled,
    );
    if (!mapping) return fail("MAPPING_NOT_FOUND", "No enabled mapping found for this gift.");
    const command = commandsFor(body.gameId).find((item) => item.id === mapping.commandId);
    if (!command) return fail("COMMAND_NOT_FOUND", "The mapping has no command configured.");
    const params = { ...(mapping.commandParams ?? {}) };
    try {
      for (const field of JSON.parse(command.fields || "[]")) {
        if (field.defaultValue && params[field.name] === undefined) params[field.name] = field.defaultValue;
      }
    } catch {}
    const replacements = Object.fromEntries(
      Object.entries(params).map(([key, value]) => [
        key,
        String(value)
          .replace(/\{nickname\}/gi, body.gifterName || "LocalTester")
          .replace(/\{username\}/gi, body.gifterName || "LocalTester")
          .replace(/\{userPicture\}/gi, ""),
      ]),
    );
    return ok({
      accepted: true,
      text: `${command.code}${Object.keys(replacements).length ? ` ${JSON.stringify(replacements)}` : ""}`,
      commandCode: command.code,
      commandParams: replacements,
    });
  }
  if (route === "/api/mapping-shares" && method === "GET") return ok({ share: null });
  if (route.startsWith("/api/mapping-shares")) {
    return selfHostedUnavailable("Sharing setups by code");
  }
  if (route === "/api/sessions/start" && method === "POST") {
    const session = {
      id: localId("live-session"),
      gameId: body.gameId ?? null,
      platform: body.platform ?? "tiktok",
      status: "active",
      localSimulation: true,
      createdAt: timestamp(),
    };
    state.liveSessions.set(session.id, session);
    return ok({ session, ...sessionModAuth(session.gameId) });
  }
  if (route === "/api/sessions/stop" && method === "POST") {
    const session = state.liveSessions.get(body.sessionId);
    if (session) session.status = "stopped";
    return ok({ success: true });
  }
  match = route.match(/^\/api\/sessions\/([^/]+)\/(status|game|gift|gift-events)$/);
  if (match) {
    const sessionId = decodeURIComponent(match[1]);
    const action = match[2];
    const session = state.liveSessions.get(sessionId);
    if (!session) return action === "status" ? ok() : fail("SESSION_NOT_ACTIVE", "Local simulation session not found.");
    if (action === "status" && method === "PATCH") {
      session.status = body.status ?? session.status;
      return ok({ session });
    }
    if (action === "game" && method === "POST") {
      session.gameId = body.gameId ?? null;
      return ok({ session, ...sessionModAuth(session.gameId) });
    }
    return ok({ accepted: true });
  }
  if (route.startsWith("/api/game-session/")) {
    return selfHostedUnavailable("Hosted web games");
  }
  // Remote Minecraft servers and Roblox games are reached through the HypeMyStream cloud relay.
  if (route.startsWith("/api/minecraft/")) return selfHostedUnavailable("Hosted Minecraft servers");
  if (route.startsWith("/api/roblox-")) return selfHostedUnavailable("Roblox games");

  if (
    route.startsWith("/api/desktop/") ||
    route.startsWith("/api/command-executions") ||
    route.startsWith("/api/tts-usage") ||
    route.startsWith("/api/live-connection-events") ||
    route.startsWith("/api/overlay-") ||
    route === "/api/banner-overlays/fired"
  ) {
    return ok();
  }

  return fail("LOCAL_ROUTE_NOT_IMPLEMENTED", `${method} ${route} is not available in the local unlimited build.`);
}

export async function handleLocalApiRequest(method, path, body = undefined) {
  const result = await routeLocalApiRequest(method, path, body);
  if (result.ok && method !== "GET") scheduleLocalPersistence();
  return result;
}
