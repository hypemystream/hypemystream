import { randomInt, randomUUID } from "node:crypto";
import { emptyLiveSessionStats, LIVE_CAPABILITIES } from "../../shared/game-types";
import { IpcChannels } from "../../shared/ipc-channels";
import { normalizeNickname, CJK_UNSAFE_GAME_IDS } from "../../shared/normalize-nickname";
import { EMPTY_STREAM_OVERLAYS_LIVE } from "../../shared/stream-overlays-ipc";
import { clampFanClubLevel, ttsAudienceAllows } from "../../shared/tts-audience";
import {
  parseBlockedWords,
  serializeBlockedWords,
  compileBlockedWords,
  hasMention,
  findBlockedWord,
} from "../../shared/tts-filters";
import { DEFAULT_TTS_VOICE_ID, pickRandomModeVoiceId, pickRandomVoiceId } from "../../shared/tts-voices";
import { post } from "../api-client";
import { mergeCommandParams, parseCommandParams } from "../commands/command-params";
import { sendGameCommand, luckyTestSendInput, shouldPersistAuth } from "../commands/send-game-command";
import { mintAndInitMod } from "../embedded-server/mod-init";
import { isEnabled } from "../feature-flags";
import { prewarmOverlayWindow, showJumpscare } from "../jumpscare/overlay-window";
import { getKeyboardDispatcher } from "../keyboard/dispatcher";
import { log } from "../log-collector";
import { usesRconDelivery, sendMinecraftRconCommand } from "../minecraft/rcon-delivery";
import { usesRemoteMinecraftDelivery, sendRemoteMinecraftCommand } from "../minecraft/remote-delivery";
import { getMuteWheelEngine } from "../mute-wheel/engine";
import { newRequestId } from "../request-id";
import { StreamOverlayEngine } from "../stream-overlays/engine";
import { emitDomainEvent, domainEvent } from "../telemetry/domain-events";
import { toTelemetryTriggerType, reportCommandExecution, reportLiveConnectionEvent } from "../telemetry/usage-reporter";
import { generateTts } from "../tts/tts-service";
import { applyWebhookUrlTokens } from "../webhook-url-tokens";
import { sendToMainWindow } from "../windows";
import { noteBannerCardFired } from "./banner-fired";
import { createLiveConnector } from "./connector-factory";
import { GiftReportAggregator } from "./gift-report-aggregator";
import { GiftStreakTracker } from "./gift-streak-tracker";
import { seedStateToTotal, applyLikeBatch, segmentSize } from "./like-goal";
import { LuckyOrchestrator } from "./lucky-orchestrator";
import { luckyText } from "./lucky-strings";
import { DEFAULT_RECONNECT_POLICY } from "./reconnect-policy";
import { coinTierKeys, pickCoinTier } from "./soundboard-coin-tiers";
import { WEBHOOK_DELIVERY_ID_HEADER, deliverWebhook } from "./webhook-delivery";
import { pickPoolEvents } from "@hms/api-contract";
import { classifyUnresolvedGift, classifyModFailure } from "@hms/domain-events";
import { LUCKY_PLAY_POST_TIMEOUT_MS, LUCKY_KINDS, LUCKY_TRIGGER_BOUNDS, luckyMappingId } from "@hms/lucky";
import { sendModCommand, getGamePort } from "@hms/mod-engines";

const DEBUG_TIKTOK_EVENTS = process.env.HMS_DEBUG_TIKTOK === "1";
function parseKeyboardKeys(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map((k) => String(k).toLowerCase());
  } catch {}
  return [];
}
function blankToNull(value) {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}
function statsSenderKey(u) {
  return String(u?.id ?? u?.handle ?? u?.displayName ?? "Unknown");
}
function topStatsEntries(totals) {
  return [...totals.values()]
    .sort((a, b) => b.value - a.value)
    .slice(0, 3)
    .map((entry) => ({ ...entry }));
}
function streamOverlayViewer(u) {
  return { id: u?.id ?? null, nickname: u?.displayName ?? u?.handle ?? "Unknown", avatarUrl: u?.avatar ?? null };
}
function streamOverlayGift(event) {
  return {
    viewer: { id: event.senderKey, nickname: event.sender.nickname, avatarUrl: event.sender.userPicture },
    giftId: event.canonicalGiftId,
    giftName: event.giftName,
    giftImageUrl: event.giftImageUrl,
    units: event.newUnits,
    value: event.value.amount,
    repeatCount: event.repeatCount,
    unit: event.value.unit,
  };
}
function senderFromUser(u) {
  return {
    nickname: u?.displayName ?? u?.handle ?? "Unknown",
    username: u?.handle ?? "Unknown",
    userPicture: u?.avatar ?? null,
  };
}
function emptyLuckyTriggerLists() {
  return { follower: [], share: [], like: [], subscribe: [] };
}
function luckyViewerKey(user) {
  const id = user?.id?.trim();
  if (id) return `id:${id}`;
  const handle = user?.handle?.trim().replace(/^@/, "").toLowerCase();
  return handle ? `handle:${handle}` : null;
}
function emptyGiftIndex() {
  return { byId: new Map(), wildcard: [] };
}
function buildGiftIndex(arr, extra) {
  const index = emptyGiftIndex();
  for (let i = 0; i < arr.length; i++) {
    const m = arr[i];
    if (!m.enabled) continue;
    if (m.locked) continue;
    if (m.trigger !== "gift") continue;
    if (extra && !extra(m)) continue;
    const entry = { index: i, mapping: m };
    if (m.giftId == null) {
      index.wildcard.push(entry);
    } else {
      const list = index.byId.get(m.giftId) ?? [];
      list.push(entry);
      index.byId.set(m.giftId, list);
    }
  }
  return index;
}
function matchGiftIndex(index, eventGiftId) {
  const specific = index.byId.get(eventGiftId);
  if (!specific || specific.length === 0) {
    return index.wildcard.map((e) => e.mapping);
  }
  if (index.wildcard.length === 0) {
    return specific.map((e) => e.mapping);
  }
  const merged = [];
  let wi = 0;
  let si = 0;
  while (wi < index.wildcard.length && si < specific.length) {
    if (index.wildcard[wi].index < specific[si].index) {
      merged.push(index.wildcard[wi++].mapping);
    } else {
      merged.push(specific[si++].mapping);
    }
  }
  while (wi < index.wildcard.length) merged.push(index.wildcard[wi++].mapping);
  while (si < specific.length) merged.push(specific[si++].mapping);
  return merged;
}
function buildTriggerList(arr, trigger, extra) {
  return arr.filter((m) => m.enabled && !m.locked && m.trigger === trigger && (!extra || extra(m)));
}
const POOL_RANDOM_SCALE = 2 ** 32;
function poolRandom() {
  return randomInt(POOL_RANDOM_SCALE) / POOL_RANDOM_SCALE;
}
const RECURRENCE_STAGGER_MS_DEFAULT = 100;
const RECURRENCE_STAGGER_MS_ROBLOX = 750;
const getRecurrenceStaggerMs = (engine) =>
  engine === "roblox" ? RECURRENCE_STAGGER_MS_ROBLOX : RECURRENCE_STAGGER_MS_DEFAULT;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const MAX_EARLY_END_RETRIES = 2;
