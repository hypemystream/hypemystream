import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { applySignApiKey, TikTokDirectConnector } from "./tiktok-direct-connector";
import {
  chatPayload,
  classifyDirectConnectError,
  fanClubLevelOf,
  firstSighting,
  gifterLevelOf,
  giftPayload,
  isOlderThan,
  likePayload,
  resetSeenChat,
  shortReason,
  socialPayload,
  toUser,
  viewersPayload,
} from "./tiktok-direct-payloads";

vi.mock("../log-collector", () => ({ log: vi.fn() }));

// Shapes as tiktok-live-connector 2.4 decodes them (tiktok-live-proto v3): unset strings are "", unset ids "0".
const viewer = (extra = {}) => ({
  id: "7001",
  idStr: "",
  nickname: "Kai ✨",
  displayId: "kai.plays",
  avatarThumb: { urlList: ["https://p16-sign.tiktokcdn.com/avatar.webp"], uri: "avatar" },
  badgeList: [],
  ...extra,
});
const common = (msgId, createTime = String(Date.now())) => ({ msgId, createTime });

beforeEach(() => resetSeenChat());

describe("viewer", () => {
  it("maps a TikTok user with identity flags", () => {
    const identity = { isModeratorOfAnchor: true, isSubscriberOfAnchor: false, isFollowerOfAnchor: true };
    expect(toUser(viewer(), identity)).toEqual({
      id: "7001",
      handle: "kai.plays",
      displayName: "Kai ✨",
      avatar: "https://p16-sign.tiktokcdn.com/avatar.webp",
      isModerator: true,
      isSubscriber: false,
      isFollower: true,
    });
    expect(toUser(undefined)).toBeNull();
    expect(toUser(viewer({ nickname: "" })).displayName).toBe("kai.plays");
  });

  it("reads fan club level from fansClub or the fan badge tier, gifter level from payGrade or its badge", () => {
    expect(fanClubLevelOf({ fansClub: { data: { userFansClubStatus: 1, level: 17 } } })).toBe(17);
    const fanBadge = { sceneType: 10, combine: { icon: { uri: "webcast/fans_badge_icon_lv30_v2.png" } } };
    expect(fanClubLevelOf({ fansClub: { data: { userFansClubStatus: 0, level: 0 } }, badgeList: [fanBadge] })).toBe(30);
    expect(fanClubLevelOf({ badgeList: [{ sceneType: 10, combine: { icon: { uri: "other.png" } } }] })).toBe(1);
    expect(fanClubLevelOf({ badgeList: [] })).toBeUndefined();
    expect(gifterLevelOf({ payGrade: { level: 25 } })).toBe(25);
    expect(gifterLevelOf({ payGrade: { level: 0 }, badgeList: [{ sceneType: 8, combine: { str: " 12 " } }] })).toBe(12);
    const gradeIcon = { sceneType: 8, image: { image: { uri: "grade_badge_icon_lite_lv40.png" } } };
    expect(gifterLevelOf({ badgeList: [gradeIcon] })).toBe(40);
    const user = toUser(viewer({ badgeList: [fanBadge], payGrade: { level: 9 } }));
    expect(user).toMatchObject({ fanClubLevel: 30, gifterLevel: 9 });
  });
});

