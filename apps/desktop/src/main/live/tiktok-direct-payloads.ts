/**
 * TikTok LIVE messages (as decoded by tiktok-live-connector) turned into the payloads the live manager consumes:
 * the same shapes the cloud relay sent to tiktok-connector.ts (gift, like, chat, follow, share), plus join/viewers.
 * Pure functions, no network: unit-tested in tiktok-direct-payloads.test.ts.
 */

const firstUrl = (image) => image?.urlList?.[0] ?? image?.url_list?.[0] ?? null;

/** TikTok's id of one message: the same message seen twice has the same id, so consumers can drop repeats. */
export function msgIdOf(m) {
  const id = m?.common?.msgId ?? m?.msgId;
  return id !== undefined && id !== null && id !== "" && String(id) !== "0" ? String(id) : undefined;
}

/** TikTok's badges on a viewer (`badgeList`; older payloads: `badges`). sceneType 8 = gifter level, 10 = fan club. */
const badgesOf = (u) => (Array.isArray(u?.badgeList) ? u.badgeList : Array.isArray(u?.badges) ? u.badges : []);
const sceneOf = (b) => Number(b?.sceneType ?? b?.badgeScene ?? -1);
const badgeIconUri = (b) => String(b?.combine?.icon?.uri ?? b?.image?.image?.uri ?? "");
const positive = (n) => {
  const v = Number(n);
  return Number.isInteger(v) && v > 0 && v < 1000 ? v : undefined;
};

/**
 * The viewer's level in this streamer's fan club. Chat often no longer carries `fansClub`; the fan club badge
 * (sceneType 10) only gives the level's tier in its icon ("…fans_badge_icon_lv30_v2.png" for levels 30+), so that
 * tier's floor is used: it never lets a viewer past a "from level N" rule they are below.
 */
export function fanClubLevelOf(u) {
  const data = u?.fansClub?.data;
  if (data && Number(data.userFansClubStatus) === 1) {
    const exact = positive(data.level);
    if (exact) return exact;
  }
  const badge = badgesOf(u).find((b) => sceneOf(b) === 10);
  if (!badge) return undefined;
  const tier = /fans_badge_icon_lv(\d+)/i.exec(badgeIconUri(badge))?.[1];
  return positive(tier) ?? 1;
}

/** The viewer's TikTok gifter level: payGrade when it has one, else the level badge (sceneType 8, its number). */
export function gifterLevelOf(u) {
  const paid = positive(u?.payGrade?.level);
  if (paid) return paid;
  const badge = badgesOf(u).find((b) => sceneOf(b) === 8);
  if (!badge) return undefined;
  return (
    positive(String(badge?.combine?.str ?? "").trim()) ??
    positive(/grade_badge_icon_lite_lv(\d+)/i.exec(badgeIconUri(badge))?.[1])
  );
}

export function toUser(u, identity) {
  if (!u) return null;
  const handle = u.displayId || u.uniqueId || null;
  const id = u.idStr || u.id || u.userId || handle;
  if (!id && !handle && !u.nickname) return null;
  const fanClubLevel = fanClubLevelOf(u);
  const gifterLevel = gifterLevelOf(u);
  return {
    id: id ? String(id) : null,
    handle,
    displayName: u.nickname || handle,
    avatar: firstUrl(u.avatarThumb) ?? firstUrl(u.profilePicture),
    isModerator: Boolean(identity?.isModeratorOfAnchor),
    isSubscriber: Boolean(identity?.isSubscriberOfAnchor),
    isFollower: Boolean(identity?.isFollowerOfAnchor),
    ...(fanClubLevel ? { fanClubLevel } : {}),
    ...(gifterLevel ? { gifterLevel } : {}),
  };
}

/**
 * One gift message. Streakable gifts (type 1) arrive again and again with a growing repeatCount and end with
 * repeatEnd; every other gift is complete in its single message, so it always counts as the streak's end.
 */
export function giftPayload(m) {
  const gift = m.gift ?? m.extendedGiftInfo ?? {};
  const giftType = Number(gift.type ?? m.giftType ?? 0);
  const groupId = m.groupId && String(m.groupId) !== "0" ? String(m.groupId) : undefined;
  return {
    giftId: String(m.giftId || gift.id || ""),
    giftName: gift.name || m.giftName || null,
    giftType,
    repeatCount: Math.max(1, Number(m.repeatCount) || 1),
    repeatEnd: Boolean(Number(m.repeatEnd ?? 0)) || giftType !== 1,
    value: { amount: Number(gift.diamondCount ?? gift.diamond_count ?? m.diamondCount ?? 0) || 0, unit: "diamonds" },
    giftImageUrl: firstUrl(gift.image) ?? firstUrl(gift.icon),
    providerGroupId: groupId,
    eventId: msgIdOf(m) ?? (m.logId || undefined),
    user: toUser(m.user, m.userIdentity),
  };
}

export function likePayload(m) {
  const total = Number(m.total ?? m.totalLikeCount);
  return {
    likeCount: Number(m.count ?? m.likeCount ?? 0) || 0,
    roomTotal: Number.isFinite(total) && total > 0 ? total : null,
    eventId: msgIdOf(m),
    user: toUser(m.user, m.userIdentity),
  };
}

