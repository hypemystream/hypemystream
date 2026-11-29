import { isTriggerSupported } from "../../../data/live";
import { JUMPSCARE_MAPPING_LIMITS, clampToLimit, SOUNDBOARD_MAPPING_LIMITS } from "@hms/api-contract";

const TRIGGERS = ["gift", "follower", "share", "like", "chat_command"];

export const COIN_TIERS = [
  { min: 1, max: 99 },
  { min: 100, max: 499 },
  { min: 500, max: 999 },
  { min: 1000, max: 4999 },
  { min: 5000, max: null },
];

export function inCoinRange(value, min, max) {
  return value >= min && (max == null || value <= max);
}

export function coinRangeShort(min, max) {
  return max == null ? `${min.toLocaleString()}+` : `${min.toLocaleString()}–${max.toLocaleString()}`;
}

export function coinRangeName(min, max, platform, t) {
  const range = coinRangeShort(min, max);
  return platform === "youtube"
    ? t("Any gift worth {range} Jewels", { range })
    : t("Any gift worth {range} coins", { range });
}

export const LIKE_STEPS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 300];
export const WAIT_PRESETS = [0, 5000, 30000, 60000];
export const SCARE_DURATION = { min: 500, max: 15000, step: 100 };
export const SCARE_SIZE = { min: JUMPSCARE_MAPPING_LIMITS.mediaSize.min, max: JUMPSCARE_MAPPING_LIMITS.mediaSize.max };
export const IMAGE_MAX_MB = 20;
export const FADE_IN_S = 0.15;
export const FADE_OUT_S = 0.3;

export function supportedTriggers(caps) {
  return TRIGGERS.filter((trigger) => isTriggerSupported(trigger, caps));
}

export function forPlatform(rows, platform) {
  return rows.filter((row) => (row.platform ?? "tiktok") === platform);
}

export function waitFromSeconds(text) {
  const seconds = Number(text);
  return clampToLimit(Number.isFinite(seconds) ? seconds * 1000 : 0, SOUNDBOARD_MAPPING_LIMITS.cooldownMs, 0);
}

export function isWaitPreset(ms) {
  return WAIT_PRESETS.includes(ms);
}

export function secondsText(ms) {
  return (ms / 1000).toFixed(1);
}

export function waitText(ms, t) {
  if (ms >= 3600000 && ms % 3600000 === 0) return t("{n} h", { n: ms / 3600000 });
  if (ms >= 60000 && ms % 60000 === 0) return t("{n} min", { n: ms / 60000 });
  const s = ms / 1000;
  return t("{n} s", { n: Number.isInteger(s) ? s : s.toFixed(1) });
}

export function sizeText(bytes, t) {
  if (bytes < 1024 * 1024) return t("{size} KB", { size: (bytes / 1024).toFixed(0) });
  return t("{size} MB", { size: (bytes / (1024 * 1024)).toFixed(1) });
}