describe("gift", () => {
  const rose = { id: "5655", name: "Rose", type: 1, diamondCount: 1, image: { urlList: ["https://p16/rose.png"] } };

  it("keeps a streakable gift's streak open until repeatEnd", () => {
    const frame = {
      common: common("9001"),
      giftId: "5655",
      repeatCount: 3,
      repeatEnd: 0,
      groupId: "1700000000001",
      gift: rose,
      user: viewer(),
      userIdentity: { isFollowerOfAnchor: true },
    };
    expect(giftPayload(frame)).toEqual({
      giftId: "5655",
      giftName: "Rose",
      giftType: 1,
      repeatCount: 3,
      repeatEnd: false,
      value: { amount: 1, unit: "diamonds" },
      giftImageUrl: "https://p16/rose.png",
      providerGroupId: "1700000000001",
      eventId: "9001",
      user: expect.objectContaining({ id: "7001", handle: "kai.plays", isFollower: true }),
    });
    expect(giftPayload({ ...frame, common: common("9002"), repeatCount: 5, repeatEnd: 1 })).toMatchObject({
      repeatCount: 5,
      repeatEnd: true,
      eventId: "9002",
    });
  });

  it("treats non-streakable gifts as complete and fills gaps from extendedGiftInfo", () => {
    const lion = giftPayload({
      common: common("0"),
      logId: "log-1",
      giftId: "6369",
      repeatCount: 0,
      repeatEnd: 0,
      groupId: "0",
      extendedGiftInfo: {
        id: 6369,
        name: "Lion",
        type: 2,
        diamond_count: 29999,
        image: { url_list: ["https://p16/l"] },
      },
      user: viewer(),
    });
    expect(lion).toMatchObject({
      giftId: "6369",
      giftName: "Lion",
      giftType: 2,
      repeatCount: 1,
      repeatEnd: true,
      value: { amount: 29999, unit: "diamonds" },
      giftImageUrl: "https://p16/l",
      providerGroupId: undefined,
      eventId: "log-1",
    });
    expect(giftPayload({ giftId: "1", user: undefined })).toMatchObject({
      giftName: null,
      repeatEnd: true,
      value: { amount: 0, unit: "diamonds" },
      giftImageUrl: null,
      user: null,
    });
  });
});

describe("like, chat, social, viewers", () => {
  it("reports the batch and the room's like total", () => {
    expect(likePayload({ common: common("11"), count: 15, total: "1520", user: viewer() })).toMatchObject({
      likeCount: 15,
      roomTotal: 1520,
      eventId: "11",
      user: { handle: "kai.plays" },
    });
    expect(likePayload({ count: 3, total: "0" }).roomTotal).toBeNull();
  });

  it("carries identity flags, mentions and the fan club level on chat", () => {
    const badge = { sceneType: 10, combine: { icon: { uri: "fans_badge_icon_lv10_v2.png" } } };
    const chat = chatPayload({
      common: common("21"),
      content: "hello @mia",
      atUser: { nickname: "Mia 🌸", displayId: "mia" },
      user: viewer({ badgeList: [badge] }),
      userIdentity: { isSubscriberOfAnchor: true, isModeratorOfAnchor: false, isFollowerOfAnchor: true },
    });
    expect(chat).toMatchObject({
      comment: "hello @mia",
      atUser: true,
      mentioned: { displayName: "Mia 🌸", handle: "mia" },
      isFollower: true,
      isSubscriber: true,
      isModerator: false,
      fanClubLevel: 10,
      eventId: "21",
      user: { handle: "kai.plays", fanClubLevel: 10 },
    });
    const plain = chatPayload({ content: "!jump", user: viewer() });
    expect(plain).toMatchObject({ comment: "!jump", atUser: false, mentioned: null, isSubscriber: false });
    expect(plain).not.toHaveProperty("fanClubLevel");
  });

  it("maps follow/share/join and the viewer count", () => {
    expect(socialPayload({ common: common("31"), user: viewer() })).toMatchObject({
      eventId: "31",
      user: { id: "7001", handle: "kai.plays" },
    });
    expect(viewersPayload({ total: "348" })).toEqual({ viewerCount: 348 });
    expect(viewersPayload({ total: "" })).toEqual({ viewerCount: 0 });
    expect(viewersPayload({ total: "x" })).toBeNull();
  });

  it("drops TikTok's chat backlog and repeats of the same message", () => {
    const now = Date.now();
    expect(isOlderThan({ common: { createTime: String(now - 60000) } }, now - 10000)).toBe(true);
    expect(isOlderThan({ common: { createTime: String(Math.floor(now / 1000)) } }, now - 10000)).toBe(false);
    expect(isOlderThan({ common: { createTime: "0" } }, now)).toBe(false);
    expect(firstSighting("kai", { common: { msgId: "41" } }, now)).toBe(true);
    expect(firstSighting("kai", { common: { msgId: "41" } }, now + 1000)).toBe(false);
    expect(firstSighting("other", { common: { msgId: "41" } }, now + 1000)).toBe(true);
    expect(firstSighting("kai", { common: { msgId: "41" } }, now + 4 * 60000)).toBe(true);
    expect(firstSighting("kai", { common: { msgId: "0" } }, now)).toBe(true);
    expect(firstSighting("kai", { common: { msgId: "0" } }, now)).toBe(true);
  });
});

