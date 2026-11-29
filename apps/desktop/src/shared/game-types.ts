export const LIVE_CAPABILITIES = {
  tiktok: {
    gifts: true,
    giftStreaks: true,
    giftValueUnit: "diamonds",
    perViewerLikes: true,
    roomLikeTotal: true,
    follow: true,
    share: true,
    subscribers: true,
    fanClub: true,
    moderators: true,
    subscribeEvents: false,
    regionOverride: true,
  },
  youtube: {
    gifts: true,
    giftStreaks: false,
    giftValueUnit: "jewels",
    perViewerLikes: false,
    roomLikeTotal: false,
    follow: false,
    share: false,
    subscribers: true,
    fanClub: false,
    moderators: false,
    subscribeEvents: true,
    regionOverride: false,
  },
  // Twitch (EventSub): Cheers (bits) + gifted subs map to `gift` (atomic, no streaks), subs/resubs
  // stream as `subscribe`, `channel.follow` gives a per-viewer follow, and an incoming raid maps to
  // `share` (a raider sharing their audience is Twitch's analogue of a TikTok share). No like
  // concept exists on Twitch, and there is no regional gift catalog.
  twitch: {
    gifts: true,
    giftStreaks: false,
    giftValueUnit: "bits",
    perViewerLikes: false,
    roomLikeTotal: false,
    follow: true,
    share: true,
    subscribers: true,
    fanClub: false,
    moderators: false,
    subscribeEvents: true,
    regionOverride: false,
  },
  // Kick (unofficial Pusher transport, dev-only): Kicks gifts (virtual currency, unit "kicks") +
  // gifted subs map to `gift` (atomic, no streaks), subs/resubs stream as `subscribe`, and an
  // incoming host/raid maps to `share` (same rationale as Twitch raids). `follow` is provisional
  // on the wire carrying viewer identity — flip to false if the probe shows only count deltas
  // (the official webhook API does have per-viewer `channel.followed`). No like concept, no
  // regional gift catalog. Reward redemptions are deliberately NOT mapped (free currency must
  // not fire paid "Any Gift" mappings — parity with Twitch channel points).
  kick: {
    gifts: true,
    giftStreaks: false,
    giftValueUnit: "kicks",
    perViewerLikes: false,
    roomLikeTotal: false,
    follow: true,
    share: true,
    subscribers: true,
    fanClub: false,
    moderators: false,
    subscribeEvents: true,
    regionOverride: false,
  },
};

export function emptyLiveSessionStats(unit = "diamonds") {
  return {
    gifts: 0,
    giftValue: 0,
    giftValueUnit: unit,
    likes: 0,
    followers: 0,
    shares: 0,
    eventsFired: 0,
    topGifters: [],
    topLikers: [],
    topSharers: [],
    startedAt: null,
  };
}