export function clockText(seconds) {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function priceText(value, platform, t) {
  const n = value.toLocaleString();
  if (platform === "youtube") return value === 1 ? t("{count} Jewel", { count: n }) : t("{count} Jewels", { count: n });
  return value === 1 ? t("{count} coin", { count: n }) : t("{count} coins", { count: n });
}

export function mappingName(m, gifts, t, tGift, platform = "tiktok") {
  switch (m.trigger) {
    case "gift": {
      const gift = m.giftId ? gifts.get(m.giftId) : undefined;
      return gift ? tGift(gift.name) : t("Any gift");
    }
    case "follower":
      return t("New follower");
    case "share":
      return t("Stream share");
    case "like":
      return t("Every {count} likes", { count: m.likesRequired });
    case "chat_command":
      return m.chatCommand ? t("Chat “{command}”", { command: m.chatCommand }) : t("Chat word");
    case "gift_value":
      return coinRangeName(m.minCoins ?? 1, m.maxCoins ?? null, platform, t);
  }
}

export function isUnavailable(m, gifts) {
  return m.trigger === "gift" && !!m.giftId && gifts.get(m.giftId)?.availability === "unavailable";
}

const GIFT_GLOWS = ["255 72 96", "255 140 120", "150 110 255", "255 170 80", "255 120 190", "80 200 150", "92 150 255"];

export function glowFor(m) {
  switch (m.trigger) {
    case "follower":
      return "92 150 255";
    case "like":
      return "255 92 128";
    case "share":
      return "80 200 150";
    case "chat_command":
      return "176 128 255";
    default: {
      const key = m.giftId ?? "any";
      let h = 0;
      for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      return GIFT_GLOWS[h % GIFT_GLOWS.length];
    }
  }
}

export function pickerGifts(gifts, chosenId) {
  return gifts.filter((g) => g.isActive || g.id === chosenId).sort((a, b) => a.coinValue - b.coinValue);
}

export const PRICE_BANDS = ["all", "one", "low", "mid", "high"];

export function inBand(value, band) {
  switch (band) {
    case "one":
      return value <= 1;
    case "low":
      return value >= 2 && value <= 99;
    case "mid":
      return value >= 100 && value <= 999;
    case "high":
      return value >= 1000;
    default:
      return true;
  }
}

export function searchGifts(gifts, query, tGift) {
  const q = query.trim().toLowerCase();
  if (!q) return [...gifts];
  return gifts.filter((g) => g.name.toLowerCase().includes(q) || tGift(g.name).toLowerCase().includes(q));
}

export function pictureName(url) {
  // Self-hosted uploads are data: URLs, which carry no file name (the last "/" falls inside the base64).
  if (!url || url.startsWith("data:")) return null;
  const file = url.split(/[?#]/)[0].split("/").pop();
  if (!file) return null;
  try {
    return decodeURIComponent(file);
  } catch {
    return file;
  }
}

export function shownPictureName(url) {
  const name = pictureName(url);
  return name && !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(name) ? name : null;
}

export function usesOf(audioId, src) {
  return {
    soundboard: src.soundboard.filter((m) => m.audioUploadId === audioId),
    jumpscares: src.jumpscares.filter((m) => m.audioUploadId === audioId),
    games: src.games
      .map((g) => ({
        gameId: g.gameId,
        name: g.name,
        count: g.mappings.filter((m) => m.audioUploadId === audioId).length,
      }))
      .filter((g) => g.count > 0),
    webhooks: src.webhooks.filter((w) => w.audioUploadId === audioId).length,
  };
}

export function usesTotal(u) {
  return u.soundboard.length + u.jumpscares.length + u.games.reduce((n, g) => n + g.count, 0) + u.webhooks;
}

export function usageText(u, t, tCount) {
  const parts = [];
  if (u.soundboard.length > 0) parts.push(t("Soundboard"));
  if (u.jumpscares.length > 0) parts.push(tCount(u.jumpscares.length, "{count} jumpscare", "{count} jumpscares"));
  for (const g of u.games) parts.push(g.name);
  if (u.webhooks > 0) parts.push(tCount(u.webhooks, "{count} webhook", "{count} webhooks"));
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function sortSounds(list, sort) {
  const out = [...list];
  switch (sort) {
    case "oldest":
      return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    case "name":
      return out.sort((a, b) => a.originalName.localeCompare(b.originalName));
    case "largest":
      return out.sort((a, b) => b.sizeBytes - a.sizeBytes);
    default:
      return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}

export function newSoundDraft(preset = {}) {
  return {
    id: null,
    trigger: "gift",
    giftId: null,
    audioUploadId: null,
    volume: 1,
    likesRequired: 15,
    chatCommand: "",
    cooldownMs: 0,
    enabled: true,
    giftMode: "one",
    minCoins: 100,
    maxCoins: 499,
    ...preset,
  };
}

export function soundDraftOf(m) {
  const byValue = m.trigger === "gift_value";
  return {
    id: m.id,
    trigger: byValue ? "gift" : m.trigger,
    giftId: byValue ? null : m.giftId,
    audioUploadId: m.audioUploadId,
    volume: m.volume,
    likesRequired: m.likesRequired,
    chatCommand: m.chatCommand ?? "",
    cooldownMs: m.cooldownMs ?? 0,
    enabled: m.enabled,
    giftMode: byValue ? "value" : "one",
    minCoins: byValue ? (m.minCoins ?? 1) : 100,
    maxCoins: byValue ? (m.maxCoins ?? null) : 499,
  };
}

export function newScareDraft(preset = {}) {
  return {
    ...newSoundDraft(),
    mediaUrl: null,
    mediaType: "image",
    displayDurationMs: 3000,
    mediaSize: 100,
    ...preset,
  };
}

export function scareDraftOf(m) {
  return {
    id: m.id,
    trigger: m.trigger,
    giftId: m.giftId,
    audioUploadId: m.audioUploadId,
    volume: m.volume,
    likesRequired: m.likesRequired,
    chatCommand: m.chatCommand ?? "",
    cooldownMs: m.cooldownMs ?? 0,
    enabled: m.enabled,
    giftMode: "one",
    minCoins: 100,
    maxCoins: 499,
    mediaUrl: m.mediaUrl,
    mediaType: m.mediaType,
    displayDurationMs: m.displayDurationMs,
    mediaSize: m.mediaSize,
  };
}

export function coinRangeOk(d) {
  return Number.isInteger(d.minCoins) && d.minCoins >= 1 && (d.maxCoins == null || d.maxCoins >= d.minCoins);
}

export function isByValue(d) {
  return d.trigger === "gift" && d.giftMode === "value";
}

export function soundProblems(d) {
  const out = [];
  if (isByValue(d) && !coinRangeOk(d)) out.push("coins");
  if (d.trigger === "chat_command" && !d.chatCommand.trim()) out.push("chat");
  if (d.trigger === "like" && (!d.likesRequired || d.likesRequired < 1)) out.push("likes");
  if (!d.audioUploadId) out.push("sound");
  return out;
}

export function scareProblems(d) {
  const out = [];
  if (d.trigger === "chat_command" && !d.chatCommand.trim()) out.push("chat");
  if (!d.mediaUrl && !d.audioUploadId) out.push("media");
  return out;
}

export function soundPayload(d) {
  const byValue = isByValue(d);
  return {
    trigger: byValue ? "gift_value" : d.trigger,
    giftId: d.trigger === "gift" && !byValue ? d.giftId : null,
    audioUploadId: d.audioUploadId,
    volume: d.volume,
    likesRequired: d.likesRequired,
    chatCommand: d.trigger === "chat_command" ? d.chatCommand.trim() : null,
    cooldownMs: d.cooldownMs,
    // only a coin-value key carries a range (switching away clears it on the server)
    ...(byValue ? { minCoins: d.minCoins, maxCoins: d.maxCoins } : {}),
  };
}

export function coinOverlaps(d, mappings) {
  return mappings.filter((m) => {
    if (m.trigger !== "gift_value" || m.id === d.id || m.minCoins == null) return false;
    const aTop = d.maxCoins ?? Number.POSITIVE_INFINITY;
    const bTop = m.maxCoins ?? Number.POSITIVE_INFINITY;
    return d.minCoins <= bTop && m.minCoins <= aTop;
  });
}

export function scarePayload(d) {
  return {
    trigger: d.trigger,
    giftId: d.trigger === "gift" ? d.giftId : null,
    audioUploadId: d.audioUploadId,
    mediaUrl: d.mediaUrl,
    mediaType: d.mediaType,
    volume: d.volume,
    displayDurationMs: d.displayDurationMs,
    mediaSize: d.mediaSize,
    cooldownMs: d.cooldownMs,
    likesRequired: d.likesRequired,
    chatCommand: d.trigger === "chat_command" ? d.chatCommand.trim() : null,
  };
}

export function withTrigger(d, trigger) {
  return { ...d, trigger, giftId: trigger === "gift" ? d.giftId : null };
}

export function isDirty(d, base) {
  return Object.keys(d).some((k) => d[k] !== base[k]);
}