export function chatPayload(m) {
  const comment = String(m.content ?? m.comment ?? "");
  const identity = m.userIdentity;
  const user = toUser(m.user, identity);
  const mention = m.atUser && (m.atUser.nickname || m.atUser.displayId || m.atUser.uniqueId) ? m.atUser : null;
  return {
    comment,
    atUser: Boolean(mention) || /@[\w.]+/.test(comment),
    /** Who the message @mentions (TikTok sends it separately; display names may contain spaces/emoji). */
    mentioned: mention
      ? { displayName: mention.nickname || null, handle: mention.displayId || mention.uniqueId || null }
      : null,
    isFollower: Boolean(identity?.isFollowerOfAnchor),
    isSubscriber: Boolean(identity?.isSubscriberOfAnchor),
    isModerator: Boolean(identity?.isModeratorOfAnchor),
    // The TTS audience filter reads the fan club level off the chat payload itself.
    ...(user?.fanClubLevel ? { fanClubLevel: user.fanClubLevel } : {}),
    eventId: msgIdOf(m),
    user,
  };
}

/** Follow, share and join (member) messages. */
export const socialPayload = (m) => ({ eventId: msgIdOf(m), user: toUser(m.user, m.userIdentity) });

export function viewersPayload(m) {
  const viewerCount = Number(m?.viewerCount ?? m?.total);
  return Number.isFinite(viewerCount) && viewerCount >= 0 ? { viewerCount } : null;
}

/** A TikTok message written before `cutoff` (common.createTime, in ms or s). Messages without a time count as new. */
export function isOlderThan(m, cutoff) {
  let t = Number(m?.common?.createTime ?? m?.createTime);
  if (!Number.isFinite(t) || t <= 0) return false;
  if (t < 1e12) t *= 1000;
  return t < cutoff;
}

/**
 * Chat messages already handed to the app, per streamer (msgId → time). TikTok sends a batch of recent messages to
 * every new connection, so a reconnect would otherwise read old chat aloud and replay chat commands.
 */
const SEEN_TTL_MS = 3 * 60000;
const SEEN_MAX = 20000;
const seenChat = new Map();
export function firstSighting(scope, m, now = Date.now()) {
  const msgId = msgIdOf(m);
  if (!msgId) return true;
  const key = `${scope}:${msgId}`;
  const at = seenChat.get(key);
  if (at !== undefined && now - at < SEEN_TTL_MS) return false;
  seenChat.set(key, now);
  if (seenChat.size > SEEN_MAX) {
    for (const [k, t] of seenChat) {
      if (now - t < SEEN_TTL_MS && seenChat.size <= SEEN_MAX * 0.8) break;
      seenChat.delete(k);
    }
  }
  return true;
}

export function resetSeenChat() {
  seenChat.clear();
}

export const SIGN_KEY_SETTINGS_HINT = "Add or check your Euler Stream sign key in Settings → TikTok LIVE.";

/** The sign server's own text, without the ASCII box tiktok-live-connector draws around it. */
export function shortReason(message) {
  const text = String(message ?? "")
    .split("\n")
    .map((line) => line.replace(/^[\s|+-]+|[\s|+-]+$/g, ""))
    .filter((line) => line && line !== "SIGN SERVER MESSAGE")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 220 ? `${text.slice(0, 220)}…` : text;
}

/** What the streamer is told when connecting to TikTok directly failed. */
export function classifyDirectConnectError(err, { handle = null, hasSignKey = false } = {}) {
  const name = String(err?.name ?? err?.constructor?.name ?? "");
  const raw = typeof err === "string" ? err : String(err?.message ?? "");
  const lower = raw.toLowerCase();
  const who = handle ? `@${String(handle).replace(/^@+/, "")}` : "This account";
  const refused = (what) =>
    `The TikTok signing service (Euler Stream) refused ${what}: ${shortReason(raw)} ${SIGN_KEY_SETTINGS_HINT}`;
  if (lower.includes("cancelled")) return "Connection was cancelled";
  if (name === "AlreadyConnectingError" || lower.includes("already connecting"))
    return "Already connecting — please wait";
  if (name === "InvalidUniqueIdError" || (lower.includes("invalid") && lower.includes("uniqueid")))
    return "Invalid TikTok username";
  if (name === "UserOfflineError" || /isn't online|is not online|not live|live has ended|missing room ?id/.test(lower))
    return `${who} isn't LIVE on TikTok right now. Start your LIVE first, then connect.`;
  if (lower.includes("failed to retrieve room id"))
    return `Couldn't find a TikTok LIVE for ${who}. Check your username and that you're LIVE, then try again.`;
  if (name === "SignatureRateLimitError" || /\[rate limited\]|too many connections/.test(lower))
    return hasSignKey
      ? "Your Euler Stream sign key reached its rate limit. Try again in a few minutes."
      : "The free TikTok signing service is busy right now (rate limited). Try again later, " +
          `or add your own free sign key: ${SIGN_KEY_SETTINGS_HINT}`;
  if (/status 401|unauthori[sz]ed|invalid api key|api key is invalid/.test(lower))
    return `Euler Stream did not accept your sign key. ${SIGN_KEY_SETTINGS_HINT}`;
  if (name === "PremiumFeatureError" || /\[premium feature\]|permission from the signature provider/.test(lower))
    return refused("this connection");
  if (lower.includes("captcha") || lower.includes("blocked"))
    return "Temporarily blocked by TikTok — try again later";
  if (
    name === "SignAPIError" ||
    name === "SignatureMissingTokensError" ||
    /\[(sign error|connect error|empty cookies|empty payload)\]|sign server|sign a request/.test(lower)
  )
    return refused("the connection");
  if (name === "ConnectTimeoutError" || lower.includes("timed out") || lower.includes("timeout"))
    return "Connecting to TikTok timed out. Check your internet connection and try again.";
  if (/enotfound|econnrefused|econnreset|etimedout|eai_again|network|socket hang up/.test(lower))
    return "Couldn't reach TikTok. Check your internet connection and try again.";
  return raw ? `TikTok refused the connection: ${shortReason(raw)}` : "Failed to connect to TikTok";
}
