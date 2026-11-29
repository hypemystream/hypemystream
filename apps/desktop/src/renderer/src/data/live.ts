import { authKeys, useMe } from "./auth";
import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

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

export function isTriggerSupported(trigger2, caps) {
  switch (trigger2) {
    case "like":
      return caps.perViewerLikes;
    case "follower":
      return caps.follow;
    case "share":
      return caps.share;
    case "subscribe":
      return caps.subscribeEvents;
    default:
      return true;
  }
}

export const liveKeys = {
  all: ["live"],
  status: () => [...liveKeys.all, "status"],
  stats: () => [...liveKeys.all, "stats"],
  nicknameSettings: () => [...liveKeys.all, "nickname-settings"],
  tiktokSettings: () => [...liveKeys.all, "tiktok-settings"],
  avatar: (handle2) => [...liveKeys.all, "avatar", handle2?.toLowerCase() ?? null],
};

export const NICKNAME_SETTINGS_DEFAULTS = { normalizeNicknames: true, stripEmoji: true };
const liveOpts = {
  status: () =>
    queryOptions({
      queryKey: liveKeys.status(),
      queryFn: () => window.api.getLiveStatus().then(unwrapIpc),
      staleTime: 30000,
    }),
  /**
   * Owned by the main process, which is also what applies them to live dispatch — so Settings and
   * the manual test-fire path show exactly what a real gift will do.
   */
  nicknameSettings: () =>
    queryOptions({
      queryKey: liveKeys.nicknameSettings(),
      queryFn: () => window.api.getNicknameSettings().then(unwrapIpc),
      staleTime: Number.POSITIVE_INFINITY,
    }),
};
export const useLiveStatus = () => useQuery(liveOpts.status());

export const useLiveStats = () =>
  useQuery({
    queryKey: liveKeys.stats(),
    queryFn: () => window.api.getLiveStats().then(unwrapIpc),
    staleTime: Number.POSITIVE_INFINITY,
  });

export const useLiveCapabilities = () => useLiveStatus().data?.capabilities ?? LIVE_CAPABILITIES.tiktok;

export const useConnectToLive = () =>
  useMutation({
    mutationFn: (input) => window.api.connectToLive(input).then(unwrapIpc),
  });

export const useDisconnectFromLive = () =>
  useMutation({
    mutationFn: () => window.api.disconnectFromLive().then(unwrapIpc),
  });

export const useSwitchLiveGame = () =>
  useMutation({
    mutationFn: (input) => window.api.switchLiveGame(input).then(unwrapIpc),
  });

export const useLiveAvatar = (platform, handle2) =>
  useQuery({
    queryKey: liveKeys.avatar(handle2),
    queryFn: () => window.api.getLiveAvatar().then(unwrapIpc),
    enabled: platform === "tiktok" && !!handle2,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    // A stale answer (e.g. the previous handle's) is never shown for another handle.
    select: (data) => (data.handle?.toLowerCase() === handle2?.toLowerCase() ? data.avatarUrl : null),
  }).data ?? null;

export const useSetLiveHandle = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.setLiveHandle(input).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: authKeys.me() }),
  });
};

export const useNicknameSettings = () => useQuery(liveOpts.nicknameSettings());

export const useSetNormalizeNicknames = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value) => window.api.setNormalizeNicknames(value).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: liveKeys.nicknameSettings() }),
  });
};

export const useSetStripEmoji = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value) => window.api.setStripEmoji(value).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: liveKeys.nicknameSettings() }),
  });
};

/** Local mode: the own Euler Stream sign key (only its last characters come back) and offline simulation. */
export const useTikTokLiveSettings = (enabled = true) =>
  useQuery({
    queryKey: liveKeys.tiktokSettings(),
    queryFn: () => window.api.getTikTokLiveSettings().then(unwrapIpc),
    staleTime: Number.POSITIVE_INFINITY,
    enabled,
  });

export const useSetTikTokSignKey = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key) => window.api.setTikTokSignKey(key).then(unwrapIpc),
    onSuccess: (data) => qc.setQueryData(liveKeys.tiktokSettings(), data),
  });
};

export const useSetTikTokLiveSimulation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value) => window.api.setTikTokLiveSimulation(value).then(unwrapIpc),
    onSuccess: (data) => qc.setQueryData(liveKeys.tiktokSettings(), data),
  });
};

export const primaryLiveIdentity = (identities) => identities[0] ?? null;

export const useActivePlatform = () => {
  const { data: me } = useMe();
  return (me ? primaryLiveIdentity(me.liveIdentities)?.platform : undefined) ?? "tiktok";
};

const PLATFORM_LABELS = {
  tiktok: "TikTok",
  youtube: "YouTube",
  twitch: "Twitch",
  kick: "Kick",
};
export const platformLabel = (platform) => PLATFORM_LABELS[platform] ?? "TikTok";