describe("connect errors", () => {
  const named = (name, message) => Object.assign(new Error(message), { name });

  it("explains offline streamers, unknown rooms and timeouts", () => {
    const offline = classifyDirectConnectError(named("Error", "The requested user isn't online :("), {
      handle: "@kai",
    });
    expect(offline).toBe("@kai isn't LIVE on TikTok right now. Start your LIVE first, then connect.");
    expect(classifyDirectConnectError(new Error("Failed to retrieve Room ID from all sources."))).toContain(
      "Couldn't find a TikTok LIVE",
    );
    expect(classifyDirectConnectError(new Error("Connecting to TikTok timed out"))).toContain("timed out");
    expect(classifyDirectConnectError(new Error("getaddrinfo ENOTFOUND webcast.tiktok.com"))).toContain(
      "internet connection",
    );
  });

  it("points at the sign key when the sign server refuses", () => {
    const box = "\n\t|   |\n\t+-- SIGN SERVER MESSAGE --+\n\t| Upgrade for more |\n\t+------+\n";
    const limitedText = `[Rate Limited] Too many connections started, try again later.${box}`;
    const limited = named("SignatureRateLimitError", limitedText);
    expect(classifyDirectConnectError(limited)).toContain("add your own free sign key");
    expect(classifyDirectConnectError(limited, { hasSignKey: true })).toContain("reached its rate limit");
    const signError = named("SignAPIError", "[Sign Error] Unexpected sign server status 500.");
    const refused = classifyDirectConnectError(signError);
    expect(refused).toContain("Euler Stream");
    expect(refused).toContain("Settings → TikTok LIVE");
    expect(classifyDirectConnectError(new Error("[Sign Error] Unexpected sign server status 401"))).toContain(
      "did not accept your sign key",
    );
    expect(shortReason(`[Premium Feature] Error fetching the signed TikTok WebSocket${box}`)).toBe(
      "[Premium Feature] Error fetching the signed TikTok WebSocket Upgrade for more",
    );
  });
});

class FakeConnection extends EventEmitter {
  roomId = "7300000000000000001";
  connect = vi.fn(async () => ({ roomId: this.roomId }));
  disconnect = vi.fn(async () => {});
}

