import { LIVE_CAPABILITIES } from "../../shared/game-types";
import { EventEmitter } from "node:events";
export const MAX_CONSECUTIVE_DISCONNECTS = 3;

export function twitchCheerGiftId(bits) {
  return `twitch:cheer:t${cheerTier(bits)}`;
}

export function cheerTier(bits) {
  if (bits >= 10000) return 5;
  if (bits >= 5000) return 4;
  if (bits >= 1000) return 3;
  if (bits >= 100) return 2;
  return 1;
}

export function twitchSubGiftId(tier) {
  return `twitch:sub-gift:t${subTierNumber(tier)}`;
}

export function subTierNumber(tier) {
  const n = Number(tier) / 1000;
  return Number.isInteger(n) && n >= 1 && n <= 3 ? n : 1;
}

export function toUser(id, login, displayName) {
  if (!id && !login && !displayName) return null;
  return { id, handle: login, displayName, avatar: null };
}

export function atomicGift(giftId, giftName, value, user) {
  return { giftId, giftName, giftType: 0, repeatCount: 1, repeatEnd: true, value, giftImageUrl: null, user };
}

export function chatPayloadFromMessage(e) {
  const comment = e.messageText ?? "";
  return {
    comment,
    atUser: /@[\w.]+/.test(comment),
    isFollower: false,
    // EventSub chat carries no follower flag.
    // Founders are the first N subscribers of a channel — they wear the founder badge INSTEAD of
    // the subscriber badge, so both count as subscribers.
    isSubscriber: "subscriber" in (e.badges ?? {}) || "founder" in (e.badges ?? {}),
    user: toUser(e.chatterId, e.chatterName, e.chatterDisplayName),
  };
}

export function giftPayloadFromCheer(e) {
  return atomicGift(
    twitchCheerGiftId(e.bits),
    `Cheer ${e.bits}`,
    { amount: e.bits, unit: "bits" },
    e.isAnonymous ? null : toUser(e.userId, e.userName, e.userDisplayName),
  );
}

export function giftPayloadFromSubGift(e) {
  const count = Number.isInteger(e.amount) && e.amount > 0 ? e.amount : 1;
  const tier = subTierNumber(e.tier);
  return atomicGift(
    twitchSubGiftId(e.tier),
    `Gifted ${count} Tier ${tier} sub${count === 1 ? "" : "s"}`,
    { amount: 0, unit: "currency" },
    e.isAnonymous ? null : toUser(e.gifterId, e.gifterName, e.gifterDisplayName),
  );
}

export function socialPayloadFromEvent(e) {
  return { user: toUser(e.userId, e.userName, e.userDisplayName) };
}

export function socialPayloadFromRaid(e) {
  return { user: toUser(e.raidingBroadcasterId, e.raidingBroadcasterName, e.raidingBroadcasterDisplayName) };
}

export function resolveTwitchEnvCredentials(env = process.env) {
  const clientId = env.TWITCH_CLIENT_ID;
  const accessToken = env.TWITCH_OAUTH_TOKEN;
  return clientId && accessToken ? { clientId, accessToken } : null;
}

