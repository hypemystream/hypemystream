import { LIVE_CAPABILITIES } from "../../shared/game-types";
import { EventEmitter } from "node:events";
export const API_BASE = "https://youtube.googleapis.com/youtube/v3";
export const STREAM_RETRY_DELAY_MS = 2000;
export const MAX_CONSECUTIVE_STREAM_FAILURES = 3;
export const COMBO_TTL_MS = 10 * 60000;
export const SEEN_MESSAGE_CAP = 4096;

export function ytJewelGiftId(giftName) {
  const slug = giftName
    .toLowerCase()
    .normalize("NFKD")
    .replace(new RegExp("\\p{M}", "gu"), "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `yt:gift:${slug || "unknown"}`;
}

export function ytSuperChatGiftId(tier) {
  return `yt:superchat:t${clampTier(tier)}`;
}

export function ytSuperStickerGiftId(tier) {
  return `yt:supersticker:t${clampTier(tier)}`;
}

export const YT_GIFT_MEMBERSHIP_ID = "yt:gift-membership";

export function clampTier(tier) {
  const n = Number(tier);
  return Number.isInteger(n) && n >= 1 && n <= 7 ? n : 1;
}

export function userFromAuthorDetails(a) {
  if (!a) return null;
  const displayName = a.displayName ?? null;
  return {
    id: a.channelId ?? null,
    handle: displayName?.startsWith("@") ? displayName.slice(1) : null,
    displayName,
    avatar: a.profileImageUrl ?? null,
  };
}

export function toAmount(micros) {
  const n = Number(micros ?? 0);
  return Number.isFinite(n) ? n / 1000000 : 0;
}

export function atomicGift(giftId, giftName, value, giftImageUrl, user) {
  return { giftId, giftName, giftType: 0, repeatCount: 1, repeatEnd: true, value, giftImageUrl, user };
}

export function chatPayloadFromMessage(msg) {
  const comment = msg.snippet?.textMessageDetails?.messageText ?? msg.snippet?.displayMessage ?? "";
  return {
    comment,
    atUser: /@[\w.]+/.test(comment),
    isFollower: false,
    // YouTube live chat exposes no per-viewer follow signal.
    isSubscriber: Boolean(msg.authorDetails?.isChatSponsor),
    user: userFromAuthorDetails(msg.authorDetails),
  };
}

export function giftPayloadFromSuperChat(msg) {
  const d = msg.snippet?.superChatDetails;
  const tier = clampTier(d?.tier);
  const display = d?.amountDisplayString ?? "";
  return atomicGift(
    ytSuperChatGiftId(tier),
    display ? `Super Chat ${display}` : `Super Chat (Tier ${tier})`,
    { amount: toAmount(d?.amountMicros), unit: "currency" },
    null,
    userFromAuthorDetails(msg.authorDetails),
  );
}

export function giftPayloadFromSuperSticker(msg) {
  const d = msg.snippet?.superStickerDetails;
  const tier = clampTier(d?.tier);
  const display = d?.amountDisplayString ?? "";
  return atomicGift(
    ytSuperStickerGiftId(tier),
    display ? `Super Sticker ${display}` : `Super Sticker (Tier ${tier})`,
    { amount: toAmount(d?.amountMicros), unit: "currency" },
    null,
    // The official API references stickers by id only — no image URL is exposed.
    userFromAuthorDetails(msg.authorDetails),
  );
}

export function giftPayloadFromMembershipGifting(msg) {
  const d = msg.snippet?.membershipGiftingDetails;
  const count =
    Number.isInteger(d?.giftMembershipsCount) && Number(d?.giftMembershipsCount) > 0
      ? Number(d?.giftMembershipsCount)
      : 1;
  return atomicGift(
    YT_GIFT_MEMBERSHIP_ID,
    `Gifted ${count} membership${count === 1 ? "" : "s"}`,
    { amount: 0, unit: "currency" },
    null,
    userFromAuthorDetails(msg.authorDetails),
  );
}

export function socialPayloadFromMessage(msg) {
  return { user: userFromAuthorDetails(msg.authorDetails) };
}

export class YouTubeMessageMapper {
  seenMessageIds = new Set();
  comboByMessageId = new Map();
  map(msg, now = Date.now()) {
    const type = msg.snippet?.type ?? "";
    if (type === "chatEndedEvent") return [{ event: "end" }];
    if (type === "giftEvent") return this.mapGiftEvent(msg, now);
    const id = msg.id ?? null;
    if (id) {
      if (this.seenMessageIds.has(id)) return [];
      this.seenMessageIds.add(id);
      if (this.seenMessageIds.size > SEEN_MESSAGE_CAP) {
        const oldest = this.seenMessageIds.values().next().value;
        if (oldest !== undefined) this.seenMessageIds.delete(oldest);
      }
    }
    switch (type) {
      case "textMessageEvent":
        return [{ event: "chat", payload: chatPayloadFromMessage(msg) }];
      case "superChatEvent":
        return [{ event: "gift", payload: giftPayloadFromSuperChat(msg) }];
      case "superStickerEvent":
        return [{ event: "gift", payload: giftPayloadFromSuperSticker(msg) }];
      case "membershipGiftingEvent":
        return [{ event: "gift", payload: giftPayloadFromMembershipGifting(msg) }];
      case "newSponsorEvent":
      case "memberMilestoneChatEvent":
        return [{ event: "subscribe", payload: socialPayloadFromMessage(msg) }];
      default:
        return [];
    }
  }
  mapGiftEvent(msg, now) {
    this.pruneCombos(now);
    const details = msg.snippet?.giftEventDetails;
    const meta = details?.giftMetadata ?? details;
    const giftName = meta?.giftName || "Gift";
    const comboCount = Number(meta?.comboCount ?? 0);
    const cumulativeUnits = Number.isFinite(comboCount) && comboCount > 0 ? comboCount : 1;
    const id = msg.id ?? null;
    let newUnits = cumulativeUnits;
    if (id) {
      const prev = this.comboByMessageId.get(id)?.units ?? 0;
      newUnits = Math.max(0, cumulativeUnits - prev);
      this.comboByMessageId.set(id, { units: Math.max(prev, cumulativeUnits), lastSeen: now });
    }
    if (newUnits === 0) return [];
    const jewels = Number(meta?.jewelsAmount ?? 0);
    const payload = atomicGift(
      ytJewelGiftId(giftName),
      giftName,
      { amount: Number.isFinite(jewels) ? jewels : 0, unit: "jewels" },
      meta?.giftUrl ?? null,
      userFromAuthorDetails(msg.authorDetails),
    );
    return Array.from({ length: newUnits }, () => ({ event: "gift", payload }));
  }
  pruneCombos(now) {
    for (const [id, entry] of this.comboByMessageId) {
      if (now - entry.lastSeen > COMBO_TTL_MS) this.comboByMessageId.delete(id);
    }
  }
}

export function extractJsonObjects(buffer) {
  const objects = [];
  let depth = 0;
  let inString = false;
  let escaped = false;
  let start = -1;
  let consumedThrough = 0;
  for (let i = 0; i < buffer.length; i++) {
    const ch = buffer[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && start >= 0) {
        try {
          objects.push(JSON.parse(buffer.slice(start, i + 1)));
        } catch {
          return { objects, rest: buffer.slice(start) };
        }
        consumedThrough = i + 1;
        start = -1;
      }
    }
  }
  return {
    objects,
    rest: depth === 0 ? buffer.slice(consumedThrough) : buffer.slice(start >= 0 ? start : consumedThrough),
  };
}