describe("TikTokDirectConnector", () => {
  const make = (connection, options = {}) =>
    new TikTokDirectConnector("@Kai.Plays", "session-1", {
      signApiKey: "euler-key",
      createConnection: vi.fn(async () => connection),
      ...options,
    });

  it("connects by handle with the sign key and forwards normalized events", async () => {
    const connection = new FakeConnection();
    const createConnection = vi.fn(async () => connection);
    const connector = make(connection, { createConnection });
    const seen = [];
    for (const event of ["gift", "like", "chat", "follow", "share", "join", "viewers"])
      connector.on(event, (payload) => seen.push([event, payload]));
    await connector.connect();
    expect(createConnection).toHaveBeenCalledWith("Kai.Plays", { signApiKey: "euler-key" });
    connection.emit("gift", { common: common("1"), giftId: "5655", repeatCount: 1, repeatEnd: 1, user: viewer() });
    connection.emit("like", { common: common("2"), count: 4, total: "40", user: viewer() });
    connection.emit("chat", { common: common("3"), content: "hi", user: viewer() });
    connection.emit("chat", { common: common("3"), content: "hi", user: viewer() });
    connection.emit("chat", { common: common("4", String(Date.now() - 120000)), content: "old", user: viewer() });
    connection.emit("follow", { common: common("5"), user: viewer() });
    connection.emit("share", { common: common("6"), user: viewer() });
    connection.emit("member", { common: common("7"), user: viewer() });
    connection.emit("member", { common: common("8"), user: undefined });
    connection.emit("roomUser", { total: "12" });
    expect(seen.map(([event]) => event)).toEqual(["gift", "like", "chat", "follow", "share", "join", "viewers"]);
    expect(seen[2][1]).toMatchObject({ comment: "hi", user: { handle: "kai.plays" } });
    expect(connector.classifyError(new Error("[Rate Limited] x"))).toContain("reached its rate limit");
  });

  it("reports drops for reconnect, but not after the stream ended or an intentional disconnect", async () => {
    const connection = new FakeConnection();
    const connector = make(connection);
    const events = [];
    for (const event of ["dropped", "end", "error"]) connector.on(event, () => events.push(event));
    await connector.connect();
    connection.emit("error", { info: "Websocket message decoding failed", exception: new Error("bad frame") });
    connection.emit("error", { info: "WebSocket Error after connecting", exception: new Error("reset") });
    connection.emit("disconnected", { code: 1006, reason: "" });
    expect(events).toEqual(["error", "dropped"]);

    const ended = new FakeConnection();
    const endConnector = make(ended);
    endConnector.on("end", () => events.push("end"));
    endConnector.on("dropped", () => events.push("dropped-after-end"));
    await endConnector.connect();
    ended.emit("streamEnd", { action: 3 });
    ended.emit("disconnected", { code: 1000, reason: "" });
    expect(events).toEqual(["error", "dropped", "end"]);

    const stopped = new FakeConnection();
    const stopConnector = make(stopped);
    stopConnector.on("dropped", () => events.push("dropped-after-stop"));
    stopConnector.on("gift", () => events.push("gift-after-stop"));
    await stopConnector.connect();
    stopConnector.disconnect();
    stopped.emit("gift", { giftId: "1", user: viewer() });
    stopped.emit("disconnected", { code: 1000, reason: "" });
    expect(events).toEqual(["error", "dropped", "end"]);
    await vi.waitFor(() => expect(stopped.disconnect).toHaveBeenCalled());
  });

  it("rejects and cleans up when TikTok refuses or the connect hangs", async () => {
    const refused = new FakeConnection();
    refused.connect.mockRejectedValueOnce(Object.assign(new Error("The requested user isn't online :("), {}));
    const connector = make(refused);
    await expect(connector.connect()).rejects.toThrow("isn't online");
    expect(connector.connection).toBeNull();
    await vi.waitFor(() => expect(refused.disconnect).toHaveBeenCalled());

    const hanging = new FakeConnection();
    hanging.connect.mockImplementationOnce(() => new Promise(() => {}));
    await expect(make(hanging, { connectTimeoutMs: 20 }).connect()).rejects.toThrow("timed out");

    await expect(new TikTokDirectConnector("", "session-1").connect()).rejects.toThrow("TikTok username");
  });

  it("rebuilds the cached sign client when the key changes", () => {
    const config = { apiKey: undefined, cachedInstance: { stale: true } };
    applySignApiKey(config, "key-a");
    expect(config).toEqual({ apiKey: "key-a", cachedInstance: undefined });
    config.cachedInstance = { client: "a" };
    applySignApiKey(config, "key-a");
    expect(config.cachedInstance).toEqual({ client: "a" });
    applySignApiKey(config, null);
    expect(config.apiKey).toBe(process.env.SIGN_API_KEY || undefined);
    expect(config.cachedInstance).toBeUndefined();
  });
});