export class TwitchLiveConnector {
  constructor(handle) {
    this.handle = handle;
  }
  platform = "twitch";
  capabilities = LIVE_CAPABILITIES.twitch;
  emitter = new EventEmitter();
  listener = null;
  running = false;
  /**
   * Set by disconnect() and never reset (the manager builds a fresh connector per session).
   * connect() re-checks it after its Helix lookups: a disconnect that lands while those awaits
   * are in flight would otherwise be a no-op (listener still null), and connect() would go on to
   * open an authenticated EventSub socket that nothing references or ever stops.
   */
  cancelled = false;
  consecutiveDisconnects = 0;
  on(event, handler) {
    this.emitter.on(event, handler);
  }
  async connect() {
    const [{ StaticAuthProvider }, { ApiClient }, { EventSubWsListener }] = await Promise.all([
      import("@twurple/auth"),
      import("@twurple/api"),
      import("@twurple/eventsub-ws"),
    ]);
    const envCreds = resolveTwitchEnvCredentials();
    let authProvider;
    if (envCreds) {
      authProvider = new StaticAuthProvider(envCreds.clientId, envCreds.accessToken);
    } else {
      const [{ TwitchDeviceAuthProvider }, { getTwitchTokenStorage }] = await Promise.all([
        import("./twitch-auth"),
        import("./twitch-auth-store"),
      ]);
      authProvider = new TwitchDeviceAuthProvider(getTwitchTokenStorage());
    }
    const api = new ApiClient({ authProvider });
    const login = this.handle.trim().replace(/^@/, "").toLowerCase();
    const broadcaster = await api.users.getUserByName(login);
    if (!broadcaster) throw new Error(`Twitch channel "${login}" not found`);
    const tokenInfo = await api.getTokenInfo();
    if (tokenInfo.userId && tokenInfo.userId !== broadcaster.id) {
      throw new Error(
        `Twitch token belongs to "${tokenInfo.userName ?? tokenInfo.userId}" but the target channel is "${login}" — the token must belong to the connected channel`,
      );
    }
    const stream = await api.streams.getStreamByUserId(broadcaster.id);
    if (!stream) throw new Error(`Twitch channel "${login}" is not live right now`);
    if (this.cancelled) return;
    const listener = new EventSubWsListener({ apiClient: api });
    this.listener = listener;
    this.running = true;
    this.consecutiveDisconnects = 0;
    const b = broadcaster.id;
    listener.onChannelChatMessage(b, b, (e) => this.emitter.emit("chat", chatPayloadFromMessage(e)));
    listener.onChannelCheer(b, (e) => this.emitter.emit("gift", giftPayloadFromCheer(e)));
    listener.onChannelSubscriptionGift(b, (e) => this.emitter.emit("gift", giftPayloadFromSubGift(e)));
    listener.onChannelSubscription(b, (e) => {
      if (!e.isGift) this.emitter.emit("subscribe", socialPayloadFromEvent(e));
    });
    listener.onChannelSubscriptionMessage(b, (e) => this.emitter.emit("subscribe", socialPayloadFromEvent(e)));
    listener.onChannelFollow(b, b, (e) => this.emitter.emit("follow", socialPayloadFromEvent(e)));
    listener.onChannelRaidTo(b, (e) => this.emitter.emit("share", socialPayloadFromRaid(e)));
    listener.onStreamOffline(b, () => {
      if (!this.running) return;
      this.running = false;
      listener.stop();
      this.emitter.emit("end");
    });
    listener.onUserSocketReady(() => {
      this.consecutiveDisconnects = 0;
    });
    listener.onUserSocketDisconnect((_userId, error) => {
      if (!this.running) return;
      if (++this.consecutiveDisconnects >= MAX_CONSECUTIVE_DISCONNECTS) {
        this.running = false;
        listener.stop();
        if (error) this.emitError(error);
        this.emitter.emit("dropped");
      }
    });
    listener.onSubscriptionCreateFailure((_subscription, error) => {
      if (this.running) this.emitError(error);
    });
    listener.onRevoke((_subscription, status) => {
      if (!this.running || status !== "authorization_revoked") return;
      this.running = false;
      listener.stop();
      this.emitError(new Error("Twitch access was revoked — reconnect your Twitch account"));
      this.emitter.emit("dropped");
    });
    listener.start();
  }
  disconnect() {
    this.cancelled = true;
    this.running = false;
    this.listener?.stop();
    this.listener = null;
  }
  removeAllListeners() {
    this.disconnect();
    this.emitter.removeAllListeners();
  }
  emitError(err) {
    this.emitter.emit("error", err instanceof Error ? err : new Error(String(err)));
  }
  classifyError(err) {
    const msg = (err?.message ?? "").toLowerCase();
    if (!msg) return "Failed to connect to Twitch";
    if (msg.includes("not connected")) return "Twitch account not connected — connect your Twitch account first";
    if (msg.includes("reconnect your twitch account") || msg.includes("revoked"))
      return "Twitch session expired or was revoked — reconnect your Twitch account";
    if (msg.includes("must belong to the connected channel"))
      return "Twitch token belongs to a different account — use a token for the connected channel";
    if (
      msg.includes("invalid access token") ||
      msg.includes("invalid oauth") ||
      msg.includes("http 401") ||
      msg.includes("unauthorized")
    )
      return "Twitch credentials invalid or expired — refresh TWITCH_OAUTH_TOKEN";
    if (msg.includes("missing scope") || msg.includes("scope") || msg.includes("403") || msg.includes("forbidden"))
      return "Twitch token is missing a required scope — re-authorize with chat/bits/subscriptions/followers read scopes";
    if (msg.includes("not live")) return "Twitch channel is not live right now";
    if (msg.includes("not found")) return "Twitch channel not found — check the username";
    if (msg.includes("rate") || msg.includes("too many")) return "Too many requests to Twitch — try again shortly";
    if (msg.includes("network") || msg.includes("fetch") || msg.includes("timeout") || msg.includes("econn"))
      return "Connection failed — check your internet";
    return err?.message || "Failed to connect to Twitch";
  }
}