export function resolveCredentialHeaders(env = process.env) {
  const oauth = env.YT_OAUTH_TOKEN;
  if (oauth) return { authorization: `Bearer ${oauth}` };
  const key = env.YT_API_KEY;
  if (key) return { "x-goog-api-key": key };
  throw new Error("YouTube requires YT_API_KEY (dev-only env var); packaged builds do not include YouTube credentials");
}

export async function readApiError(res) {
  let detail = "";
  try {
    const body = await res.json();
    const reason = body.error?.errors?.[0]?.reason ?? "";
    const message = body.error?.message ?? body.error?.errors?.[0]?.message ?? "";
    detail = [reason, message].filter(Boolean).join(" — ");
  } catch {}
  return `YouTube API HTTP ${res.status}${detail ? `: ${detail}` : ""}`;
}

export class YouTubeLiveConnector {
  constructor(handle) {
    this.handle = handle;
  }
  platform = "youtube";
  capabilities = LIVE_CAPABILITIES.youtube;
  emitter = new EventEmitter();
  mapper = new YouTubeMessageMapper();
  abort = null;
  running = false;
  pageToken = "";
  on(event, handler) {
    this.emitter.on(event, handler);
  }
  async connect() {
    const headers = resolveCredentialHeaders();
    const videoId = await this.resolveVideoId(this.handle.trim());
    const liveChatId = await this.fetchActiveLiveChatId(videoId, headers);
    this.running = true;
    this.abort = new AbortController();
    this.pageToken = "";
    void this.streamLoop(liveChatId, headers);
  }
  disconnect() {
    this.running = false;
    this.abort?.abort();
  }
  removeAllListeners() {
    this.disconnect();
    this.emitter.removeAllListeners();
  }
  /** Resolve the connect target: an 11-char video id, a watch/live/short URL, or an @handle. */
  async resolveVideoId(target) {
    if (/^[\w-]{11}$/.test(target)) return target;
    const fromUrl = target.match(/(?:v=|youtu\.be\/|\/live\/|\/shorts\/)([\w-]{11})/);
    if (fromUrl) return fromUrl[1];
    const handle = target.replace(/^@/, "");
    const res = await fetch(`https://www.youtube.com/@${encodeURIComponent(handle)}/live`, {
      redirect: "follow",
      headers: { "user-agent": "Mozilla/5.0", "accept-language": "en" },
    });
    const html = await res.text();
    const canonical = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/);
    if (!canonical) throw new Error(`@${handle} is not live right now (no active broadcast found)`);
    return canonical[1];
  }
  async fetchActiveLiveChatId(videoId, headers) {
    const res = await fetch(`${API_BASE}/videos?part=liveStreamingDetails,snippet&id=${videoId}`, { headers });
    if (!res.ok) throw new Error(await readApiError(res));
    const body = await res.json();
    const item = body.items?.[0];
    if (!item) throw new Error(`YouTube stream not found (video ${videoId})`);
    const chatId = item.liveStreamingDetails?.activeLiveChatId;
    if (!chatId) {
      throw new Error(
        item.snippet?.liveBroadcastContent === "live"
          ? "live chat is disabled or not accessible for this stream"
          : "this YouTube stream is not live right now",
      );
    }
    return chatId;
  }
  streamUrl(liveChatId) {
    return `${API_BASE}/liveChat/messages/stream?liveChatId=${encodeURIComponent(liveChatId)}&part=id,snippet,authorDetails&maxResults=2000${this.pageToken ? `&pageToken=${this.pageToken}` : ""}`;
  }
  /**
   * The long-lived read loop. The server recycles each streamed connection after ~10s — that is
   * normal transport behavior, absorbed here by resuming with `nextPageToken`. Only consecutive
   * hard failures (network, non-OK responses) escalate to `error` + `dropped` so the manager's
   * 3-attempt reconnect budget is spent on real outages, not routine recycles.
   */
  async streamLoop(liveChatId, headers) {
    let consecutiveFailures = 0;
    while (this.running) {
      let res;
      try {
        res = await fetch(this.streamUrl(liveChatId), { headers, signal: this.abort?.signal });
      } catch (err) {
        if (!this.running) return;
        if (++consecutiveFailures >= MAX_CONSECUTIVE_STREAM_FAILURES) {
          this.emitError(err);
          this.emitter.emit("dropped");
          return;
        }
        await delay(STREAM_RETRY_DELAY_MS);
        continue;
      }
      if (!res.ok) {
        if (!this.running) return;
        const detail = await readApiError(res);
        if (/ended/i.test(detail)) {
          this.running = false;
          this.emitter.emit("end");
          return;
        }
        if (++consecutiveFailures >= MAX_CONSECUTIVE_STREAM_FAILURES || /quota/i.test(detail)) {
          this.emitError(new Error(detail));
          this.emitter.emit("dropped");
          return;
        }
        await delay(STREAM_RETRY_DELAY_MS);
        continue;
      }
      consecutiveFailures = 0;
      let suppressBacklog = this.pageToken === "";
      try {
        if (!res.body) throw new Error("YouTube stream returned no body");
        let buffer = "";
        const decoder = new TextDecoder();
        for await (const chunk of res.body) {
          buffer += decoder.decode(chunk, { stream: true });
          const { objects, rest } = extractJsonObjects(buffer);
          buffer = rest;
          for (const obj of objects) {
            const done = this.consumeResponse(obj, suppressBacklog);
            suppressBacklog = false;
            if (done) return;
          }
        }
      } catch (err) {
        if (!this.running) return;
        if (++consecutiveFailures >= MAX_CONSECUTIVE_STREAM_FAILURES) {
          this.emitError(err);
          this.emitter.emit("dropped");
          return;
        }
        await delay(STREAM_RETRY_DELAY_MS);
      }
    }
  }
  /** Dispatch one streamed response object. Returns true when the loop should stop (stream ended). */
  consumeResponse(obj, suppressEmission) {
    this.pageToken = typeof obj.nextPageToken === "string" ? obj.nextPageToken : this.pageToken;
    const items = Array.isArray(obj.items) ? obj.items : [];
    for (const msg of items) {
      for (const mapped of this.mapper.map(msg)) {
        if (mapped.event === "end") {
          this.running = false;
          this.emitter.emit("end");
          return true;
        }
        if (!suppressEmission) this.emitter.emit(mapped.event, mapped.payload);
      }
    }
    if (obj.offlineAt) {
      this.running = false;
      this.emitter.emit("end");
      return true;
    }
    return false;
  }
  emitError(err) {
    this.emitter.emit("error", err instanceof Error ? err : new Error(String(err)));
  }
  classifyError(err) {
    const msg = (err?.message ?? "").toLowerCase();
    if (!msg) return "Failed to connect to YouTube live";
    if (msg.includes("requires yt_api_key")) return "YouTube requires YT_API_KEY (dev only) — set it and restart";
    if (msg.includes("quota")) return "YouTube API quota exceeded — try again after the daily reset";
    if (
      msg.includes("api key not valid") ||
      msg.includes("keyinvalid") ||
      msg.includes("api_key") ||
      msg.includes("unauthorized") ||
      msg.includes("http 401")
    )
      return "YouTube API credentials invalid — check YT_API_KEY";
    if (msg.includes("rate") || msg.includes("too quickly") || msg.includes("too many"))
      return "Too many requests to YouTube — try again shortly";
    if (msg.includes("not live") || msg.includes("no active broadcast") || msg.includes("offline"))
      return "YouTube channel is not live right now";
    if (msg.includes("chat is disabled") || msg.includes("livechatdisabled") || msg.includes("not accessible"))
      return "Live chat is disabled for this stream";
    if (
      msg.includes("forbidden") ||
      msg.includes("permission") ||
      msg.includes("members-only") ||
      msg.includes("private")
    )
      return "This YouTube live chat is not accessible (private or members-only)";
    if (msg.includes("not found") || msg.includes("unavailable") || msg.includes("does not exist"))
      return "YouTube channel or stream not found";
    if (msg.includes("network") || msg.includes("fetch") || msg.includes("timeout") || msg.includes("econn"))
      return "Connection failed — check your internet";
    return err?.message || "Failed to connect to YouTube live";
  }
}

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