const COOLDOWN_TTL_MS = 10 * 60 * 1000;
const FOLLOW_TTL_MS = 60 * 60 * 1000;
const LIKE_TTL_MS = 15 * 60 * 1000;
const TOP_LIKER_THROTTLE_MS = 2000;
const LIKE_GOAL_SAMPLE_MS = 4000;
const STATS_PUSH_INTERVAL_MS = 1000;
class LiveManager {
  /** Running totals for the current stream (gifts, value, likes, follows, shares, events fired). */
  stats = emptyLiveSessionStats();
  /**
   * Overlays v2 live engine (pure): per-stream state of every new-style overlay, fed below, acted on here. Fed only
   * with the Quiet Launcher flag on (`runStreamOverlays`): the classic app does no Overlays work per event.
   */
  streamOverlays = new StreamOverlayEngine();
  /** Summed gift value per sender this stream (senderKey → nickname + total), for the top gifters list. */
  statsGifterTotals = new Map();
  /** Summed likes per sender this stream (same sender key as gifts), for the top likers list. */
  statsLikerTotals = new Map();
  /** Share count per sender this stream (same sender key as gifts), for the top sharers list. */
  statsSharerTotals = new Map();
  statsPushTimer = null;
  connector = null;
  state = "disconnected";
  config = null;
  reconnectAttempts = 0;
  /** Retryable (early) stream ends the relay reported this session; bounded so a real end still ends. */
  earlyEndRetries = 0;
  reconnectStartedAt = null;
  reconnectPolicy = DEFAULT_RECONNECT_POLICY;
  reconnectTimer = null;
  /** Deferred per-unit×recurrence dispatch timers (gift/like staggers), cleared on teardown. */
  pendingDispatchTimers = new Set();
  /** Converts cumulative provider frames into exactly-once gift-unit deltas. */
  giftStreaks = new GiftStreakTracker();
  soundboardStreakFired = new Map();
  jumpscareStreakFired = new Map();
  /** Track users who already followed this session to prevent unfollow/refollow spam (userId → timestamp) */
  followedUsers = new Map();
  /** Per-user dedupe for subscribe events (YouTube membership items can re-fire on milestones). */
  subscribedUsers = new Map();
  /** Accumulate like counts per user per mapping to fire at threshold (key → { count, lastSeen }) */
  likeAccumulator = new Map();
  /** Single biggest gift (by value, in the platform's own unit) this session — drives the Top Gifter overlay element. */
  topGifter = null;
  /** Summed likes per public viewer this session (userId → tally) — drives the Top Liker overlay element. */
  topLikerTotals = new Map();
  /** userId of the current Top Liker leader, so we only push when the leader or their count changes. */
  topLikerLeaderId = null;
  /** Last count we pushed for the Top Liker leader (avoids re-pushing identical state). */
  topLikerLeaderCount = 0;
  /** Timestamp of the last Top Liker overlay push, used to throttle to once per TOP_LIKER_THROTTLE_MS. */
  topLikerLastPushAt = 0;
  /** Latest authoritative cumulative like count reported by TikTok (`data.totalLikeCount`). */
  latestTotalLikeCount = 0;
  /** Whether bars have been seeded to the room's current total yet (done once, on the first
   *  positive total after connecting, so a mid-stream connect reflects the live room). */
  likeGoalSeeded = false;
  /** Per-element escalating goal state, keyed by overlay element id. */
  likeGoalBarStates = new Map();
  /** Periodic sampler that advances every bar from the authoritative total every 4s. */
  likeGoalSampleTimer = null;
  /** Guard against connect/disconnect race conditions */
  connectId = 0;
  /** Track soundboard cooldowns per mapping id */
  soundboardCooldowns = new Map();
  /** Accumulate like counts per user per soundboard mapping (key → { count, lastSeen }) */
  soundboardLikeAccumulator = new Map();
  /** Lowercased chat keyword → soundboard mappings that fire on it */
  soundboardChatCommandMap = new Map();
  soundboardEnabled = true;
  /** Periodic cleanup timer for stale map entries */
  cleanupTimer = null;
  /** Jumpscare state */
  jumpscareCooldowns = new Map();
  _jumpscareEnabled = true;
  /** Lookup of enabled chat_command jumpscare mappings keyed by lowercased command text. */
  chatCommandJumpscareMap = new Map();
  /** Accumulate like counts per user per jumpscare mapping to fire at threshold. */
  likeJumpscareAccumulator = new Map();
  /** Webhook state */
  webhookCooldowns = new Map();
  /** Lookup of enabled chat_command webhook mappings keyed by lowercased command text. */
  webhookChatCommandMap = new Map();
  _webhookEnabled = false;
  /** TTS state */
  _ttsEnabled = false;
  _ttsVoice = "en_us_002";
  /**
   * Voice choice locked by the plan (`tts.voices`, #1619): the server-derived flag from GET /api/tts-settings.
   * The chosen voice, Random voice mix and per-viewer voices are kept, but every message is spoken in the default
   * voice while this is true. Older APIs omit the flag → false (dark).
   */
  _ttsVoiceLocked = false;
  /** What plays while locked: the API's `effectiveVoice` (the default of the user's TTS language), never a constant. */
  _ttsEffectiveVoice = DEFAULT_TTS_VOICE_ID;
  _ttsLanguage = "en";
  _ttsMinMessageLength = 2;
  _ttsVolume = 0.8;
  _ttsAllowedUsers = "all";
  _ttsFanClubMinLevel = 1;
  _ttsUserCooldownMs = 5000;
  _ttsMaxCommentLength = 280;
  _ttsBlockLetterSpam = false;
  /** Read the streamer's moderators even when they don't pass "who can be read". Off by default. */
  _ttsAllowModerators = false;
  _ttsBlockMentions = false;
  /** Whole-word/phrase blocklist (cleaned by parseBlockedWords); `_ttsBlockedWordsPattern` is its compiled form. */
  _ttsBlockedWords = [];
  _ttsBlockedWordsPattern = null;
  _ttsRandomMode = false;
  _ttsPlaybackGapMs = 1000;
  _ttsRequirePrefix = false;
  _ttsCommandPrefix = "!";
  ttsLastFiredAt = 0;
  ttsUserCooldowns = new Map();
  ttsOverrideMap = new Map();
  /** Chat command state */
  chatCommandMap = new Map();
  chatCommandCooldowns = new Map();
  chatCommandUserCooldowns = new Map();
  shareUserCooldowns = new Map();
  /**
   * Pre-bucketed trigger indexes, rebuilt alongside the chat-command maps on every config change.
   * They replace the per-event `this.config.*.filter(...)` scans with O(1) reads while preserving
   * the original config-array ordering (gift lookups merge the giftId bucket with the wildcard list
   * by their recorded array index, exactly as a single `.filter()` over the array would yield).
   */
  giftMappingIndex = emptyGiftIndex();
  likeMappings = [];
  followerMappings = [];
  subscribeMappings = [];
  shareMappings = [];
  giftSoundboardIndex = emptyGiftIndex();
  /** Soundboard keys for any gift by coin value (support #124; soundboard-coin-tiers.ts). */
  coinTierSoundboardMappings = [];
  likeSoundboardMappings = [];
  followerSoundboardMappings = [];
  shareSoundboardMappings = [];
  giftJumpscareIndex = emptyGiftIndex();
  likeJumpscareMappings = [];
  followerJumpscareMappings = [];
  shareJumpscareMappings = [];
  giftWebhookIndex = emptyGiftIndex();
  followerWebhookMappings = [];
  shareWebhookMappings = [];
  /** O(1) id lookups, rebuilt alongside the trigger indexes (replace `commands/audioUploads.find`). */
  commandsById = new Map();
  /** Code fallback for Lucky entries: command ids differ per environment, the code is durable. */
  commandsByCode = new Map();
  audioUploadsById = new Map();
  /**
   * Lucky trigger indexes per kind, rebuilt from `config.lucky` (enabled triggers on the session platform of
   * enabled, unlocked widgets), ordered most specific first, then by the streamer's sortOrder. One event
   * counts once per kind: the lanes take the single winning trigger (Decision (g)).
   */
  luckyGiftIndex = {
    wheel: emptyGiftIndex(),
    cards: emptyGiftIndex(),
  };
  luckyTriggerLists = {
    wheel: emptyLuckyTriggerLists(),
    cards: emptyLuckyTriggerLists(),
  };
  luckyChatCommandMap = { wheel: new Map(), cards: new Map() };
  luckyActiveTriggerIds = new Set();
  /** Lucky trigger cooldowns: trigger id → last play, and trigger id → viewer → last play. */
  luckyCooldowns = new Map();
  luckyUserCooldowns = new Map();
  /** Gift units per viewer per trigger toward the next play (`${senderKey}:${trigger id}`); remainders carry. */
  luckyGiftAccumulator = new Map();
  /** Likes per viewer per trigger toward the next play (`${likerId}:lucky:${trigger id}`). */
  luckyLikeAccumulator = new Map();
  /** Feature-only mode (no game) logs that Lucky plays need a game once per session. */
  luckyFeatureOnlyLogged = false;
  /** Re-fetches the live Lucky config (set by the IPC layer); called after a policy refusal. */
  luckyRefreshHandler = null;
  /** The live-config fetch failed: this session has no Lucky config (every lane off) while the loader retries. */
  luckyConfigUnavailable = false;
  _normalizeNicknames = true;
  _stripEmoji = true;
  _sessionId = null;
  _modAuthState = "n/a";
  _modAuth = null;
  /** Legacy per-frame gift analytics hook (flag `gifts.events-reporting` OFF). */
  _onGift = null;
  _giftReportSink = null;
  /** Rate limit for the "gift_events path unavailable" warning (once per connection). */
  giftReportUnavailableWarned = false;
  /** Folds per-frame gift deltas into one analytics record per completed combo (never affects dispatch). */
  giftReports = new GiftReportAggregator((record) => this._giftReportSink?.(record));
  /**
   * The app-wide Lucky orchestrator: the one serialization point for live, Play now and test plays. It reads
   * this session's game, commands and Lucky config, and fires through `executeMapping` (live) or the manual
   * send helper (test). `getLuckyOrchestrator()` returns the singleton manager's instance.
   */
  lucky = new LuckyOrchestrator({
    now: () => Date.now(),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (timer) => clearTimeout(timer),
    randomInt: (maxExclusive) => randomInt(maxExclusive),
    newPlayId: () => randomUUID(),
    isFlagOn: () => isEnabled("lucky.widgets"),
    getActiveGameId: () => this.activeGameId,
    getLiveCatalog: () => {
      const gameId = this.activeGameId;
      return gameId
        ? { gameId, engine: this.config?.engine ?? null, byId: this.commandsById, byCode: this.commandsByCode }
        : null;
    },
    getWidget: (kind) => this.luckyWidget(kind),
    getProfile: (kind, gameId) => this.luckyProfile(kind, gameId),
    isTriggerActive: (_kind, triggerId) => this.luckyActiveTriggerIds.has(triggerId),
    repetitionStaggerMs: (engine) => getRecurrenceStaggerMs(engine),
    text: luckyText,
    postPlay: (kind, message) => {
      if (message.manual) sendToMainWindow(IpcChannels.LUCKY_MANUAL_PLAY, { kind, message });
      return post(`/api/lucky-widgets/${kind}/play`, message, {
        timeoutMs: LUCKY_PLAY_POST_TIMEOUT_MS,
      });
    },
    postCancel: (kind, playId) => {
      post(`/api/lucky-widgets/${kind}/cancel`, { playId }).catch(() => {});
    },
    fire: (request, onResult) =>
      request.mode === "test" ? this.fireLuckyTest(request, onResult) : this.fireLuckyRepetition(request, onResult),
    log: (level, message, meta) => log(level, message, meta),
    eventLog: (trigger, label) =>
      this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, { trigger, label, timestamp: Date.now() }),
    pushQueueState: (state) => this.sendToRenderer(IpcChannels.LUCKY_QUEUE_STATE, state),
    notify: (notice) => this.sendToRenderer(IpcChannels.LUCKY_NOTICE, notice),
    onPolicyRefusal: (kind, reason) => this.markLuckyRefused(kind, reason),
    isConfigUnavailable: () => this.luckyConfigUnavailable && this.state !== "disconnected",
  });
  get modAuthState() {
    return this._modAuthState;
  }
  set modAuthState(value) {
    this._modAuthState = value;
    if (value === "ok") this.lucky.noteModHealthy();
  }
  get currentState() {
    return this.state;
  }
  get enabled() {
    return this.soundboardEnabled;
  }
  set enabled(value) {
    this.soundboardEnabled = value;
  }
  get jumpscareEnabled() {
    return this._jumpscareEnabled;
  }
  set jumpscareEnabled(value) {
    this._jumpscareEnabled = value;
  }
  get webhookEnabled() {
    return this._webhookEnabled;
  }
  set webhookEnabled(value) {
    this._webhookEnabled = value;
  }
  get ttsEnabled() {
    return this._ttsEnabled;
  }
  set ttsEnabled(value) {
    this._ttsEnabled = value;
  }
  get ttsVoice() {
    return this._ttsVoice;
  }
  set ttsVoice(value) {
    this._ttsVoice = value;
  }
  get ttsVoiceLocked() {
    return this._ttsVoiceLocked;
  }
  set ttsVoiceLocked(value) {
    this._ttsVoiceLocked = value;
  }
  get ttsEffectiveVoice() {
    return this._ttsEffectiveVoice;
  }
  set ttsEffectiveVoice(value) {
    this._ttsEffectiveVoice = value || DEFAULT_TTS_VOICE_ID;
  }
  get ttsMinMessageLength() {
    return this._ttsMinMessageLength;
  }
  set ttsMinMessageLength(value) {
    this._ttsMinMessageLength = Math.max(0, Math.round(value));
  }
  get ttsVolume() {
    return this._ttsVolume;
  }
  set ttsVolume(value) {
    this._ttsVolume = Math.max(0, Math.min(1, value));
  }
  get ttsAllowedUsers() {
    return this._ttsAllowedUsers;
  }
  set ttsAllowedUsers(value) {
    this._ttsAllowedUsers = value;
  }
  /** Lowest TikTok fan-club level read while `ttsAllowedUsers` is "fan_club" (1 = any member). */
  get ttsFanClubMinLevel() {
    return this._ttsFanClubMinLevel;
  }
  set ttsFanClubMinLevel(value) {
    this._ttsFanClubMinLevel = clampFanClubLevel(value);
  }
  get ttsLanguage() {
    return this._ttsLanguage;
  }
  set ttsLanguage(value) {
    this._ttsLanguage = value;
  }
  get ttsUserCooldownMs() {
    return this._ttsUserCooldownMs;
  }
  set ttsUserCooldownMs(value) {
    this._ttsUserCooldownMs = Math.max(0, Math.round(value));
  }
  get ttsMaxCommentLength() {
    return this._ttsMaxCommentLength;
  }
  set ttsMaxCommentLength(value) {
    this._ttsMaxCommentLength = Math.max(1, Math.round(value));
  }
  get ttsAllowModerators() {
    return this._ttsAllowModerators;
  }
  set ttsAllowModerators(value) {
    this._ttsAllowModerators = value;
  }
  get ttsBlockLetterSpam() {
    return this._ttsBlockLetterSpam;
  }
  set ttsBlockLetterSpam(value) {
    this._ttsBlockLetterSpam = value;
  }
  get ttsBlockMentions() {
    return this._ttsBlockMentions;
  }
  set ttsBlockMentions(value) {
    this._ttsBlockMentions = value;
  }
  get ttsBlockedWords() {
    return [...this._ttsBlockedWords];
  }
  set ttsBlockedWords(value) {
    this._ttsBlockedWords = parseBlockedWords(serializeBlockedWords(value));
    this._ttsBlockedWordsPattern = compileBlockedWords(this._ttsBlockedWords);
  }
  get ttsRandomMode() {
    return this._ttsRandomMode;
  }
  set ttsRandomMode(value) {
    this._ttsRandomMode = value;
  }
  get ttsPlaybackGapMs() {
    return this._ttsPlaybackGapMs;
  }
  set ttsPlaybackGapMs(value) {
    this._ttsPlaybackGapMs = Math.max(0, Math.round(value));
  }
  get ttsRequirePrefix() {
    return this._ttsRequirePrefix;
  }
  set ttsRequirePrefix(value) {
    this._ttsRequirePrefix = value;
  }
  get ttsCommandPrefix() {
    return this._ttsCommandPrefix;
  }
  set ttsCommandPrefix(value) {
    const trimmed = value.trim();
    if (trimmed.length > 0 && trimmed.length <= 3 && !/\s/.test(trimmed)) {
      this._ttsCommandPrefix = trimmed;
    }
  }
  get normalizeNicknames() {
    return this._normalizeNicknames;
  }
  set normalizeNicknames(value) {
    this._normalizeNicknames = value;
  }
  get stripEmoji() {
    return this._stripEmoji;
  }
  set stripEmoji(value) {
    this._stripEmoji = value;
  }
  get sessionId() {
    return this._sessionId;
  }
  set sessionId(value) {
    this._sessionId = value;
  }
  /**
   * Receives one analytics record per COMPLETED gift (whole combo / atomic gift) for the
   * `gift_events` buffer. App-lifetime: deliberately not cleared by cleanup(), because disconnect
   * flushes still-open combos through it.
   */
  set giftReportSink(sink) {
    this._giftReportSink = sink;
  }
  set onGift(callback) {
    this._onGift = callback;
  }
  async connect(config) {
    const sessionId = this._sessionId;
    this.cleanup();
    this._sessionId = sessionId;
    this.earlyEndRetries = 0;
    this.config = {
      ...config,
      likeGoalBars: config.likeGoalBars ?? [],
      lucky: config.lucky ?? null,
      streamOverlays: config.streamOverlays ?? null,
    };
    if (this.streamOverlaysOn) {
      this.streamOverlays.setConfig(this.config.streamOverlays ?? null);
      this.applyStreamOverlays(
        this.streamOverlays.startStream({ gameId: config.gameId, countsLikes: this.capabilities.roomLikeTotal }),
      );
    }
    this.rebuildTtsOverrideMap();
    this.rebuildChatCommandMap();
    this.rebuildSoundboardChatCommandMap();
    this.rebuildChatCommandJumpscareMap();
    this.rebuildWebhookChatCommandMap();
    this.rebuildMappingTriggerIndexes();
    this.rebuildSoundboardTriggerIndexes();
    this.rebuildJumpscareTriggerIndexes();
    this.rebuildWebhookTriggerIndexes();
    this.rebuildLuckyTriggerIndexes();
    this.rebuildIdIndexes();
    const myConnectId = ++this.connectId;
    this.setState("connecting");
    try {
      await this.doConnect();
      if (this.connectId !== myConnectId) throw new Error("Connection was cancelled");
      getMuteWheelEngine().startSession(this.config?.platform ?? "tiktok");
    } catch (err) {
      if (this.connectId !== myConnectId) throw err;
      const reason = err?.message || "Failed to connect";
      this.emitConnectionEvent("error", reason);
      this.setState("disconnected", reason);
      throw err;
    }
  }
  disconnect(reason = "User disconnected") {
    this.connectId++;
    if (this.state !== "disconnected") {
      this.emitConnectionEvent("disconnect", reason);
    }
    this.cleanup();
    this.setState("disconnected", reason === "User disconnected" ? undefined : reason);
  }
  /** Hot-reload mappings, commands, audio, soundboard, jumpscares, webhooks, Lucky, or TTS overrides into the live config without reconnecting. */
  updateConfig(patch) {
    if (!this.config) return;
    const prevGameId = this.config.gameId;
    if (
      this.config.engine === "keyboard" &&
      this.config.gameId &&
      ((patch.gameId !== undefined && patch.gameId !== this.config.gameId) ||
        (patch.engine !== undefined && patch.engine !== this.config.engine))
    ) {
      getKeyboardDispatcher().clearQueueForGame(this.config.gameId);
      for (const handle of this.pendingDispatchTimers) clearTimeout(handle);
      this.pendingDispatchTimers.clear();
    }
    if (patch.gameId !== undefined && patch.gameId !== prevGameId) this.followedUsers.clear();
    if (patch.gameId !== undefined) this.config.gameId = patch.gameId;
    if (patch.engine !== undefined) this.config.engine = patch.engine;
    if (patch.gifts) this.config.gifts = patch.gifts;
    if (patch.aliases) this.config.aliases = patch.aliases;
    if (patch.mappings) {
      this.config.mappings = patch.mappings;
      this.rebuildChatCommandMap();
      this.rebuildMappingTriggerIndexes();
    }
    if (patch.streamOverlays !== undefined) {
      this.config.streamOverlays = patch.streamOverlays;
      const next = patch.streamOverlays;
      this.runStreamOverlays(() => this.streamOverlays.setConfig(next));
    }
    if (patch.likeGoalBars) {
      this.config.likeGoalBars = patch.likeGoalBars;
      this.reconcileLikeGoalBars();
    }
    if (patch.commands) {
      this.config.commands = patch.commands;
      this.rebuildIdIndexes();
    }
    if (patch.audioUploads) {
      this.config.audioUploads = patch.audioUploads;
      this.rebuildIdIndexes();
    }
    if (patch.soundboardMappings) {
      this.config.soundboardMappings = patch.soundboardMappings;
      this.rebuildSoundboardChatCommandMap();
      this.rebuildSoundboardTriggerIndexes();
    }
    if (patch.jumpscareMappings) {
      this.config.jumpscareMappings = patch.jumpscareMappings;
      this.rebuildChatCommandJumpscareMap();
      this.rebuildJumpscareTriggerIndexes();
    }
    if (patch.webhookMappings) {
      this.config.webhookMappings = patch.webhookMappings;
      this.rebuildWebhookChatCommandMap();
      this.rebuildWebhookTriggerIndexes();
    }
    if (patch.ttsUserOverrides) {
      this.config.ttsUserOverrides = patch.ttsUserOverrides;
      this.rebuildTtsOverrideMap();
    }
    if (patch.lucky !== undefined) {
      this.config.lucky = patch.lucky;
      this.rebuildLuckyTriggerIndexes();
    }
    if (patch.lucky !== undefined || patch.commands) this.lucky.onConfigChanged();
    if (patch.gameId !== undefined) {
      const gameId = this.config.gameId;
      this.runStreamOverlays(() => this.streamOverlays.setGame(gameId));
    }
    if (patch.gameId !== undefined || patch.engine !== undefined) {
      this.setState(this.state);
    }
    this.lucky.onGameSwitch(prevGameId, this.config.gameId);
  }
  rebuildTtsOverrideMap() {
    this.ttsOverrideMap.clear();
    if (!this.config) return;
    for (const o of this.config.ttsUserOverrides) {
      if (!o.enabled) continue;
      this.ttsOverrideMap.set(o.tiktokUsername.toLowerCase(), o);
    }
  }
  rebuildChatCommandMap() {
    this.chatCommandMap.clear();
    if (!this.config) return;
    const platform = this.config.platform ?? "tiktok";
    for (const m of this.config.mappings) {
      if (!m.enabled) continue;
      if (m.locked) continue;
      if ((m.platform ?? "tiktok") !== platform) continue;
      if (m.trigger !== "chat_command") continue;
      if (!m.chatCommand) continue;
      const key = m.chatCommand.trim().toLowerCase();
      if (!key) continue;
      const list = this.chatCommandMap.get(key) ?? [];
      list.push(m);
      this.chatCommandMap.set(key, list);
    }
  }
  rebuildSoundboardChatCommandMap() {
    this.soundboardChatCommandMap.clear();
    if (!this.config) return;
    const platform = this.config.platform ?? "tiktok";
    for (const m of this.config.soundboardMappings) {
      if (!m.enabled) continue;
      if (m.locked) continue;
      if ((m.platform ?? "tiktok") !== platform) continue;
      if (m.trigger !== "chat_command") continue;
      if (!m.chatCommand) continue;
      const key = m.chatCommand.trim().toLowerCase();
      if (!key) continue;
      const list = this.soundboardChatCommandMap.get(key) ?? [];
      list.push(m);
      this.soundboardChatCommandMap.set(key, list);
    }
  }
  rebuildChatCommandJumpscareMap() {
    this.chatCommandJumpscareMap.clear();
    if (!this.config) return;
    const platform = this.config.platform ?? "tiktok";
    for (const m of this.config.jumpscareMappings) {
      if (!m.enabled) continue;
      if (m.locked) continue;
      if ((m.platform ?? "tiktok") !== platform) continue;
      if (m.trigger !== "chat_command") continue;
      if (!m.chatCommand) continue;
      const key = m.chatCommand.trim().toLowerCase();
      if (!key) continue;
      const list = this.chatCommandJumpscareMap.get(key) ?? [];
      list.push(m);
      this.chatCommandJumpscareMap.set(key, list);
    }
  }
  rebuildWebhookChatCommandMap() {
    this.webhookChatCommandMap.clear();
    if (!this.config) return;
    const platform = this.config.platform ?? "tiktok";
    for (const m of this.config.webhookMappings) {
      if (!m.enabled) continue;
      if (m.locked) continue;
      if ((m.platform ?? "tiktok") !== platform) continue;
      if (m.trigger !== "chat_command") continue;
      if (!m.chatCommand) continue;
      const key = m.chatCommand.trim().toLowerCase();
      if (!key) continue;
      const list = this.webhookChatCommandMap.get(key) ?? [];
      list.push(m);
      this.webhookChatCommandMap.set(key, list);
    }
  }
  /** Rebuild the gift/like/follower/share indexes for game-command mappings (parallels chatCommandMap). */
  rebuildMappingTriggerIndexes() {
    if (!this.config) {
      this.giftMappingIndex = emptyGiftIndex();
      this.likeMappings = [];
      this.followerMappings = [];
      this.shareMappings = [];
      this.subscribeMappings = [];
      return;
    }
    const platform = this.config.platform ?? "tiktok";
    const mappings = this.config.mappings.filter((m) => (m.platform ?? "tiktok") === platform);
    this.giftMappingIndex = buildGiftIndex(mappings);
    this.likeMappings = buildTriggerList(mappings, "like");
    this.followerMappings = buildTriggerList(mappings, "follower");
    this.shareMappings = buildTriggerList(mappings, "share");
    this.subscribeMappings = buildTriggerList(mappings, "subscribe");
  }
  /** Rebuild the gift/like/follower/share indexes for soundboard mappings (parallels soundboardChatCommandMap). */
  rebuildSoundboardTriggerIndexes() {
    if (!this.config) {
      this.giftSoundboardIndex = emptyGiftIndex();
      this.coinTierSoundboardMappings = [];
      this.likeSoundboardMappings = [];
      this.followerSoundboardMappings = [];
      this.shareSoundboardMappings = [];
      return;
    }
    const platform = this.config.platform ?? "tiktok";
    const mappings = this.config.soundboardMappings.filter((m) => (m.platform ?? "tiktok") === platform);
    const hasAudio = (m) => Boolean(m.audioUploadId);
    this.giftSoundboardIndex = buildGiftIndex(mappings, hasAudio);
    this.coinTierSoundboardMappings = coinTierKeys(mappings);
    this.likeSoundboardMappings = buildTriggerList(mappings, "like", hasAudio);
    this.followerSoundboardMappings = buildTriggerList(mappings, "follower", hasAudio);
    this.shareSoundboardMappings = buildTriggerList(mappings, "share", hasAudio);
  }
  /** Rebuild the gift/like/follower/share indexes for jumpscare mappings (parallels chatCommandJumpscareMap). */
  rebuildJumpscareTriggerIndexes() {
    if (!this.config) {
      this.giftJumpscareIndex = emptyGiftIndex();
      this.likeJumpscareMappings = [];
      this.followerJumpscareMappings = [];
      this.shareJumpscareMappings = [];
      return;
    }
    const platform = this.config.platform ?? "tiktok";
    const mappings = this.config.jumpscareMappings.filter((m) => (m.platform ?? "tiktok") === platform);
    this.giftJumpscareIndex = buildGiftIndex(mappings);
    this.likeJumpscareMappings = buildTriggerList(mappings, "like");
    this.followerJumpscareMappings = buildTriggerList(mappings, "follower");
    this.shareJumpscareMappings = buildTriggerList(mappings, "share");
    if (mappings.some((m) => m.mediaUrl)) prewarmOverlayWindow();
  }
  /** Rebuild the gift/follower/share indexes for webhook mappings (parallels webhookChatCommandMap). */
  rebuildWebhookTriggerIndexes() {
    if (!this.config) {
      this.giftWebhookIndex = emptyGiftIndex();
      this.followerWebhookMappings = [];
      this.shareWebhookMappings = [];
      return;
    }
    const platform = this.config.platform ?? "tiktok";
    const mappings = this.config.webhookMappings.filter((m) => (m.platform ?? "tiktok") === platform);
    this.giftWebhookIndex = buildGiftIndex(mappings);
    this.followerWebhookMappings = buildTriggerList(mappings, "follower");
    this.shareWebhookMappings = buildTriggerList(mappings, "share");
  }
  /**
   * Rebuild the Lucky trigger indexes: the session platform's enabled triggers of each enabled, unlocked
   * widget, sorted by the streamer's order (lowest sortOrder first, unordered last, then config order) so
   * the first match in a bucket is the winning trigger.
   */
  rebuildLuckyTriggerIndexes() {
    this.luckyGiftIndex = { wheel: emptyGiftIndex(), cards: emptyGiftIndex() };
    this.luckyTriggerLists = { wheel: emptyLuckyTriggerLists(), cards: emptyLuckyTriggerLists() };
    this.luckyChatCommandMap = { wheel: new Map(), cards: new Map() };
    this.luckyActiveTriggerIds.clear();
    const lucky = this.config?.lucky;
    if (!this.config || !lucky) return;
    const platform = this.config.platform ?? "tiktok";
    for (const kind of LUCKY_KINDS) {
      const widget = lucky.widgets.find((w) => w.kind === kind);
      if (!widget?.enabled || widget.locked) continue;
      const triggers = lucky.triggers
        .map((trigger, index) => ({ trigger, index }))
        .filter(({ trigger }) => trigger.kind === kind && (trigger.platform ?? "tiktok") === platform)
        .sort(
          (a, b) =>
            (a.trigger.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.trigger.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
            a.index - b.index,
        )
        .map(({ trigger }) => trigger);
      this.luckyGiftIndex[kind] = buildGiftIndex(triggers);
      const lists = this.luckyTriggerLists[kind];
      for (const type of Object.keys(lists)) lists[type] = buildTriggerList(triggers, type);
      for (const trigger of triggers) {
        if (!trigger.enabled) continue;
        this.luckyActiveTriggerIds.add(trigger.id);
        if (trigger.trigger !== "chat_command" || !trigger.chatCommand) continue;
        const key = trigger.chatCommand.trim().toLowerCase();
        if (!key) continue;
        const list = this.luckyChatCommandMap[kind].get(key) ?? [];
        list.push(trigger);
        this.luckyChatCommandMap[kind].set(key, list);
      }
    }
  }
  /** Rebuild the command/audio id lookups (replace the linear `.find(...)` scans in execute*). */
  rebuildIdIndexes() {
    this.commandsById.clear();
    this.commandsByCode.clear();
    this.audioUploadsById.clear();
    if (!this.config) return;
    for (const c of this.config.commands) {
      this.commandsById.set(c.id, c);
      if (!this.commandsByCode.has(c.code)) this.commandsByCode.set(c.code, c);
    }
    for (const a of this.config.audioUploads) this.audioUploadsById.set(a.id, a);
  }
  /** Returns the gameId of the current live session, or null if not connected. */
  get activeGameId() {
    return this.config && this.state !== "disconnected" ? this.config.gameId : null;
  }
  /**
   * Apply a functional patch to the current mappings array. Used by IPC handlers
   * when a mapping is created, updated, or deleted so the live manager reflects
   * the change immediately without relying on an async re-fetch.
   */
  patchMappings(patchFn) {
    if (!this.config) return;
    this.config.mappings = patchFn([...this.config.mappings]);
    this.rebuildChatCommandMap();
    this.rebuildMappingTriggerIndexes();
  }
  /**
   * HMAC credentials for the game the mod is currently initialised against —
   * used by ad-hoc command senders (e.g. the renderer's "fire this mapping"
   * play button) so they can sign envelopes against an HMAC-enabled mod.
   * Populated by both the live-connect flow (via sessions/start) and the
   * standalone mod-init path (via /api/games/:gameId/mod-init), so the
   * credentials persist across live-session boundaries.
   */
  get modToken() {
    return this._modAuth?.modToken;
  }
  get actionMap() {
    return this._modAuth?.actionMap;
  }
  /** Game that the current mod credentials are scoped to, if any. */
  get modAuthGameId() {
    return this._modAuth?.gameId ?? null;
  }
  /** TikTok username of the active live connection (null when not connected). */
  get connectedUsername() {
    return this.config?.username ?? null;
  }
  get currentPlatform() {
    return this.config?.platform ?? "tiktok";
  }
  /**
   * Store (or clear) mod credentials for a game. Called by both the live-connect
   * flow (after /api/sessions/start) and the standalone mod-init IPC path.
   * Pass null to clear.
   */
  setModAuth(modAuth) {
    this._modAuth = modAuth;
  }
  // ─── Lucky Wheel / Lucky Cards ─────────────────────────────────────────────
  /** The live session's Lucky config; null when not live (manual plays carry their own snapshot then). */
  get liveLucky() {
    return this.state === "disconnected" ? null : (this.config?.lucky ?? null);
  }
  luckyWidget(kind) {
    return this.liveLucky?.widgets.find((widget) => widget.kind === kind) ?? null;
  }
  luckyProfile(kind, gameId) {
    return this.liveLucky?.profiles.find((profile) => profile.kind === kind && profile.gameId === gameId) ?? null;
  }
  /** The live Lucky config, for Play now (null when not live). */
  get luckyConfig() {
    return this.liveLucky;
  }
  /** Re-fetches `/api/lucky-widgets/live-config` (wired by the IPC layer). */
  set luckyRefresh(handler) {
    this.luckyRefreshHandler = handler;
  }
  /**
   * The live-config loader's status (lucky-ipc.ts): true while this session has no Lucky config because the
   * fetch failed and is being retried. Every kind's queue state reports it (`configUnavailable`), so the
   * readiness strip and the dashboard never show Lucky as ready while every lane is off.
   */
  setLuckyConfigUnavailable(unavailable) {
    this.luckyConfigUnavailable = unavailable;
    this.lucky.refreshQueueState();
  }
  /**
   * The streamer's per-kind toggle, applied locally the moment it changes (the refresh that follows only
   * confirms it). Turning a kind off drops the viewers' plays (queue, instant backlog, play on stage); the
   * streamer's own Play now / test plays are allowed while off and carry on.
   */
  setLuckyEnabled(kind, enabled) {
    this.patchLuckyWidget(kind, { enabled });
    if (!enabled) this.lucky.disable(kind);
  }
  /** A `LOCKED` / `DISABLED` play response is authoritative: mark the widget locally, then refresh. */
  markLuckyRefused(kind, reason) {
    this.patchLuckyWidget(kind, reason === "LOCKED" ? { locked: true } : { enabled: false });
    this.luckyRefreshHandler?.();
  }
  patchLuckyWidget(kind, patch) {
    const lucky = this.config?.lucky;
    if (!this.config || !lucky) return;
    this.config.lucky = {
      ...lucky,
      widgets: lucky.widgets.map((widget) => (widget.kind === kind ? { ...widget, ...patch } : widget)),
    };
    this.rebuildLuckyTriggerIndexes();
  }
  async doConnect() {
    if (!this.config) return;
    const attemptId = this.connectId;
    const connector = await createLiveConnector(this.config.platform ?? "tiktok", {
      handle: this.config.username,
      sessionId: this._sessionId,
    });
    if (this.connectId !== attemptId) {
      connector.disconnect();
      throw new Error("Connection was cancelled");
    }
    this.connector = connector;
    if (this.reconnectAttempts === 0) {
      this.soundboardStreakFired.clear();
      this.jumpscareStreakFired.clear();
      this.likeAccumulator.clear();
      this.likeJumpscareAccumulator.clear();
      this.resetTopContributors();
      this.latestTotalLikeCount = 0;
      this.likeGoalSeeded = false;
      this.likeGoalBarStates.clear();
    }
    this.reconcileLikeGoalBars();
    this.startLikeGoalSampler();
    this.runStreamOverlays(() => this.streamOverlays.resync({ countsLikes: this.capabilities.roomLikeTotal }));
    connector.on("gift", (payload) => {
      this.handleGift(payload);
    });
    connector.on("follow", (payload) => {
      this.handleFollow(payload);
    });
    connector.on("subscribe", (payload) => {
      this.handleSubscribe(payload);
    });
    connector.on("share", (payload) => {
      this.handleShare(payload);
    });
    connector.on("like", (payload) => {
      this.handleLike(payload);
    });
    connector.on("chat", (payload) => {
      this.handleChat(payload);
    });
    connector.on("end", (info) => {
      if (info?.retryable && this.earlyEndRetries < MAX_EARLY_END_RETRIES) {
        this.earlyEndRetries += 1;
        log("info", "Live: Early stream end; reconnecting the same session", {
          sessionId: this._sessionId,
          retry: this.earlyEndRetries,
        });
        this.attemptReconnect();
        return;
      }
      log("info", "Live: Stream ended");
      this.disconnect("Stream ended");
    });
    connector.on("fatal", (message) => {
      log("error", "Live: Provider rejected connection", { message });
      this.emitConnectionEvent("error", message);
      this.disconnect(message);
    });
    connector.on("dropped", () => {
      log("info", "Live: Disconnected");
      if (this.state === "connected") {
        this.emitConnectionEvent("disconnect", "Connection dropped");
        this.attemptReconnect();
      }
    });
    connector.on("error", (err) => {
      log("error", "Live: Connection error", { error: err.message });
      this.emitConnectionEvent("error", err.message);
    });
    try {
      await connector.connect();
      if (this.connectId !== attemptId || this.connector !== connector) throw new Error("Connection was cancelled");
      const wasReconnect = this.reconnectAttempts > 0;
      this.reconnectPolicy = connector.reconnectPolicy ?? this.reconnectPolicy;
      if (wasReconnect)
        log("info", "Live: Reconnected", {
          sessionId: this._sessionId,
          attempts: this.reconnectAttempts,
          recoveryMs: this.reconnectStartedAt === null ? null : Date.now() - this.reconnectStartedAt,
        });
      this.reconnectAttempts = 0;
      this.reconnectStartedAt = null;
      this.startCleanupTimer();
      if (!wasReconnect) this.markStreamStarted();
      this.setState("connected");
      this.emitConnectionEvent(wasReconnect ? "reconnect" : "connect");
    } catch (err) {
      if (this.connectId === attemptId) this.reconnectPolicy = connector.reconnectPolicy ?? this.reconnectPolicy;
      throw new Error(connector.classifyError(err), { cause: err });
    }
  }
  attemptReconnect() {
    if (this.state === "disconnected") return;
    this.reconnectStartedAt ??= Date.now();
    const elapsedMs = Date.now() - this.reconnectStartedAt;
    const policy = this.reconnectPolicy;
    if (
      this.reconnectAttempts >= policy.maxAttempts ||
      (policy.maxElapsedMs !== undefined && elapsedMs >= policy.maxElapsedMs)
    ) {
      const message = `Connection lost after ${this.reconnectAttempts} reconnect attempts`;
      log("warn", "Live: Reconnect exhausted", {
        sessionId: this._sessionId,
        attempts: this.reconnectAttempts,
        elapsedMs,
      });
      this.emitConnectionEvent("error", message);
      this.cleanup();
      this.setState("disconnected", message);
      return;
    }
    this.setState("reconnecting", `Reconnecting (${this.reconnectAttempts + 1}/${policy.maxAttempts})...`);
    this.reconnectAttempts++;
    if (this.connector) {
      try {
        this.connector.disconnect();
      } catch {}
      this.connector = null;
    }
    const delay =
      policy.delaysMs[Math.min(this.reconnectAttempts - 1, policy.delaysMs.length - 1)] +
      (policy.jitterMs ? Math.floor(Math.random() * policy.jitterMs) : 0);
    log("info", "Live: Reconnect scheduled", {
      sessionId: this._sessionId,
      attempt: this.reconnectAttempts,
      delayMs: delay,
      elapsedMs,
    });
    const attemptId = this.connectId;
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      if (this.connectId !== attemptId || this.state === "disconnected") return;
      try {
        await this.doConnect();
      } catch {
        if (this.connectId === attemptId) {
          log("warn", "Live: Reconnect attempt failed", {
            sessionId: this._sessionId,
            attempt: this.reconnectAttempts,
          });
          this.attemptReconnect();
        }
      }
    }, delay);
  }
  handleGift(payload) {
    if (!this.config) return;
    const event = this.normalizeGiftEvent(payload);
    const matchingMappings = matchGiftIndex(this.giftMappingIndex, event.canonicalGiftId);
    if (DEBUG_TIKTOK_EVENTS) {
      log("info", "Live: handleGift", {
        giftId: event.giftId,
        canonicalGiftId: event.canonicalGiftId,
        giftName: event.giftName,
        newUnits: event.newUnits,
        isCleanupOnly: event.isCleanupOnly,
        hasMultipleUnits: event.hasMultipleUnits,
        repeatCount: event.repeatCount,
        matchingMappings: matchingMappings.length,
      });
    }
    const reportedToGiftEvents = this.routeGiftReport(event);
    if (event.isCleanupOnly) {
      this.cleanupStreakKeys(this.soundboardStreakFired, `sb-${event.senderKey}-${event.canonicalGiftId}-`);
      this.cleanupStreakKeys(this.jumpscareStreakFired, `js-${event.senderKey}-${event.canonicalGiftId}-`);
      return;
    }
    if (event.newUnits > 0) {
      const platform = this.config.platform ?? "tiktok";
      emitDomainEvent(domainEvent({ kind: "gift.received", platform, units: event.newUnits }));
      const live = this.liveMappingCount(matchingMappings);
      if (live > 0) {
        emitDomainEvent(domainEvent({ kind: "mapping.resolved", platform, mappings: live }));
      } else {
        const reason =
          matchingMappings.length > 0
            ? this.classifyDeadCommandMappings(matchingMappings)
            : classifyUnresolvedGift(this.giftMappingCandidates(event.canonicalGiftId));
        emitDomainEvent(domainEvent({ kind: "mapping.unresolved", platform, reason }));
      }
    }
    this.recordGiftStats(event);
    if (event.newUnits > 0) {
      const logEntry = {
        trigger: "gift",
        label: this.getGiftLabel(event),
        timestamp: Date.now(),
        ...(event.activityKey ? { coalesceKey: event.activityKey } : {}),
      };
      this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, logEntry);
      if (!reportedToGiftEvents && this._onGift) {
        this._onGift(event.giftName, event.gifterName, event.canonicalGiftId);
      }
    }
    for (const mapping of matchingMappings) {
      const recurrence = mapping.recurrence || 1;
      let seq = 0;
      for (let triggerIndex = 0; triggerIndex < event.newUnits; triggerIndex++) {
        for (let repeatIndex = 0; repeatIndex < recurrence; repeatIndex++) {
          const stagger = seq * getRecurrenceStaggerMs(this.config?.engine);
          const skipAudio =
            repeatIndex > 0 ||
            (event.hasMultipleUnits && !mapping.repeatSoundOnCombo && (!event.isFirstUnit || triggerIndex > 0));
          if (stagger > 0) {
            this.scheduleDispatch(
              () =>
                this.executeMapping(mapping, this.getGiftLabel(event), event.sender, {
                  skipAudio,
                  skipLog: true,
                }),
              stagger,
            );
          } else {
            this.executeMapping(mapping, this.getGiftLabel(event), event.sender, {
              skipAudio,
              skipLog: true,
            });
          }
          seq++;
        }
      }
    }
    this.executeSoundboard(event);
    this.executeJumpscare(event);
    this.executeGiftWebhooks(event);
    this.enqueueLuckyGift(event);
    this.feedMuteWheelGift(event);
    this.trackTopGifter(event);
    this.runStreamOverlays(() => this.streamOverlays.onGift(streamOverlayGift(event)));
    if (event.endsStreak) {
      this.cleanupStreakKeys(this.soundboardStreakFired, `sb-${event.senderKey}-${event.canonicalGiftId}-`);
      this.cleanupStreakKeys(this.jumpscareStreakFired, `js-${event.senderKey}-${event.canonicalGiftId}-`);
    }
  }
  /**
   * Which gift-analytics ledger this frame belongs to. `gifts.events-reporting` is read per frame at
   * this decision point (never cached), so an admin flip applies to the next gift without a restart.
   * A frame whose combo is already being aggregated stays on the gift_events path even if the flag
   * has since turned OFF, so that combo is still reported whole. After an OFF→ON flip mid-combo, the
   * units already posted per-frame stay in session_events and only the later units start a
   * gift_events record — every unit lands in exactly one ledger, never both.
   * Returns true when the frame went to gift_events (so the legacy post must be skipped). If the
   * gift_events path can't record (no session id / no sink), the legacy post is the fallback —
   * except for a frame of an already-open gift_events combo, whose earlier units are in gift_events
   * (falling back there would count the combo in both ledgers).
   */
  routeGiftReport(event) {
    const continuesOpenCombo = this.giftReports.isOpen(event.activityKey);
    if (!continuesOpenCombo && !isEnabled("gifts.events-reporting")) return false;
    const recorded = this.observeGiftReport(event);
    return recorded || continuesOpenCombo;
  }
  /** Feed one frame to the aggregator. Returns false when it could not be recorded. */
  observeGiftReport(event) {
    const sessionId2 = this._sessionId;
    if (!sessionId2 || !this._giftReportSink) {
      if (!this.giftReportUnavailableWarned) {
        this.giftReportUnavailableWarned = true;
        log("warn", "Live: gift_events reporting unavailable, using legacy gift post", {
          hasSessionId: Boolean(sessionId2),
          hasSink: Boolean(this._giftReportSink),
        });
      }
      return false;
    }
    try {
      const hasValue = event.value.amount > 0 && event.value.unit !== "none";
      const user = event.user;
      this.giftReports.observe({
        sessionId: sessionId2,
        platform: this.config?.platform ?? "tiktok",
        platformGiftId: event.giftId,
        giftId: event.canonicalGiftId,
        giftName: event.reportGiftName,
        newUnits: event.newUnits,
        endsStreak: event.endsStreak,
        activityKey: event.activityKey,
        streakKey: `${event.senderKey}-${event.canonicalGiftId}`,
        atomic: event.catalogAtomic,
        value: hasValue ? { amount: event.value.amount, unit: event.value.unit } : null,
        sender: user
          ? {
              platformId: blankToNull(user.id),
              handle: blankToNull(user.handle),
              displayName: blankToNull(user.displayName),
            }
          : null,
      });
      return true;
    } catch (err) {
      log("warn", "Live: gift report aggregation failed", { error: err instanceof Error ? err.message : String(err) });
      return false;
    }
  }
  /** The current stream's running totals (zeros before the first connect). */
  get sessionStats() {
    return this.stats;
  }
  /**
   * The stream totals shown in the Quiet Launcher's top bar are counted and pushed for every stream. (Once a flag:
   * the classic UI did no extra work per event. The desktop no longer reads `desktop.quiet-launcher`.)
   */
  get statsOn() {
    return true;
  }
  /** Apply a change to the stream totals and schedule one push to the renderer (at most once a second). */
  bumpStats(change) {
    if (!this.statsOn) return;
    change(this.stats);
    if (this.statsPushTimer) return;
    this.statsPushTimer = setTimeout(() => {
      this.statsPushTimer = null;
      this.sendToRenderer(IpcChannels.LIVE_STATS, this.stats);
    }, STATS_PUSH_INTERVAL_MS);
  }
  /** Zero the stream totals (a fresh connect or a disconnect) and tell the renderer straight away. */
  resetStats() {
    if (this.statsPushTimer) clearTimeout(this.statsPushTimer);
    this.statsPushTimer = null;
    this.stats = emptyLiveSessionStats(this.capabilities.giftValueUnit);
    this.statsGifterTotals.clear();
    this.statsLikerTotals.clear();
    this.statsSharerTotals.clear();
    if (this.statsOn) this.sendToRenderer(IpcChannels.LIVE_STATS, this.stats);
  }
  /**
   * Stamp the stream start on a fresh connect, pushed at once so the status line's timer starts with it. The value
   * unit is set here too: the stats were reset before this connect's config and connector existed.
   */
  markStreamStarted() {
    if (!this.statsOn) return;
    this.stats.startedAt = Date.now();
    this.stats.giftValueUnit = this.capabilities.giftValueUnit;
    this.sendToRenderer(IpcChannels.LIVE_STATS, this.stats);
  }
  /**
   * Count a gift frame's NEW units (exactly-once, combo-safe) toward the stream totals. Only value in the platform's
   * own unit is summed (diamonds on TikTok, bits on Twitch…): platforms mix units (a Twitch gifted sub is a
   * zero-value "currency" gift), and adding them up would mislabel the total. Viewers without an identity are
   * counted but never ranked, so anonymous gifts don't merge into one "Unknown" top gifter.
   */
  recordGiftStats(event) {
    if (!this.statsOn || event.newUnits <= 0) return;
    const unit = this.capabilities.giftValueUnit;
    const value = event.value.unit === unit ? Math.max(0, event.value.amount) * event.newUnits : 0;
    if (value > 0 && event.senderKey !== "Unknown") {
      const previous = this.statsGifterTotals.get(event.senderKey);
      this.statsGifterTotals.set(event.senderKey, {
        nickname: event.sender.nickname,
        value: (previous?.value ?? 0) + value,
        avatar: event.sender.userPicture || previous?.avatar || null,
      });
    }
    this.bumpStats((stats) => {
      stats.gifts += event.newUnits;
      stats.giftValue += value;
      stats.giftValueUnit = unit;
      stats.topGifters = topStatsEntries(this.statsGifterTotals);
    });
  }
  /**
   * Add `amount` to one viewer's running total in a top-N stats table (likers / sharers), keyed and named exactly
   * like the top gifters list. Viewers without an identity are never ranked. Returns whether the table changed.
   */
  addStatsTotal(totals, user, amount) {
    if (!this.statsOn || !(amount > 0)) return false;
    const senderKey = statsSenderKey(user);
    if (senderKey === "Unknown") return false;
    const previous = totals.get(senderKey);
    totals.set(senderKey, {
      nickname: senderFromUser(user).nickname,
      value: (previous?.value ?? 0) + amount,
      avatar: user?.avatar || previous?.avatar || null,
    });
    return true;
  }
  /** Count one game event actually sent to the mod (or the keyboard queue) toward the stream totals. */
  countEventFired() {
    this.bumpStats((stats) => {
      stats.eventsFired += 1;
    });
  }
  // ─── Overlays v2 (the Quiet Launcher's Overlays: one overlay = one OBS link) ─────────────
  /**
   * Whether the Overlays v2 live engine runs: always, now that the desktop no longer reads `desktop.quiet-launcher`
   * (it used to be the engine's switch). The classic overlay system (`classicOverlaysOn`) still runs beside it for
   * OBS sources on the classic pages until the compatibility window closes; neither runs the other's dispatch.
   */
  get streamOverlaysOn() {
    return true;
  }
  /**
   * Whether the classic overlay system runs (the classic Overlays page's like bars, Top Gifter / Top Liker and
   * follower alerts, posted to the `/api/overlay-*` routes): in **both** shells for as long as the API serves the
   * classic `/overlay/<id>` pages (until 2026-11-21, docs/overlays-classic-shell-restore.md). The Quiet Launcher
   * rollout on 2026-10-31 switched this off for every flagged user while their OBS sources still showed the classic
   * pages, so the pages froze mid-stream ("gifts come in, nothing shows up"; `/api/overlay-top-liker` posts fell from
   * ~300k/day to ~47k/day). Only a user who built a v2 like goal *and* kept a classic `like_goal` element can fire a
   * goal twice during the window; that is the lesser harm. Goes away with the compat removal.
   */
  get classicOverlaysOn() {
    return true;
  }
  /** Feed the engine and act on its output, only with the flag on. */
  runStreamOverlays(step) {
    if (!this.streamOverlaysOn) return;
    this.applyStreamOverlays(step());
  }
  /** The persisted per-day carry-over for "Keep for the day" tops (set on the first flag-on load, from userData). */
  setStreamOverlayDayStore(store) {
    this.streamOverlays.setDayStore(store);
  }
  /** The renderer's snapshot of the overlays' live state. */
  streamOverlaysSnapshot() {
    return this.config && this.streamOverlaysOn ? this.streamOverlays.snapshot() : EMPTY_STREAM_OVERLAYS_LIVE;
  }
  /** Act on the engine's output: push progress to the OBS pages, run the goals' events, update the renderer. */
  applyStreamOverlays(output) {
    if (output.progress.length > 0) {
      const ids = output.progress.map((item) => item.overlayId);
      post("/api/stream-overlays/progress", { items: output.progress })
        .then((result) => {
          if (!result.ok) this.streamOverlays.markUnsent(ids);
        })
        .catch(() => this.streamOverlays.markUnsent(ids));
    }
    for (const fire of output.fires) this.fireStreamOverlayEvent(fire);
    if (output.snapshotChanged) this.sendToRenderer(IpcChannels.STREAM_OVERLAYS_LIVE, this.streamOverlays.snapshot());
  }
  /**
   * Run a like goal's game event through `executeMapping`, the same path gift events take (engine dispatch, the
   * keyboard queue, telemetry), as a synthetic `like` mapping attributed to "Likes goal". Only for the live game, and
   * the command must resolve in the live game's commands (by id, then by code: a re-reflect changes ids).
   */
  fireStreamOverlayEvent(fire) {
    const config = this.config;
    if (!config?.gameId || !config.engine || fire.gameId !== config.gameId) return;
    const command =
      config.commands.find((c) => c.id === fire.event.commandId) ??
      config.commands.find((c) => c.code === fire.event.commandCode);
    if (!command) {
      log("warn", "Overlays: a like goal's event is not in the live game's commands, skipped", {
        overlayId: fire.overlayId,
        commandCode: fire.event.commandCode,
      });
      return;
    }
    const synthetic = {
      id: `stream_overlay:${fire.overlayId}`,
      userId: "likes_goal",
      gameId: config.gameId,
      trigger: "like",
      giftId: null,
      commandId: command.id,
      keyboardKeys: null,
      keyboardDurationMs: null,
      commandParams: JSON.stringify(fire.event.commandParams ?? {}),
      audioUploadId: null,
      volume: 1,
      likesRequired: 1,
      recurrence: 1,
      delayMs: 0,
      repeatSoundOnCombo: false,
      chatCommand: null,
      cooldownMs: 0,
      userCooldownMs: 0,
      priority: 50,
      subscribersOnly: false,
      enabled: true,
      createdAt: "",
      updatedAt: "",
    };
    const sender = { nickname: "Likes goal", username: "likes_goal", userPicture: null };
    const runs = Math.max(1, fire.count) * Math.max(1, Math.min(10, fire.event.times));
    const step = getRecurrenceStaggerMs(config.engine);
    for (let i = 0; i < runs; i++) {
      const run = () => this.executeMapping(synthetic, "Likes goal reached", sender, { skipAudio: i > 0 });
      if (i > 0 && step > 0) this.scheduleDispatch(run, i * step);
      else run();
    }
  }
  /**
   * Top Gifter = the single biggest gift (by value) seen this session. Using the max
   * (rather than a running sum) is combo-safe: repeated streak frames for the same gift carry the
   * same value and so never exceed the recorded max, avoiding double-triggers.
   */
  trackTopGifter(event) {
    if (!this.classicOverlaysOn) return;
    const value = event.value.amount;
    if (value <= 0) return;
    if (this.topGifter && value <= this.topGifter.value) return;
    this.topGifter = {
      value,
      nickname: event.sender.nickname,
      avatarUrl: event.sender.userPicture,
      giftImageUrl: event.giftImageUrl,
      giftName: event.giftName,
      unit: event.value.unit,
    };
    const record = this.topGifter;
    post("/api/overlay-top-gifter", {
      nickname: record.nickname,
      avatarUrl: record.avatarUrl,
      giftImageUrl: record.giftImageUrl,
      giftName: record.giftName,
      value: record.value,
      unit: record.unit,
    }).catch(() => {});
  }
  handleFollow(payload) {
    if (!this.config) return;
    const userId = payload.user?.id ?? payload.user?.handle ?? "unknown";
    const followerName = payload.user?.handle ?? payload.user?.displayName ?? "Unknown";
    const sender = senderFromUser(payload.user);
    const firstSeenAt = this.followedUsers.get(userId);
    log("info", "Live: Follow received", {
      viewerId: userId,
      viewerHandle: payload.user?.handle ?? null,
      outcome: firstSeenAt === undefined ? "fired" : "duplicate",
      firstSeenAgoMs: firstSeenAt === undefined ? null : Date.now() - firstSeenAt,
      followerMappings: this.followerMappings.length,
      followerJumpscares: this._jumpscareEnabled ? this.followerJumpscareMappings.length : 0,
    });
    if (firstSeenAt !== undefined) {
      this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, {
        trigger: "follower",
        label: `${followerName} followed again (only a viewer's first follow each hour fires)`,
        timestamp: Date.now(),
      });
      return;
    }
    this.followedUsers.set(userId, Date.now());
    this.bumpStats((stats) => {
      stats.followers += 1;
    });
    const matchingMappings = this.followerMappings;
    const logEntry = {
      trigger: "follower",
      label: `${followerName} followed`,
      timestamp: Date.now(),
    };
    this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, logEntry);
    for (const mapping of matchingMappings) {
      const recurrence = mapping.recurrence || 1;
      for (let i = 0; i < recurrence; i++) {
        const stagger = i * getRecurrenceStaggerMs(this.config?.engine);
        const skipAudio = i > 0;
        if (stagger > 0) {
          this.scheduleDispatch(
            () => this.executeMapping(mapping, `${followerName} followed`, sender, { skipAudio, skipLog: true }),
            stagger,
          );
        } else {
          this.executeMapping(mapping, `${followerName} followed`, sender, { skipAudio, skipLog: true });
        }
      }
    }
    this.executeFollowerJumpscare(followerName);
    this.executeFollowerWebhooks(followerName, sender);
    this.executeSoundboardForFollower();
    this.enqueueLuckyEngagement("follower", "follow", sender, payload.user);
    if (this.muteWheelOn) getMuteWheelEngine().onEngagement("follower", sender.nickname || sender.username || null);
    this.dispatchOverlayFollowerAlert(sender);
    this.runStreamOverlays(() => this.streamOverlays.onFollow({ viewer: streamOverlayViewer(payload.user) }));
  }
  /**
   * A viewer subscribed / became a paid member (YouTube). The membership analogue of `handleFollow`,
   * scoped to game-mappings (the secondary soundboard/jumpscare/webhook views don't expose `subscribe`
   * yet). De-duped per user within the follow TTL window — YouTube re-emits membership items on milestones.
   */
  handleSubscribe(payload) {
    if (!this.config) return;
    const userId = payload.user?.id ?? payload.user?.handle ?? "unknown";
    const subscriberName = payload.user?.handle ?? payload.user?.displayName ?? "Unknown";
    const sender = senderFromUser(payload.user);
    if (this.subscribedUsers.has(userId)) return;
    this.subscribedUsers.set(userId, Date.now());
    const logEntry = {
      trigger: "subscribe",
      label: `${subscriberName} subscribed`,
      timestamp: Date.now(),
    };
    this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, logEntry);
    for (const mapping of this.subscribeMappings) {
      const recurrence = mapping.recurrence || 1;
      for (let i = 0; i < recurrence; i++) {
        const stagger = i * getRecurrenceStaggerMs(this.config?.engine);
        const skipAudio = i > 0;
        if (stagger > 0) {
          this.scheduleDispatch(
            () => this.executeMapping(mapping, `${subscriberName} subscribed`, sender, { skipAudio, skipLog: true }),
            stagger,
          );
        } else {
          this.executeMapping(mapping, `${subscriberName} subscribed`, sender, { skipAudio, skipLog: true });
        }
      }
    }
    this.enqueueLuckyEngagement("subscribe", "subscribe", sender, payload.user);
    if (this.muteWheelOn) getMuteWheelEngine().onEngagement("subscribe", sender.nickname || sender.username || null);
  }
  handleShare(payload) {
    if (!this.config) return;
    const ranked = this.addStatsTotal(this.statsSharerTotals, payload.user, 1);
    this.bumpStats((stats) => {
      stats.shares += 1;
      if (ranked) stats.topSharers = topStatsEntries(this.statsSharerTotals);
    });
    const sharerName = payload.user?.handle ?? payload.user?.displayName ?? "Unknown";
    const sender = senderFromUser(payload.user);
    const matchingMappings = this.shareMappings;
    for (const mapping of matchingMappings) {
      if (!this.acceptShareForUser(mapping, payload.user)) continue;
      const recurrence = mapping.recurrence || 1;
      for (let i = 0; i < recurrence; i++) {
        const stagger = i * getRecurrenceStaggerMs(this.config?.engine);
        const skipAudio = i > 0;
        if (stagger > 0) {
          this.scheduleDispatch(
            () => this.executeMapping(mapping, `${sharerName} shared the stream`, sender, { skipAudio }),
            stagger,
          );
        } else {
          this.executeMapping(mapping, `${sharerName} shared the stream`, sender, { skipAudio });
        }
      }
    }
    this.executeShareJumpscare(sharerName);
    this.executeShareWebhooks(sharerName, sender);
    this.executeSoundboardForShare();
    this.enqueueLuckyEngagement("share", "share", sender, payload.user);
    this.runStreamOverlays(() => this.streamOverlays.onShare({ viewer: streamOverlayViewer(payload.user) }));
    if (this.muteWheelOn) getMuteWheelEngine().onEngagement("share", sender.nickname || sender.username || null);
  }
  /** Consume once before scheduling repetitions; rejected shares never move the window. */
  acceptShareForUser(mapping, user) {
    if (!(mapping.userCooldownMs > 0)) return true;
    const id = user?.id?.trim();
    const handle = user?.handle?.trim().replace(/^@/, "").toLowerCase();
    const identity = id ? `id:${id}` : handle ? `handle:${handle}` : null;
    if (!identity) return true;
    const now = Date.now();
    const viewers = this.shareUserCooldowns.get(mapping.id) ?? new Map();
    const last = viewers.get(identity);
    if (last !== undefined && now - last < mapping.userCooldownMs) return false;
    viewers.set(identity, now);
    this.shareUserCooldowns.set(mapping.id, viewers);
    return true;
  }
  handleLike(payload) {
    if (!this.config) return;
    if (this.capabilities.roomLikeTotal && payload.roomTotal != null) {
      const total = payload.roomTotal;
      if (total > this.latestTotalLikeCount) this.latestTotalLikeCount = total;
      if (!this.likeGoalSeeded && total > 0) this.seedLikeGoalBarsToRoomTotal();
      const roomTotal = this.latestTotalLikeCount;
      this.runStreamOverlays(() => this.streamOverlays.roomLikes(roomTotal));
    }
    const roomLikes = this.capabilities.roomLikeTotal ? this.latestTotalLikeCount : 0;
    const batchLikes = Math.max(0, payload.likeCount ?? 0);
    if (roomLikes > this.stats.likes || (!this.capabilities.roomLikeTotal && batchLikes > 0)) {
      this.bumpStats((stats) => {
        stats.likes = this.capabilities.roomLikeTotal ? roomLikes : stats.likes + batchLikes;
      });
    }
    if (!this.capabilities.perViewerLikes) return;
    const likerName = payload.user?.handle ?? payload.user?.displayName ?? "Unknown";
    const likerId = payload.user?.id ?? likerName;
    const batchCount = payload.likeCount ?? 15;
    const sender = senderFromUser(payload.user);
    if (this.addStatsTotal(this.statsLikerTotals, payload.user, batchLikes)) {
      this.bumpStats((stats) => {
        stats.topLikers = topStatsEntries(this.statsLikerTotals);
      });
    }
    const matchingMappings = this.likeMappings;
    for (const mapping of matchingMappings) {
      const likesRequired = mapping.likesRequired || 15;
      const recurrence = mapping.recurrence || 1;
      const accKey = `${likerId}-${mapping.id}`;
      const prev = this.likeAccumulator.get(accKey)?.count ?? 0;
      const accumulated = prev + batchCount;
      const thresholdTriggers = Math.floor(accumulated / likesRequired);
      const remainder = accumulated % likesRequired;
      if (thresholdTriggers > 0) {
        let seq = 0;
        for (let triggerIndex = 0; triggerIndex < thresholdTriggers; triggerIndex++) {
          for (let repeatIndex = 0; repeatIndex < recurrence; repeatIndex++) {
            const stagger = seq * getRecurrenceStaggerMs(this.config?.engine);
            const skipAudio = repeatIndex > 0;
            if (stagger > 0) {
              this.scheduleDispatch(
                () => this.executeMapping(mapping, `${likerName} liked ×${likesRequired}`, sender, { skipAudio }),
                stagger,
              );
            } else {
              this.executeMapping(mapping, `${likerName} liked ×${likesRequired}`, sender, { skipAudio });
            }
            seq++;
          }
        }
      }
      this.likeAccumulator.set(accKey, { count: remainder, lastSeen: Date.now() });
    }
    this.executeSoundboardForLike(likerId, batchCount);
    this.executeLikeJumpscare(likerId, likerName, batchCount);
    this.enqueueLuckyLikes(likerId, batchCount, sender, payload.user);
    if (this.muteWheelOn) getMuteWheelEngine().onLikes(likerId, batchCount, likerName);
    this.trackTopLiker(payload, batchCount);
    this.runStreamOverlays(() =>
      this.streamOverlays.onLikeBatch({ viewer: streamOverlayViewer(payload.user), count: batchLikes }),
    );
  }
  /**
   * Top Liker = the public viewer with the most summed likes this session. We accumulate each
   * batch per user, then push the current leader to the overlay whenever the leader changes OR the
   * leader's total grows — throttled to once per TOP_LIKER_THROTTLE_MS, except a leader change
   * always flushes immediately so the displayed name never lags behind.
   */
  trackTopLiker(payload, batchCount) {
    if (!this.classicOverlaysOn) return;
    if (!payload.user) return;
    const userId = String(payload.user.id ?? payload.user.handle ?? payload.user.displayName ?? "Unknown");
    const nickname = payload.user.displayName ?? payload.user.handle ?? "Unknown";
    const avatarUrl = payload.user.avatar ?? null;
    const existing = this.topLikerTotals.get(userId);
    const entry = existing
      ? { count: existing.count + batchCount, nickname, avatarUrl }
      : { count: batchCount, nickname, avatarUrl };
    this.topLikerTotals.set(userId, entry);
    let leaderId = this.topLikerLeaderId;
    let leaderEntry = leaderId ? this.topLikerTotals.get(leaderId) : undefined;
    if (!leaderEntry || entry.count >= leaderEntry.count) {
      leaderId = userId;
      leaderEntry = entry;
    }
    const leaderChanged = leaderId !== this.topLikerLeaderId;
    const countGrew = leaderEntry.count > this.topLikerLeaderCount;
    if (!leaderChanged && !countGrew) return;
    this.topLikerLeaderId = leaderId;
    const now = Date.now();
    if (!leaderChanged && now - this.topLikerLastPushAt < TOP_LIKER_THROTTLE_MS) return;
    this.topLikerLeaderCount = leaderEntry.count;
    this.topLikerLastPushAt = now;
    post("/api/overlay-top-liker", {
      nickname: leaderEntry.nickname,
      avatarUrl: leaderEntry.avatarUrl,
      count: leaderEntry.count,
    }).catch(() => {});
  }
  /** Reset Top Gifter + Top Liker session state so each stream starts fresh. */
  resetTopContributors() {
    this.topGifter = null;
    this.topLikerTotals.clear();
    this.topLikerLeaderId = null;
    this.topLikerLeaderCount = 0;
    this.topLikerLastPushAt = 0;
  }
  barConfig(bar) {
    return {
      baseTarget: Math.max(1, bar.baseTarget),
      incrementMode: bar.incrementMode,
      incrementValue: Math.max(1, bar.incrementValue),
    };
  }
  /**
   * Seed every bar's state to the room's CURRENT total without firing. Runs once, when the
   * authoritative total first arrives after connecting, so a mid-stream connect reflects the live
   * room (e.g. a room already at 30k likes) instead of counting up from zero.
   */
  seedLikeGoalBarsToRoomTotal() {
    if (!this.config) return;
    for (const bar of this.config.likeGoalBars) {
      this.likeGoalBarStates.set(bar.elementId, seedStateToTotal(this.barConfig(bar), this.latestTotalLikeCount));
    }
    this.likeGoalSeeded = true;
    this.pushLikeGoalSnapshot(false);
  }
  /** Keep per-element state in sync with config; seed new bars to the room's current total (no fire). */
  reconcileLikeGoalBars() {
    if (!this.config) return;
    const seen = new Set();
    for (const bar of this.config.likeGoalBars) {
      seen.add(bar.elementId);
      if (!this.likeGoalBarStates.has(bar.elementId)) {
        this.likeGoalBarStates.set(bar.elementId, seedStateToTotal(this.barConfig(bar), this.latestTotalLikeCount));
      }
    }
    for (const id of [...this.likeGoalBarStates.keys()]) {
      if (!seen.has(id)) this.likeGoalBarStates.delete(id);
    }
    this.pushLikeGoalSnapshot(false);
  }
  startLikeGoalSampler() {
    this.stopLikeGoalSampler();
    this.likeGoalSampleTimer = setInterval(() => this.sampleLikeGoals(), LIKE_GOAL_SAMPLE_MS);
  }
  stopLikeGoalSampler() {
    if (this.likeGoalSampleTimer) {
      clearInterval(this.likeGoalSampleTimer);
      this.likeGoalSampleTimer = null;
    }
  }
  /**
   * Advance every bar from the authoritative session total. Each bar consumes only the likes it
   * hasn't seen yet (`session - state.totalLikes`), fires its mapped command once per completed
   * segment (only while its game is the active game), and the batched progress is pushed to the overlay.
   */
  sampleLikeGoals() {
    if (!this.config) return;
    this.runStreamOverlays(() => this.streamOverlays.sample());
    const roomTotal = this.latestTotalLikeCount;
    if (!this.classicOverlaysOn) {
      for (const bar of this.config.likeGoalBars) {
        this.likeGoalBarStates.set(bar.elementId, seedStateToTotal(this.barConfig(bar), roomTotal));
      }
      return;
    }
    const goals = [];
    for (const bar of this.config.likeGoalBars) {
      const state = this.likeGoalBarStates.get(bar.elementId);
      if (!state) continue;
      const cfg = this.barConfig(bar);
      const delta = roomTotal - state.totalLikes;
      if (delta <= 0) continue;
      const result = applyLikeBatch(state, cfg, delta);
      this.likeGoalBarStates.set(bar.elementId, result.state);
      if (bar.trigger.enabled && bar.trigger.gameId && bar.trigger.gameId === this.config.gameId) {
        for (let i = 0; i < result.goalsHit; i++) this.fireBarTrigger(bar);
      }
      goals.push({
        elementId: bar.elementId,
        current: result.state.totalLikes,
        target: result.state.likesAtSegmentStart + result.target,
        fillFraction: result.target > 0 ? result.current / result.target : 0,
        segmentIndex: result.segmentIndex,
        justCompleted: result.goalsHit > 0,
      });
    }
    if (goals.length) post("/api/overlay-likes-goal", { goals }).catch(() => {});
  }
  /** Push current progress for all bars (used after reconcile / on connect). */
  pushLikeGoalSnapshot(justCompleted) {
    if (!this.config || !this.classicOverlaysOn) return;
    const goals = this.config.likeGoalBars.flatMap((bar) => {
      const state = this.likeGoalBarStates.get(bar.elementId);
      if (!state) return [];
      const cfg = this.barConfig(bar);
      const size = segmentSize(cfg, state.segmentIndex);
      const segmentProgress = state.totalLikes - state.likesAtSegmentStart;
      return [
        {
          elementId: bar.elementId,
          current: state.totalLikes,
          target: state.likesAtSegmentStart + size,
          fillFraction: size > 0 ? segmentProgress / size : 0,
          segmentIndex: state.segmentIndex,
          justCompleted,
        },
      ];
    });
    if (goals.length) post("/api/overlay-likes-goal", { goals }).catch(() => {});
  }
  /**
   * Fire a bar's mapped action once. Builds a synthetic `like`-trigger mapping so we can reuse
   * `executeMapping` (which reads engine/gameId/commandId/commandParams/keyboardKeys/
   * keyboardDurationMs/delayMs). Recurrence is staggered so the mod can process each repeat.
   */
  fireBarTrigger(bar) {
    if (!this.config?.gameId || !this.config.engine || !bar.trigger.gameId) return;
    const synthetic = {
      id: `like_goal:${bar.elementId}`,
      userId: "likes_goal",
      gameId: bar.trigger.gameId,
      trigger: "like",
      giftId: null,
      commandId: bar.trigger.commandId,
      keyboardKeys: bar.trigger.keyboardKeys ? JSON.stringify(bar.trigger.keyboardKeys) : null,
      keyboardDurationMs: bar.trigger.keyboardDurationMs ?? null,
      commandParams: JSON.stringify(bar.trigger.commandParams ?? {}),
      audioUploadId: null,
      volume: 1,
      likesRequired: 1,
      recurrence: 1,
      delayMs: bar.trigger.delayMs ?? 0,
      repeatSoundOnCombo: false,
      chatCommand: null,
      cooldownMs: 0,
      userCooldownMs: 0,
      priority: 50,
      subscribersOnly: false,
      enabled: true,
      createdAt: "",
      updatedAt: "",
    };
    const recurrence = Math.max(1, bar.trigger.recurrence ?? 1);
    const sender = { nickname: "Likes goal", username: "likes_goal", userPicture: null };
    for (let i = 0; i < recurrence; i++) {
      const stagger = i * getRecurrenceStaggerMs(this.config?.engine);
      const run = () => this.executeMapping(synthetic, "Likes goal reached", sender, { skipAudio: i > 0 });
      if (stagger > 0) this.scheduleDispatch(run, stagger);
      else run();
    }
  }
  // ─── Mute Wheel ──────────
  /** Whether the live events feed the Mute Wheel: while its session is live (started on connect, ended in cleanup()). */
  get muteWheelOn() {
    return getMuteWheelEngine().isLive();
  }
  /** Mute Wheel gift lane (main/mute-wheel/engine.ts): units by the region-agnostic id, minimums in the native unit. */
  feedMuteWheelGift(event) {
    if (event.newUnits <= 0 || !this.muteWheelOn) return;
    getMuteWheelEngine().onGift({
      canonicalGiftId: event.canonicalGiftId,
      newUnits: event.newUnits,
      value: event.value,
      nativeUnit: LIVE_CAPABILITIES[this.config?.platform ?? "tiktok"].giftValueUnit,
      viewerKey: event.senderKey,
      viewerName: event.sender.nickname || event.gifterName || null,
    });
  }
  // ─── Lucky lanes (all six trigger types, behind `lucky.widgets`) ───────────
  /** Gift lane: every `unitsPerPlay` units from one viewer = one play (1 by default: a 10x combo is 10 plays). */
  enqueueLuckyGift(event) {
    if (!this.config || event.newUnits <= 0 || !isEnabled("lucky.widgets")) return;
    for (const kind of LUCKY_KINDS) {
      const trigger = this.pickLuckyGiftTrigger(kind, event);
      if (!trigger || !this.luckyGameReady()) continue;
      const unitsPerPlay = Math.max(1, Math.floor(trigger.unitsPerPlay) || 1);
      const accKey = `${event.senderKey}:${trigger.id}`;
      const accumulated = (this.luckyGiftAccumulator.get(accKey)?.count ?? 0) + event.newUnits;
      this.luckyGiftAccumulator.set(accKey, { count: accumulated % unitsPerPlay, lastSeen: Date.now() });
      this.enqueueLuckyPlays(kind, trigger, Math.floor(accumulated / unitsPerPlay), luckyViewerKey(event.user), {
        source: "gift",
        trigger: "gift",
        sender: event.sender,
        gift: { id: event.canonicalGiftId, name: event.giftName, imageUrl: event.giftImageUrl },
      });
    }
  }
  /**
   * The kind's single winning gift trigger: a specific-gift trigger beats "Any gift" (each bucket is already
   * in the streamer's order), and "Any gift" ignores units worth less than its minimum value.
   *
   * The minimum is in the platform's native gift unit (TikTok diamonds, YouTube Jewels, Twitch Bits, Kick
   * Kicks), so only units in that unit are compared. Anything else always counts: a YouTube Super Chat or Super
   * Sticker (money, not Jewels) and the amount-0 gifted memberships / gifted subs. The trigger editor tells the
   * streamer exactly this rule.
   */
  pickLuckyGiftTrigger(kind, event) {
    const index = this.luckyGiftIndex[kind];
    const specific = index.byId.get(event.canonicalGiftId)?.[0]?.mapping;
    if (specific) return specific;
    const nativeUnit = LIVE_CAPABILITIES[this.config?.platform ?? "tiktok"].giftValueUnit;
    const compared = event.value.unit === nativeUnit;
    return (
      index.wildcard.find(
        ({ mapping }) => mapping.minUnitValue <= 0 || !compared || event.value.amount >= mapping.minUnitValue,
      )?.mapping ?? null
    );
  }
  /** Follow / subscribe (deduped per viewer per session upstream) and share: one play per kind. */
  enqueueLuckyEngagement(type, source, sender, user) {
    if (!this.config || !isEnabled("lucky.widgets")) return;
    for (const kind of LUCKY_KINDS) {
      const trigger = this.luckyTriggerLists[kind][type][0];
      if (!trigger || !this.luckyGameReady()) continue;
      this.enqueueLuckyPlays(kind, trigger, 1, luckyViewerKey(user), { source, trigger: type, sender, gift: null });
    }
  }
  /** Like lane: a per-viewer accumulator exactly like like mappings (every `likesRequired` likes = one play). */
  enqueueLuckyLikes(likerId, batchCount, sender, user) {
    if (!this.config || !isEnabled("lucky.widgets")) return;
    for (const kind of LUCKY_KINDS) {
      const trigger = this.luckyTriggerLists[kind].like[0];
      if (!trigger || !this.luckyGameReady()) continue;
      const required = Math.max(
        this.config.engine === "roblox" ? LUCKY_TRIGGER_BOUNDS.robloxMinLikesRequired : 1,
        Math.floor(trigger.likesRequired) || LUCKY_TRIGGER_BOUNDS.likesRequired.default,
      );
      const accKey = `${likerId}:lucky:${trigger.id}`;
      const accumulated = (this.luckyLikeAccumulator.get(accKey)?.count ?? 0) + batchCount;
      this.luckyLikeAccumulator.set(accKey, { count: accumulated % required, lastSeen: Date.now() });
      this.enqueueLuckyPlays(kind, trigger, Math.floor(accumulated / required), luckyViewerKey(user), {
        source: "like",
        trigger: "like",
        sender,
        gift: null,
      });
    }
  }
  /** Chat-command lane, mirroring chat mappings: exact keyword match and subscribers-only. */
  handleChatForLucky(payload, text2) {
    if (!this.config || !text2 || !isEnabled("lucky.widgets")) return;
    for (const kind of LUCKY_KINDS) {
      const trigger = this.luckyChatCommandMap[kind]
        .get(text2)
        ?.find((candidate) => !candidate.subscribersOnly || payload.isSubscriber);
      if (!trigger || !this.luckyGameReady()) continue;
      this.enqueueLuckyPlays(kind, trigger, 1, luckyViewerKey(payload.user), {
        source: "chat",
        trigger: "chat_command",
        sender: senderFromUser(payload.user),
        gift: null,
      });
    }
  }
  /** Feature-only mode (no game): plays have nothing to resolve against, so nothing queues (logged once). */
  luckyGameReady() {
    if (this.config?.gameId) return true;
    if (!this.luckyFeatureOnlyLogged) {
      this.luckyFeatureOnlyLogged = true;
      log("info", "Lucky: live without a game, plays are not queued");
      this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, {
        trigger: "gift",
        label: "Lucky plays need a game: open a game page",
        timestamp: Date.now(),
      });
    }
    return false;
  }
  /** Queue `plays` plays from one trigger. Each must pass the trigger's global and per-viewer cooldowns. */
  enqueueLuckyPlays(kind, trigger, plays, viewerKey, base) {
    for (let i = 0; i < plays; i++) {
      if (!this.consumeLuckyCooldowns(trigger, viewerKey)) return;
      this.lucky.enqueue({
        kind,
        triggerId: trigger.id,
        manual: null,
        enqueuedAt: Date.now(),
        replacesPlayId: null,
        ...base,
      });
    }
  }
  /**
   * Lucky enforces `cooldownMs` (per trigger) and `userCooldownMs` (per viewer per trigger) for every trigger
   * type, unlike game mappings. A play that passes consumes both windows.
   */
  consumeLuckyCooldowns(trigger, viewerKey) {
    const now = Date.now();
    const last = this.luckyCooldowns.get(trigger.id);
    if (trigger.cooldownMs > 0 && last !== undefined && now - last < trigger.cooldownMs) return false;
    const viewer = viewerKey && trigger.userCooldownMs > 0 ? viewerKey : null;
    const viewers = this.luckyUserCooldowns.get(trigger.id) ?? new Map();
    const viewerLast = viewer ? viewers.get(viewer) : undefined;
    if (viewerLast !== undefined && now - viewerLast < trigger.userCooldownMs) return false;
    if (trigger.cooldownMs > 0) this.luckyCooldowns.set(trigger.id, now);
    if (viewer) {
      viewers.set(viewer, now);
      this.luckyUserCooldowns.set(trigger.id, viewers);
    }
    return true;
  }
  /**
   * Fire one repetition of a Lucky play's command through `executeMapping`, like `fireBarTrigger`: a synthetic
   * mapping `lucky:<kind>:<entryId>` with the RESOLVED command id and the real triggering viewer (catalog
   * commands default fields to `{nickname}`). `delayMs: 0` and `recurrence: 1`: the orchestrator schedules
   * every repetition itself, so its fire-time guard covers each one.
   */
  fireLuckyRepetition(request, onResult) {
    const { entry: entry2, command } = request;
    const synthetic = {
      id: luckyMappingId(request.kind, entry2.id),
      userId: "lucky",
      gameId: request.gameId,
      trigger: request.trigger,
      giftId: request.giftId,
      commandId: command.id,
      keyboardKeys: entry2.keyboardKeys ? JSON.stringify(entry2.keyboardKeys) : null,
      keyboardDurationMs: entry2.keyboardDurationMs,
      commandParams: JSON.stringify(entry2.commandParams),
      audioUploadId: null,
      volume: 1,
      likesRequired: 1,
      recurrence: 1,
      delayMs: 0,
      repeatSoundOnCombo: false,
      chatCommand: null,
      cooldownMs: 0,
      userCooldownMs: 0,
      priority: 50,
      subscribersOnly: false,
      enabled: true,
      createdAt: "",
      updatedAt: "",
    };
    this.executeMapping(synthetic, request.label, request.sender, {
      skipAudio: request.repetition > 0,
      skipLog: true,
      ...(request.telemetryTriggerType ? { telemetryTriggerType: request.telemetryTriggerType } : {}),
      onResult,
    });
  }
  /**
   * A not-live test play's repetition: the manual send helper (unsigned into a local mod in DEV, signed with
   * stored or freshly minted credentials otherwise). No telemetry, like the Test button.
   */
  fireLuckyTest(request, onResult) {
    sendGameCommand(luckyTestSendInput(request.command, request.engine, { ...request.entry.commandParams }), this, {
      persistAuth: shouldPersistAuth(this, request.gameId),
    })
      .then((result) => onResult(result.ok ? { ok: true } : { ok: false, code: result.code }))
      .catch(() => onResult({ ok: false, code: "COMMAND_ERROR" }));
  }
  executeMapping(mapping, label, sender, opts) {
    if (!this.config) return;
    if (this.fireEventPool(mapping, label, sender, opts)) return;
    const delay = mapping.delayMs ?? 0;
    const telemetryTriggerType = opts?.telemetryTriggerType ?? toTelemetryTriggerType(mapping.trigger);
    const reportResult = (gameId, result) => {
      this.lucky.noteModResult(gameId, result);
      opts?.onResult?.(result);
    };
    const execute = () => {
      if (mapping.trigger === "gift" || mapping.trigger === "follower" || mapping.trigger === "like") {
        noteBannerCardFired(mapping.id);
      }
      if (this.config.engine === "keyboard") {
        if (!this.config?.gameId) return;
        const keys = parseKeyboardKeys(mapping.keyboardKeys);
        const durationMs = mapping.keyboardDurationMs ?? 300;
        if (keys.length === 0) {
          log("warn", "Live: Keyboard mapping has no keys to press", { mappingId: mapping.id });
        } else {
          getKeyboardDispatcher().enqueue({
            gameId: this.config.gameId,
            keys,
            durationMs,
          });
          this.countEventFired();
          const keyboardCode = `keyboard:${keys.join("+")}`;
          emitDomainEvent(domainEvent({ kind: "command.dispatched", engine: "keyboard", commandCode: keyboardCode }));
          reportCommandExecution({
            sessionId: this._sessionId,
            gameId: this.config.gameId,
            mappingId: mapping.id,
            commandCode: keyboardCode,
            triggerType: telemetryTriggerType,
            giftId: mapping.giftId,
            status: "dispatched",
            engine: "keyboard",
            dispatchStatus: "dispatched",
          });
        }
      } else if (mapping.commandId) {
        if (!this.config?.gameId || !this.config.engine) return;
        const command = this.commandsById.get(mapping.commandId);
        if (!command) {
          log("warn", "Live: Command not found", {
            commandId: mapping.commandId,
            totalCommands: this.config.commands.length,
          });
        } else if (!command.enabled) {
          log("warn", "Live: Command disabled, skipping", { code: command.code });
        }
        if (command?.enabled) {
          const params = mergeCommandParams(command, parseCommandParams(mapping.commandParams));
          if (params) {
            for (const key of Object.keys(params)) {
              params[key] = params[key]
                .replace(/\{nickname\}/gi, sender.nickname)
                .replace(/\{username\}/gi, sender.username);
              if (this._normalizeNicknames || this._stripEmoji) {
                params[key] = normalizeNickname(params[key], {
                  normalize: this._normalizeNicknames,
                  stripEmoji: this._stripEmoji,
                  keepCjk: !CJK_UNSAFE_GAME_IDS.has(this.config.gameId),
                });
              }
              params[key] = params[key].replace(/\{userPicture\}/gi, sender.userPicture ?? "");
            }
          }
          const engine = this.config.engine;
          const gameId = this.config.gameId;
          const credsMismatch = Boolean(this._modAuth) && this._modAuth?.gameId !== gameId;
          const usableAuth = this._modAuth && this._modAuth.gameId === gameId ? this._modAuth : null;
          const hasToken = Boolean(usableAuth);
          const rconDelivery = usesRconDelivery(engine, gameId);
          let remoteDelivery = false;
          const dispatchLocal = (token, map) =>
            rconDelivery
              ? sendMinecraftRconCommand(gameId, command.code, params)
              : sendModCommand(
                  command.code,
                  engine,
                  params,
                  gameId,
                  token,
                  map,
                  command.webhookUrl,
                  getGamePort(gameId),
                );
          const dispatchOnce = async (token, map) => {
            if (engine !== "minecraft") return dispatchLocal(token, map);
            remoteDelivery = await usesRemoteMinecraftDelivery(engine, gameId);
            return remoteDelivery
              ? sendRemoteMinecraftCommand(gameId, command.code, params)
              : dispatchLocal(token, map);
          };
          const reportOutcome = (outcome) => {
            if (outcome.ok) {
              emitDomainEvent(domainEvent({ kind: "mod.ack", engine, commandCode: command.code }));
            } else {
              emitDomainEvent(
                domainEvent({
                  kind: "mod.error",
                  engine,
                  commandCode: command.code,
                  status: classifyModFailure(outcome.code),
                  code: outcome.code,
                  message: outcome.message,
                }),
              );
            }
            reportCommandExecution({
              sessionId: this._sessionId,
              gameId,
              mappingId: mapping.id,
              commandId: command.id,
              commandCode: command.code,
              triggerType: telemetryTriggerType,
              giftId: mapping.giftId,
              status: outcome.ok ? "dispatched" : "failed",
              error: outcome.ok ? null : outcome.message,
              engine,
              dispatchStatus: outcome.ok ? "dispatched" : classifyModFailure(outcome.code),
            });
          };
          emitDomainEvent(domainEvent({ kind: "command.dispatched", engine, commandCode: command.code }));
          this.countEventFired();
          dispatchOnce(usableAuth?.modToken, usableAuth?.actionMap)
            .then(async (result) => {
              if (!result.ok && gameId && !rconDelivery && !remoteDelivery) {
                const recoverable =
                  result.code === "MOD_HMAC_UNINITIALIZED" ||
                  result.code === "MOD_HMAC_INVALID_SIG" ||
                  result.code === "MOD_HMAC_ENVELOPE_REQUIRED" ||
                  credsMismatch;
                if (recoverable) {
                  log("info", "Live: re-initialising mod HMAC and retrying", {
                    gameId,
                    reason: result.code,
                    credsMismatch,
                  });
                  const reinit = await mintAndInitMod(gameId);
                  if (reinit.ok) {
                    this._modAuth = { gameId, modToken: reinit.modToken, actionMap: reinit.actionMap };
                    this._modAuthState = "ok";
                    this.notifyStatus();
                    return dispatchOnce(reinit.modToken, reinit.actionMap);
                  }
                }
              }
              return result;
            })
            .then((result) => {
              reportOutcome(result.ok ? { ok: true } : { ok: false, code: result.code, message: result.message });
              reportResult(gameId, result.ok ? { ok: true } : { ok: false, code: result.code });
              if (!result.ok) {
                log("error", "Live: Mod rejected command", {
                  command: command.code,
                  engine,
                  signed: hasToken,
                  modAuthState: this._modAuthState,
                  code: result.code,
                  message: result.message,
                });
                const errorEntry = {
                  trigger: mapping.trigger,
                  label: `Mod rejected ${command.code}: ${result.message}`,
                  timestamp: Date.now(),
                };
                this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, errorEntry);
              }
            })
            .catch((err) => {
              reportOutcome({
                ok: false,
                code: "COMMAND_ERROR",
                message: err instanceof Error ? err.message : String(err),
              });
              reportResult(gameId, { ok: false, code: "COMMAND_ERROR" });
              log("error", "Live: Failed to send command", {
                command: command.code,
                engine,
                error: err instanceof Error ? err.message : String(err),
              });
              const errorEntry = {
                trigger: mapping.trigger,
                label: `Failed to send command: ${command.code}`,
                timestamp: Date.now(),
              };
              this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, errorEntry);
            });
        }
      }
      if (mapping.audioUploadId && !opts?.skipAudio) {
        const audio = this.audioUploadsById.get(mapping.audioUploadId);
        if (audio) {
          this.sendToRenderer(IpcChannels.LIVE_PLAY_AUDIO, {
            url: audio.url,
            volume: mapping.volume ?? 1,
            source: "game-mapping",
            priority: mapping.priority ?? 50,
          });
        }
      }
      if (!opts?.skipLog) {
        const entry = {
          trigger: mapping.trigger,
          label,
          timestamp: Date.now(),
        };
        this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, entry);
      }
    };
    if (delay > 0) {
      this.scheduleDispatch(execute, delay);
    } else {
      execute();
    }
  }
  /**
   * A mapping with a random event pool (flag `mappings.random-events`): roll `pick` distinct events among the pool's
   * live ones (crypto RNG, weighted when the streamer set chances) and fire each as the mapping's own event through
   * `executeMapping`, so delay, params, signing, telemetry and the keyboard queue all apply unchanged. Every call
   * rolls again: each gift unit and each repeat is its own roll. Audio and the log line go with the first pick only;
   * further picks are staggered like repeats so the mod can take them one at a time. Returns false (fire the mapping
   * as one event) when there is no pool, the flag is off, the game is a keyboard game, or no pool event is live.
   */
  fireEventPool(mapping, label, sender, opts) {
    const pool = mapping.eventPool;
    if (!pool || !this.config || this.config.engine === "keyboard" || !isEnabled("mappings.random-events")) {
      return false;
    }
    const events = pool.events.filter((e) => this.commandsById.get(e.commandId)?.enabled);
    if (events.length === 0) return false;
    const picked = pickPoolEvents({ ...pool, events }, poolRandom);
    const stagger = getRecurrenceStaggerMs(this.config.engine);
    picked.forEach((event, i) => {
      const one = {
        ...mapping,
        commandId: event.commandId,
        commandParams: event.commandParams,
        eventPool: null,
      };
      const run = () =>
        this.executeMapping(one, label, sender, {
          ...opts,
          skipAudio: Boolean(opts?.skipAudio) || i > 0,
          skipLog: Boolean(opts?.skipLog) || i > 0,
        });
      if (i > 0 && stagger > 0) this.scheduleDispatch(run, i * stagger);
      else run();
    });
    return true;
  }
  /**
   * How many of the matched mappings will actually dispatch something: a keyboard-engine mapping always does
   * (the chord is inline); a command mapping only when its command is in the session's set and enabled.
   */
  liveMappingCount(mappings) {
    if (this.config?.engine === "keyboard") return mappings.length;
    return mappings.filter((m) => m.commandId && this.commandsById.get(m.commandId)?.enabled).length;
  }
  /**
   * Why a non-empty match dispatches nothing: every matched mapping points at a command that is missing from
   * the session's command set, or present but disabled. Missing wins when both occur (it is the worse fault).
   */
  classifyDeadCommandMappings(mappings) {
    const missing = mappings.some((m) => !m.commandId || !this.commandsById.has(m.commandId));
    return missing ? "command_missing" : "command_disabled";
  }
  /**
   * The session-platform gift mappings that target this gift (or the wildcard) regardless of enabled/locked,
   * for explaining an empty index match. Only consulted on the unresolved path, so the linear scan is fine.
   */
  giftMappingCandidates(canonicalGiftId) {
    if (!this.config) return [];
    const platform = this.config.platform ?? "tiktok";
    return this.config.mappings.filter(
      (m) =>
        (m.platform ?? "tiktok") === platform &&
        m.trigger === "gift" &&
        (m.giftId == null || m.giftId === canonicalGiftId),
    );
  }
  normalizeGiftEvent(payload) {
    const giftId = payload.giftId;
    const canonicalGiftId = this.config?.aliases?.[String(giftId)] ?? String(giftId);
    const senderKey = String(payload.user?.id ?? payload.user?.handle ?? payload.user?.displayName ?? "Unknown");
    const gifterName = payload.user?.handle ?? payload.user?.displayName ?? "Unknown";
    const sender = senderFromUser(payload.user);
    const repeatCount = Math.max(1, payload.repeatCount);
    const repeatEnd = payload.repeatEnd;
    const catalogGift = this.config?.gifts.find((gift) => gift.id === canonicalGiftId) ?? null;
    const activityId = payload.activityId ?? null;
    const hasMultipleUnits = repeatCount > 1;
    const giftName = catalogGift?.name ?? payload.giftName ?? `Gift #${giftId}`;
    const reportGiftName = catalogGift?.name ?? payload.giftName ?? null;
    const catalogAtomic = catalogGift?.streakable === false;
    if (DEBUG_TIKTOK_EVENTS) {
      log("info", "Live: Gift raw", {
        giftId,
        giftName,
        repeatCount: payload.repeatCount,
        repeatEnd,
        giftType: payload.giftType,
        activityId,
        providerGroupId: payload.providerGroupId,
        eventId: payload.eventId,
        hasMultipleUnits,
      });
    }
    const shouldTrackActivity = Boolean(activityId || payload.eventId) || repeatCount > 1 || !repeatEnd;
    if (!shouldTrackActivity) {
      return {
        giftId,
        canonicalGiftId,
        giftName,
        gifterName,
        sender,
        senderKey,
        hasMultipleUnits: false,
        repeatCount: 1,
        newUnits: 1,
        isFirstUnit: true,
        endsStreak: true,
        isCleanupOnly: false,
        value: payload.value,
        giftImageUrl: payload.giftImageUrl,
        reportGiftName,
        catalogAtomic,
        user: payload.user,
      };
    }
    const normalizedRepeatCount = repeatCount;
    const delta = this.giftStreaks.consume({
      fallbackKey: `${senderKey}-${canonicalGiftId}`,
      activityId,
      eventId: payload.eventId,
      repeatCount: normalizedRepeatCount,
      repeatEnd,
    });
    return {
      giftId,
      canonicalGiftId,
      giftName,
      gifterName,
      sender,
      senderKey,
      activityKey: delta.activityKey,
      hasMultipleUnits,
      repeatCount: normalizedRepeatCount,
      newUnits: delta.newUnits,
      isFirstUnit: delta.isFirstUnit,
      endsStreak: delta.endsStreak,
      isCleanupOnly: delta.newUnits === 0 && delta.endsStreak,
      value: payload.value,
      giftImageUrl: payload.giftImageUrl,
      reportGiftName,
      catalogAtomic,
      user: payload.user,
    };
  }
  getGiftLabel(event) {
    if (event.activityKey) {
      return `${event.gifterName} sent ${event.giftName} x${event.repeatCount}`;
    }
    return `${event.gifterName} sent ${event.giftName}`;
  }
  cleanupStreakKeys(map, prefix) {
    for (const key of map.keys()) {
      if (key.startsWith(prefix)) map.delete(key);
    }
  }
  executeSoundboard(event) {
    if (!this.config) return;
    if (!this.soundboardEnabled) return;
    const forGift = matchGiftIndex(this.giftSoundboardIndex, event.canonicalGiftId);
    const hasOwnSound = (this.giftSoundboardIndex.byId.get(event.canonicalGiftId)?.length ?? 0) > 0;
    const tiers = pickCoinTier(this.coinTierSoundboardMappings, event.value.amount, event.value.unit, hasOwnSound);
    const matchingSb = tiers.length > 0 ? [...forGift, ...tiers] : forGift;
    for (const sbMapping of matchingSb) {
      if (event.hasMultipleUnits) {
        this.soundboardStreakFired.set(
          `sb-${event.senderKey}-${event.canonicalGiftId}-${sbMapping.id}`,
          event.repeatCount,
        );
      }
      for (let unitIndex = 0; unitIndex < event.newUnits; unitIndex++) {
        const now = Date.now();
        const lastFired = this.soundboardCooldowns.get(sbMapping.id) ?? 0;
        if (sbMapping.cooldownMs > 0 && now - lastFired < sbMapping.cooldownMs) continue;
        const audio = sbMapping.audioUploadId ? this.audioUploadsById.get(sbMapping.audioUploadId) : undefined;
        if (!audio) continue;
        this.sendToRenderer(IpcChannels.LIVE_PLAY_AUDIO, {
          url: audio.url,
          volume: sbMapping.volume,
          source: "soundboard",
        });
        reportCommandExecution({
          sessionId: this._sessionId,
          mappingId: sbMapping.id,
          commandCode: "soundboard",
          triggerType: "gift",
          giftId: event.canonicalGiftId,
          status: "dispatched",
        });
        this.soundboardCooldowns.set(sbMapping.id, now);
      }
    }
  }
  playSoundboardAudio(mapping) {
    if (!this.config) return;
    if (!mapping.audioUploadId) return;
    const audio = this.audioUploadsById.get(mapping.audioUploadId);
    if (!audio) return;
    this.sendToRenderer(IpcChannels.LIVE_PLAY_AUDIO, {
      url: audio.url,
      volume: mapping.volume,
      source: "soundboard",
    });
    reportCommandExecution({
      sessionId: this._sessionId,
      mappingId: mapping.id,
      commandCode: "soundboard",
      triggerType: toTelemetryTriggerType(mapping.trigger),
      giftId: mapping.giftId,
      status: "dispatched",
    });
  }
  executeSoundboardForFollower() {
    if (!this.config) return;
    if (!this.soundboardEnabled) return;
    const matching = this.followerSoundboardMappings;
    for (const sbMapping of matching) {
      const now = Date.now();
      const lastFired = this.soundboardCooldowns.get(sbMapping.id) ?? 0;
      if (sbMapping.cooldownMs > 0 && now - lastFired < sbMapping.cooldownMs) continue;
      this.playSoundboardAudio(sbMapping);
      this.soundboardCooldowns.set(sbMapping.id, now);
    }
  }
  executeSoundboardForShare() {
    if (!this.config) return;
    if (!this.soundboardEnabled) return;
    const matching = this.shareSoundboardMappings;
    for (const sbMapping of matching) {
      const now = Date.now();
      const lastFired = this.soundboardCooldowns.get(sbMapping.id) ?? 0;
      if (sbMapping.cooldownMs > 0 && now - lastFired < sbMapping.cooldownMs) continue;
      this.playSoundboardAudio(sbMapping);
      this.soundboardCooldowns.set(sbMapping.id, now);
    }
  }
  executeSoundboardForLike(likerId, batchCount) {
    if (!this.config) return;
    if (!this.soundboardEnabled) return;
    const matching = this.likeSoundboardMappings;
    for (const sbMapping of matching) {
      const likesRequired = sbMapping.likesRequired || 15;
      const accKey = `${likerId}-${sbMapping.id}`;
      const prev = this.soundboardLikeAccumulator.get(accKey)?.count ?? 0;
      const accumulated = prev + batchCount;
      const thresholdTriggers = Math.floor(accumulated / likesRequired);
      const remainder = accumulated % likesRequired;
      for (let i = 0; i < thresholdTriggers; i++) {
        const now = Date.now();
        const lastFired = this.soundboardCooldowns.get(sbMapping.id) ?? 0;
        if (sbMapping.cooldownMs > 0 && now - lastFired < sbMapping.cooldownMs) continue;
        this.playSoundboardAudio(sbMapping);
        this.soundboardCooldowns.set(sbMapping.id, now);
      }
      this.soundboardLikeAccumulator.set(accKey, { count: remainder, lastSeen: Date.now() });
    }
  }
  executeSoundboardForChat(text2) {
    if (!this.config) return;
    if (!this.soundboardEnabled) return;
    if (this.soundboardChatCommandMap.size === 0) return;
    const matches = this.soundboardChatCommandMap.get(text2);
    if (!matches || matches.length === 0) return;
    for (const sbMapping of matches) {
      if (!sbMapping.audioUploadId) continue;
      const now = Date.now();
      const lastFired = this.soundboardCooldowns.get(sbMapping.id) ?? 0;
      if (sbMapping.cooldownMs > 0 && now - lastFired < sbMapping.cooldownMs) continue;
      this.playSoundboardAudio(sbMapping);
      this.soundboardCooldowns.set(sbMapping.id, now);
    }
  }
  executeJumpscare(event) {
    if (!this.config) return;
    if (!this._jumpscareEnabled) return;
    const matching = matchGiftIndex(this.giftJumpscareIndex, event.canonicalGiftId);
    for (const jsMapping of matching) {
      if (event.hasMultipleUnits) {
        this.jumpscareStreakFired.set(
          `js-${event.senderKey}-${event.canonicalGiftId}-${jsMapping.id}`,
          event.repeatCount,
        );
      }
      for (let unitIndex = 0; unitIndex < event.newUnits; unitIndex++) {
        const now = Date.now();
        const lastFired = this.jumpscareCooldowns.get(jsMapping.id) ?? 0;
        if (jsMapping.cooldownMs > 0 && now - lastFired < jsMapping.cooldownMs) continue;
        if (jsMapping.audioUploadId) {
          const audio = this.audioUploadsById.get(jsMapping.audioUploadId);
          if (audio) {
            this.sendToRenderer(IpcChannels.LIVE_PLAY_AUDIO, {
              url: audio.url,
              volume: jsMapping.volume,
              source: "jumpscare",
            });
          }
        }
        if (jsMapping.mediaUrl) {
          showJumpscare({
            mediaUrl: jsMapping.mediaUrl,
            mediaType: jsMapping.mediaType,
            displayDurationMs: jsMapping.displayDurationMs,
            mediaSize: jsMapping.mediaSize,
          });
        }
        reportCommandExecution({
          sessionId: this._sessionId,
          mappingId: jsMapping.id,
          commandCode: "jumpscare",
          triggerType: "gift",
          giftId: event.canonicalGiftId,
          status: "dispatched",
        });
        this.jumpscareCooldowns.set(jsMapping.id, now);
      }
    }
  }
  /**
   * Fire one jumpscare mapping: respect cooldown, play audio, show overlay/window,
   * record cooldown, and emit a single event log entry. Returns true if the mapping
   * actually fired (false if it was on cooldown).
   */
  fireJumpscareForMapping(jsMapping, eventLogLabel, triggerForLog) {
    if (!this.config) return false;
    const now = Date.now();
    const lastFired = this.jumpscareCooldowns.get(jsMapping.id) ?? 0;
    if (jsMapping.cooldownMs > 0 && now - lastFired < jsMapping.cooldownMs) return false;
    if (jsMapping.audioUploadId) {
      const audio = this.audioUploadsById.get(jsMapping.audioUploadId);
      if (audio) {
        this.sendToRenderer(IpcChannels.LIVE_PLAY_AUDIO, {
          url: audio.url,
          volume: jsMapping.volume,
          source: "jumpscare",
        });
      }
    }
    if (jsMapping.mediaUrl) {
      showJumpscare({
        mediaUrl: jsMapping.mediaUrl,
        mediaType: jsMapping.mediaType,
        displayDurationMs: jsMapping.displayDurationMs,
        mediaSize: jsMapping.mediaSize,
      });
    }
    reportCommandExecution({
      sessionId: this._sessionId,
      mappingId: jsMapping.id,
      commandCode: "jumpscare",
      triggerType: toTelemetryTriggerType(jsMapping.trigger),
      giftId: jsMapping.giftId,
      status: "dispatched",
    });
    this.jumpscareCooldowns.set(jsMapping.id, now);
    const entry = {
      trigger: triggerForLog,
      label: eventLogLabel,
      timestamp: now,
    };
    this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, entry);
    return true;
  }
  executeFollowerJumpscare(senderName) {
    if (!this.config) return;
    if (!this._jumpscareEnabled) return;
    const matching = this.followerJumpscareMappings;
    for (const jsMapping of matching) {
      this.fireJumpscareForMapping(jsMapping, `Jumpscare: ${senderName} followed`, "follower");
    }
  }
  executeShareJumpscare(senderName) {
    if (!this.config) return;
    if (!this._jumpscareEnabled) return;
    const matching = this.shareJumpscareMappings;
    for (const jsMapping of matching) {
      this.fireJumpscareForMapping(jsMapping, `Jumpscare: ${senderName} shared the stream`, "share");
    }
  }
  executeLikeJumpscare(likerId, likerName, batchCount) {
    if (!this.config) return;
    if (!this._jumpscareEnabled) return;
    const matching = this.likeJumpscareMappings;
    for (const jsMapping of matching) {
      const threshold = Math.max(1, jsMapping.likesRequired || 15);
      const accKey = `${likerId}-${jsMapping.id}`;
      const prev = this.likeJumpscareAccumulator.get(accKey)?.count ?? 0;
      const accumulated = prev + batchCount;
      const triggers = Math.floor(accumulated / threshold);
      const remainder = accumulated % threshold;
      for (let i = 0; i < triggers; i++) {
        this.fireJumpscareForMapping(jsMapping, `Jumpscare: ${likerName} liked ×${threshold}`, "like");
      }
      this.likeJumpscareAccumulator.set(accKey, { count: remainder, lastSeen: Date.now() });
    }
  }
  /** Fan a single chat message out to the TTS, chat-command, jumpscare, webhook, and Lucky consumers. */
  handleChat(payload) {
    const text2 = payload.comment.trim().toLowerCase();
    this.handleChatForTts(payload);
    this.handleChatForCommands(payload, text2);
    this.handleChatForJumpscare(payload, text2);
    this.handleChatForWebhooks(payload, text2);
    this.handleChatForLucky(payload, text2);
    if (this.muteWheelOn) {
      getMuteWheelEngine().onChat(text2, payload.isSubscriber, senderFromUser(payload.user).nickname || null);
    }
  }
  handleChatForJumpscare(payload, text2) {
    if (!this.config) return;
    if (!this._jumpscareEnabled) return;
    if (this.chatCommandJumpscareMap.size === 0) return;
    if (!text2) return;
    const matches = this.chatCommandJumpscareMap.get(text2);
    if (!matches || matches.length === 0) return;
    const senderName = payload.user?.displayName ?? payload.user?.handle ?? "Unknown";
    for (const jsMapping of matches) {
      this.fireJumpscareForMapping(jsMapping, `Jumpscare: ${senderName} typed ${text2}`, "chat_command");
    }
  }
  playWebhookAudio(mapping) {
    if (!this.config) return;
    if (!mapping.audioUploadId) return;
    const audio = this.audioUploadsById.get(mapping.audioUploadId);
    if (!audio) return;
    this.sendToRenderer(IpcChannels.LIVE_PLAY_AUDIO, {
      url: audio.url,
      volume: mapping.volume,
      source: "webhook",
    });
  }
  executeGiftWebhooks(event) {
    if (!this.config) return;
    if (!this._webhookEnabled) return;
    const isStartOfStreak = event.isFirstUnit;
    const matching = matchGiftIndex(this.giftWebhookIndex, event.canonicalGiftId);
    for (const whMapping of matching) {
      const unitsToFire = event.newUnits;
      for (let unitIndex = 0; unitIndex < unitsToFire; unitIndex++) {
        const now = Date.now();
        const lastFired = this.webhookCooldowns.get(whMapping.id) ?? 0;
        if (whMapping.cooldownMs > 0 && now - lastFired < whMapping.cooldownMs) continue;
        this.fireWebhook(whMapping, {
          trigger: "gift",
          sender: event.gifterName,
          nickname: event.sender.nickname,
          username: event.sender.username,
          userPicture: event.sender.userPicture,
          giftId: event.canonicalGiftId,
          giftName: event.giftName,
          giftCount: event.repeatCount,
        });
        const shouldPlayAudio =
          !event.hasMultipleUnits || whMapping.repeatSoundOnCombo || (isStartOfStreak && unitIndex === 0);
        if (shouldPlayAudio) this.playWebhookAudio(whMapping);
        this.webhookCooldowns.set(whMapping.id, now);
      }
    }
  }
  dispatchOverlayFollowerAlert(sender) {
    if (!this.classicOverlaysOn) return;
    post("/api/overlay-follower-alert", {
      nickname: sender.nickname,
      username: sender.username,
    })
      .then((result) => {
        if (result.ok && result.data.dispatched && result.data.elementCount > 0) {
          this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, {
            trigger: "follower",
            label: `Overlay alert sent for ${sender.nickname}`,
            timestamp: Date.now(),
          });
        }
      })
      .catch(() => {});
  }
  executeFollowerWebhooks(senderName, sender) {
    if (!this.config) return;
    if (!this._webhookEnabled) return;
    const matching = this.followerWebhookMappings;
    for (const whMapping of matching) {
      const now = Date.now();
      const lastFired = this.webhookCooldowns.get(whMapping.id) ?? 0;
      if (whMapping.cooldownMs > 0 && now - lastFired < whMapping.cooldownMs) continue;
      this.fireWebhook(whMapping, {
        trigger: "follower",
        sender: senderName,
        nickname: sender.nickname,
        username: sender.username,
        userPicture: sender.userPicture,
      });
      this.playWebhookAudio(whMapping);
      this.webhookCooldowns.set(whMapping.id, now);
    }
  }
  executeShareWebhooks(senderName, sender) {
    if (!this.config) return;
    if (!this._webhookEnabled) return;
    const matching = this.shareWebhookMappings;
    for (const whMapping of matching) {
      const now = Date.now();
      const lastFired = this.webhookCooldowns.get(whMapping.id) ?? 0;
      if (whMapping.cooldownMs > 0 && now - lastFired < whMapping.cooldownMs) continue;
      this.fireWebhook(whMapping, {
        trigger: "share",
        sender: senderName,
        nickname: sender.nickname,
        username: sender.username,
        userPicture: sender.userPicture,
      });
      this.playWebhookAudio(whMapping);
      this.webhookCooldowns.set(whMapping.id, now);
    }
  }
  handleChatForWebhooks(payload, text2) {
    if (!this.config) return;
    if (!this._webhookEnabled) return;
    if (this.webhookChatCommandMap.size === 0) return;
    if (!text2) return;
    const matches = this.webhookChatCommandMap.get(text2);
    if (!matches || matches.length === 0) return;
    const senderName = payload.user?.handle ?? payload.user?.displayName ?? "Unknown";
    const sender = senderFromUser(payload.user);
    for (const whMapping of matches) {
      const now = Date.now();
      const lastFired = this.webhookCooldowns.get(whMapping.id) ?? 0;
      if (whMapping.cooldownMs > 0 && now - lastFired < whMapping.cooldownMs) continue;
      this.fireWebhook(whMapping, {
        trigger: "chat_command",
        sender: senderName,
        nickname: sender.nickname,
        username: sender.username,
        userPicture: sender.userPicture,
      });
      this.playWebhookAudio(whMapping);
      this.webhookCooldowns.set(whMapping.id, now);
    }
  }
  handleChatForTts(payload) {
    if (!this._ttsEnabled) return;
    let raw = payload.comment.trim();
    if (this._ttsRequirePrefix) {
      const prefix = this._ttsCommandPrefix;
      if (!prefix || !raw.startsWith(prefix)) return;
      raw = raw.slice(prefix.length).trimStart();
      if (!raw) return;
    }
    if (raw.length < this._ttsMinMessageLength) return;
    if (raw.length > this._ttsMaxCommentLength) return;
    if (this._ttsBlockLetterSpam && /(.)\1{4,}/.test(raw)) return;
    if (this._ttsBlockMentions && (payload.atUser || hasMention(raw))) return;
    if (findBlockedWord(raw, this._ttsBlockedWordsPattern) !== null) return;
    const username = payload.user?.handle?.toLowerCase() ?? "";
    const override = username ? this.ttsOverrideMap.get(username) : undefined;
    const readAsModerator = this._ttsAllowModerators && payload.isModerator === true;
    if (
      !override &&
      !readAsModerator &&
      !ttsAudienceAllows({ allowedUsers: this._ttsAllowedUsers, fanClubMinLevel: this._ttsFanClubMinLevel }, payload)
    ) {
      return;
    }
    const now = Date.now();
    const coolingDown = (last, cooldownMs) => now >= last && now - last < cooldownMs;
    if (username && this._ttsUserCooldownMs > 0) {
      const last = this.ttsUserCooldowns.get(username) ?? 0;
      if (coolingDown(last, this._ttsUserCooldownMs)) return;
      this.ttsUserCooldowns.set(username, now);
    }
    const GLOBAL_COOLDOWN_MS = 500;
    if (coolingDown(this.ttsLastFiredAt, GLOBAL_COOLDOWN_MS)) return;
    this.ttsLastFiredAt = now;
    const voice = this._ttsVoiceLocked
      ? this._ttsEffectiveVoice
      : override?.voice
        ? override.voice
        : this._ttsRandomMode
          ? pickRandomModeVoiceId(this._ttsVoice)
          : override
            ? pickRandomVoiceId(this._ttsLanguage, this._ttsVoice)
            : this._ttsVoice;
    const volume = this._ttsVolume;
    generateTts(raw, voice)
      .then((result) => {
        if (!result.ok) {
          log("warn", "TTS: generation failed", { error: result.error });
          return;
        }
        this.sendToRenderer(IpcChannels.TTS_PLAY, {
          audioBase64: result.base64,
          volume,
          gapMs: this._ttsPlaybackGapMs,
        });
        const entry = {
          trigger: "chat",
          label: `TTS: ${raw.slice(0, 60)}${raw.length > 60 ? "…" : ""}`,
          timestamp: Date.now(),
        };
        this.sendToRenderer(IpcChannels.LIVE_EVENT_LOG, entry);
      })
      .catch((err) => {
        log("warn", "TTS: unexpected error", { error: err instanceof Error ? err.message : String(err) });
      });
  }
  handleChatForCommands(payload, text2) {
    if (!this.config) return;
    if (!text2) return;
    this.executeSoundboardForChat(text2);
    if (this.chatCommandMap.size === 0) return;
    const matches = this.chatCommandMap.get(text2);
    if (!matches || matches.length === 0) return;
    const username = payload.user?.handle?.toLowerCase() ?? "";
    const sender = senderFromUser(payload.user);
    const now = Date.now();
    for (const mapping of matches) {
      if (mapping.subscribersOnly && !payload.isSubscriber) continue;
      if (username && mapping.userCooldownMs > 0) {
        const userKey = `${username}:${mapping.id}`;
        const last = this.chatCommandUserCooldowns.get(userKey) ?? 0;
        if (now - last < mapping.userCooldownMs) continue;
        this.chatCommandUserCooldowns.set(userKey, now);
      }
      if (mapping.cooldownMs > 0) {
        const last = this.chatCommandCooldowns.get(mapping.id) ?? 0;
        if (now - last < mapping.cooldownMs) continue;
        this.chatCommandCooldowns.set(mapping.id, now);
      }
      const recurrence = mapping.recurrence || 1;
      for (let i = 0; i < recurrence; i++) {
        const stagger = i * getRecurrenceStaggerMs(this.config?.engine);
        const skipAudio = i > 0;
        if (stagger > 0) {
          this.scheduleDispatch(
            () => this.executeMapping(mapping, `${sender.nickname} typed ${text2}`, sender, { skipAudio }),
            stagger,
          );
        } else {
          this.executeMapping(mapping, `${sender.nickname} typed ${text2}`, sender, { skipAudio });
        }
      }
    }
  }
  async fireWebhook(mapping, data) {
    const deliveryId = newRequestId();
    const payload = {
      trigger: data.trigger,
      sender: data.sender,
      giftId: data.giftId ?? null,
      giftName: data.giftName ?? null,
      giftCount: data.giftCount ?? null,
      timestamp: Date.now(),
    };
    try {
      const { net } = await import("electron");
      const tokenizedUrl = applyWebhookUrlTokens(mapping.url, {
        nickname: data.nickname,
        username: data.username,
        userPicture: data.userPicture,
      });
      let finalUrl = tokenizedUrl;
      const headers = { [WEBHOOK_DELIVERY_ID_HEADER]: deliveryId };
      const init = {
        method: mapping.method,
        headers,
      };
      if (mapping.method === "POST") {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(payload);
      } else {
        const u = new URL(tokenizedUrl);
        for (const [k, v] of Object.entries(payload)) {
          if (v !== null) u.searchParams.set(k, String(v));
        }
        finalUrl = u.toString();
      }
      const { response, attempts } = await deliverWebhook(
        (url, requestInit) => net.fetch(url, requestInit),
        finalUrl,
        init,
      );
      if (!response.ok) {
        log("warn", "Webhook non-OK response", {
          url: mapping.url,
          mappingId: mapping.id,
          status: response.status,
          attempts,
          deliveryId,
        });
      }
      reportCommandExecution({
        sessionId: this._sessionId,
        mappingId: mapping.id,
        commandCode: "webhook",
        triggerType: toTelemetryTriggerType(data.trigger),
        giftId: data.giftId ?? null,
        status: response.ok ? "dispatched" : "failed",
        error: response.ok ? null : `Webhook returned HTTP ${response.status} after ${attempts} attempt(s)`,
      });
    } catch (err) {
      reportCommandExecution({
        sessionId: this._sessionId,
        mappingId: mapping.id,
        commandCode: "webhook",
        triggerType: toTelemetryTriggerType(data.trigger),
        giftId: data.giftId ?? null,
        status: "failed",
        error: err.message || String(err),
      });
      log("error", "Webhook request failed", {
        url: mapping.url,
        mappingId: mapping.id,
        deliveryId,
        error: err.message || String(err),
      });
    }
  }
  /** Start a periodic sweep that evicts stale entries from long-lived maps. */
  startCleanupTimer() {
    if (this.cleanupTimer) return;
    this.cleanupTimer = setInterval(() => this.sweepStaleMaps(), CLEANUP_INTERVAL_MS);
  }
  /** Remove map/set entries that have outlived their usefulness. */
  sweepStaleMaps() {
    const now = Date.now();
    for (const [mappingId, viewers] of this.shareUserCooldowns) {
      const duration = this.shareMappings.find((mapping) => mapping.id === mappingId)?.userCooldownMs ?? 0;
      for (const [identity, last] of viewers) {
        if (now - last >= duration) viewers.delete(identity);
      }
      if (viewers.size === 0) this.shareUserCooldowns.delete(mappingId);
    }
    for (const [id, ts] of this.soundboardCooldowns) {
      if (now - ts > COOLDOWN_TTL_MS) this.soundboardCooldowns.delete(id);
    }
    for (const [id, ts] of this.jumpscareCooldowns) {
      if (now - ts > COOLDOWN_TTL_MS) this.jumpscareCooldowns.delete(id);
    }
    for (const [id, ts] of this.webhookCooldowns) {
      if (now - ts > COOLDOWN_TTL_MS) this.webhookCooldowns.delete(id);
    }
    for (const [id, ts] of this.ttsUserCooldowns) {
      if (now - ts > COOLDOWN_TTL_MS) this.ttsUserCooldowns.delete(id);
    }
    for (const [id, ts] of this.chatCommandCooldowns) {
      if (now - ts > COOLDOWN_TTL_MS) this.chatCommandCooldowns.delete(id);
    }
    for (const [id, ts] of this.chatCommandUserCooldowns) {
      if (now - ts > COOLDOWN_TTL_MS) this.chatCommandUserCooldowns.delete(id);
    }
    for (const [userId, ts] of this.followedUsers) {
      if (now - ts > FOLLOW_TTL_MS) this.followedUsers.delete(userId);
    }
    for (const [userId, ts] of this.subscribedUsers) {
      if (now - ts > FOLLOW_TTL_MS) this.subscribedUsers.delete(userId);
    }
    for (const [key, entry] of this.likeAccumulator) {
      if (now - entry.lastSeen > LIKE_TTL_MS) this.likeAccumulator.delete(key);
    }
    for (const [key, entry] of this.soundboardLikeAccumulator) {
      if (now - entry.lastSeen > LIKE_TTL_MS) this.soundboardLikeAccumulator.delete(key);
    }
    for (const [key, entry] of this.likeJumpscareAccumulator) {
      if (now - entry.lastSeen > LIKE_TTL_MS) this.likeJumpscareAccumulator.delete(key);
    }
    for (const accumulator of [this.luckyGiftAccumulator, this.luckyLikeAccumulator]) {
      for (const [key, entry] of accumulator) {
        if (now - entry.lastSeen > LIKE_TTL_MS) accumulator.delete(key);
      }
    }
    const luckyTriggers = new Map((this.config?.lucky?.triggers ?? []).map((trigger) => [trigger.id, trigger]));
    for (const [triggerId, last] of this.luckyCooldowns) {
      if (now - last >= (luckyTriggers.get(triggerId)?.cooldownMs ?? 0)) this.luckyCooldowns.delete(triggerId);
    }
    for (const [triggerId, viewers] of this.luckyUserCooldowns) {
      const duration = luckyTriggers.get(triggerId)?.userCooldownMs ?? 0;
      for (const [viewer, last] of viewers) {
        if (now - last >= duration) viewers.delete(viewer);
      }
      if (viewers.size === 0) this.luckyUserCooldowns.delete(triggerId);
    }
  }
  /**
   * Best-effort: enqueue one connection-lifecycle telemetry event for the session's platform.
   * Batched + flushed by the usage-reporter (auth failure drops, transient failure requeues, never
   * throws). Wrapped so a telemetry failure can never break the connection flow.
   */
  emitConnectionEvent(eventType, reason) {
    try {
      reportLiveConnectionEvent({
        sessionId: this._sessionId,
        eventType,
        platform: this.config?.platform ?? "tiktok",
        handle: this.config?.username ?? null,
        reason: reason ?? null,
      });
    } catch {}
  }
  /**
   * DEV-only test harness: inject a synthetic neutral event exactly as if the active session's
   * connector had emitted it — same handlers, same mapping/streak resolution, same command
   * dispatch. Lets the full gift→mapping→command loop run without a live broadcast (e.g. a
   * Jewels-shaped `giftEvent` payload when no gifting-enabled stream is at hand). Requires a
   * connected session; returns false otherwise. The DEV gate lives at the IPC boundary
   * (`live:inject-test-event` refuses outside `import.meta.env.DEV`) — the method itself is
   * ungated so unit tests can drive it.
   */
  injectTestEvent(event, payload) {
    if (!this.config || this.state !== "connected") return false;
    switch (event) {
      case "gift":
        this.handleGift(payload);
        return true;
      case "chat":
        this.handleChat(payload);
        return true;
      case "subscribe":
        this.handleSubscribe(payload);
        return true;
      case "follow":
        this.handleFollow(payload);
        return true;
      case "share":
        this.handleShare(payload);
        return true;
      case "like":
        this.handleLike(payload);
        return true;
      default:
        return false;
    }
  }
  /**
   * Capabilities of the active connector, or — when disconnected — the configured platform's
   * defaults so the renderer always has a sane gate (TikTok when nothing is configured yet).
   */
  get capabilities() {
    return this.connector?.capabilities ?? LIVE_CAPABILITIES[this.config?.platform ?? "tiktok"];
  }
  setState(state, message) {
    this.state = state;
    const status = {
      state,
      message,
      gameId: this.config?.gameId ?? undefined,
      modAuthState: this._modAuthState,
      platform: this.config?.platform ?? "tiktok",
      capabilities: this.capabilities,
    };
    this.sendToRenderer(IpcChannels.LIVE_STATUS, status);
  }
  /** Re-emit the current status — useful after mutating modAuthState post-connect. */
  notifyStatus() {
    this.setState(this.state);
  }
  /**
   * Schedule a deferred dispatch and track its handle so `cleanup()`/`disconnect()` can cancel any
   * still-pending stagger timers on teardown (the app's before-quit calls disconnect()).
   */
  scheduleDispatch(fn, delayMs) {
    const handle = setTimeout(() => {
      this.pendingDispatchTimers.delete(handle);
      fn();
    }, delayMs);
    this.pendingDispatchTimers.add(handle);
  }
  sendToRenderer(channel, data) {
    sendToMainWindow(channel, data);
  }
  cleanup() {
    getMuteWheelEngine().endSession();
    if (this.config?.engine === "keyboard" && this.config.gameId) {
      getKeyboardDispatcher().clearQueueForGame(this.config.gameId);
    }
    this.resetStats();
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    for (const handle of this.pendingDispatchTimers) clearTimeout(handle);
    this.pendingDispatchTimers.clear();
    this.stopLikeGoalSampler();
    if (this.connector) {
      try {
        this.connector.removeAllListeners();
        this.connector.disconnect();
      } catch {}
      this.connector = null;
    }
    this.giftReports.flushAll();
    this.giftReportUnavailableWarned = false;
    this.giftStreaks.clear();
    this.soundboardStreakFired.clear();
    this.jumpscareStreakFired.clear();
    this.followedUsers.clear();
    this.subscribedUsers.clear();
    this.likeAccumulator.clear();
    this.likeJumpscareAccumulator.clear();
    this.resetTopContributors();
    this.latestTotalLikeCount = 0;
    this.likeGoalSeeded = false;
    this.likeGoalBarStates.clear();
    this.runStreamOverlays(() => this.streamOverlays.endStream());
    this.soundboardCooldowns.clear();
    this.soundboardLikeAccumulator.clear();
    this.soundboardChatCommandMap.clear();
    this.jumpscareCooldowns.clear();
    this.webhookCooldowns.clear();
    this.webhookChatCommandMap.clear();
    this.ttsLastFiredAt = 0;
    this.ttsUserCooldowns.clear();
    this.ttsOverrideMap.clear();
    this.chatCommandMap.clear();
    this.chatCommandJumpscareMap.clear();
    this.chatCommandCooldowns.clear();
    this.chatCommandUserCooldowns.clear();
    this.shareUserCooldowns.clear();
    this.giftMappingIndex = emptyGiftIndex();
    this.likeMappings = [];
    this.followerMappings = [];
    this.shareMappings = [];
    this.subscribeMappings = [];
    this.giftSoundboardIndex = emptyGiftIndex();
    this.coinTierSoundboardMappings = [];
    this.likeSoundboardMappings = [];
    this.followerSoundboardMappings = [];
    this.shareSoundboardMappings = [];
    this.giftJumpscareIndex = emptyGiftIndex();
    this.likeJumpscareMappings = [];
    this.followerJumpscareMappings = [];
    this.shareJumpscareMappings = [];
    this.giftWebhookIndex = emptyGiftIndex();
    this.followerWebhookMappings = [];
    this.shareWebhookMappings = [];
    this.commandsById.clear();
    this.commandsByCode.clear();
    this.audioUploadsById.clear();
    this.lucky.reset("disconnect");
    this.luckyGiftIndex = { wheel: emptyGiftIndex(), cards: emptyGiftIndex() };
    this.luckyTriggerLists = { wheel: emptyLuckyTriggerLists(), cards: emptyLuckyTriggerLists() };
    this.luckyChatCommandMap = { wheel: new Map(), cards: new Map() };
    this.luckyActiveTriggerIds.clear();
    this.luckyCooldowns.clear();
    this.luckyUserCooldowns.clear();
    this.luckyGiftAccumulator.clear();
    this.luckyLikeAccumulator.clear();
    this.luckyFeatureOnlyLogged = false;
    this.reconnectAttempts = 0;
    this.reconnectStartedAt = null;
    this.reconnectPolicy = DEFAULT_RECONNECT_POLICY;
    this._sessionId = null;
    this._onGift = null;
  }
}
let instance = null;

export function getLiveManager() {
  if (!instance) {
    instance = new LiveManager();
  }
  return instance;
}

export function getLuckyOrchestrator() {
  return getLiveManager().lucky;
}
