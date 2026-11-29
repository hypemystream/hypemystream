import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
};
const appPort = Number(option("--app-port", "9333"));
const chromePort = Number(option("--chrome-port", "9334"));
const output = resolve(option("--out", "test-artifacts/local-obs"));
mkdirSync(output, { recursive: true });

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

class Cdp {
  constructor(url) {
    this.url = url;
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
  }

  async open() {
    this.socket = new WebSocket(this.url);
    await new Promise((resolveOpen, reject) => {
      this.socket.onopen = resolveOpen;
      this.socket.onerror = reject;
    });
    this.socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === "Runtime.exceptionThrown") {
        const details = message.params.exceptionDetails;
        this.errors.push({ text: details.text, description: details.exception?.description, url: details.url });
      }
      const request = this.pending.get(message.id);
      if (!request) return;
      this.pending.delete(message.id);
      message.error ? request.reject(new Error(JSON.stringify(message.error))) : request.resolve(message.result);
    };
  }

  send(method, params = {}) {
    return new Promise((resolveResult, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve: resolveResult, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const response = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) {
      throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
    }
    return response.result.value;
  }

  close() {
    this.socket.close();
  }
}

const appTargets = await (await fetch(`http://127.0.0.1:${appPort}/json/list`)).json();
const appTarget = appTargets.find((target) => target.type === "page" && !/jumpscare-overlay/i.test(target.url || ""));
assert(appTarget, `No app renderer on CDP ${appPort}`);
const app = new Cdp(appTarget.webSocketDebuggerUrl);
await app.open();
await app.send("Runtime.enable");
const steps = [];
const step = (name, data = {}) => {
  steps.push({ name, ok: true, ...data });
  console.log(`PASS ${name}`);
};
const evaluate = (expression) => app.evaluate(`(async () => (${expression}))()`);
const post = async (origin, path, body) => {
  const response = await fetch(`${origin}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  assert(response.ok && result.ok, `POST ${path} failed: ${JSON.stringify(result)}`);
  return result.data;
};

const viewer = { id: "viewer-42", handle: "overlay_tester", displayName: "Overlay Tester", avatar: null };
const overlayTypes = [
  "like_goal",
  "share_goal",
  "follower_goal",
  "coin_goal",
  "follower_alert",
  "top_gifter",
  "top_gifters",
  "top_liker",
  "top_likers",
  "top_gift",
  "top_streak",
  "last_gifter",
  "last_follower",
  "last_sharer",
  "last_liker",
  "coin_jar",
  "gift_rain",
  "balloon_pop",
  "king_of_the_hill",
];

function fixture(type) {
  const person = { name: viewer.displayName, avatar: null };
  if (["like_goal", "share_goal", "follower_goal", "coin_goal"].includes(type)) {
    return { current: 750, goal: 1000, from: 0, label: `${type.replaceAll("_", " ")}`, reached: false, visible: true };
  }
  if (type === "follower_alert") {
    return { stream: "local-e2e", seq: 1, recent: [{ seq: 1, viewer: person }], visible: true };
  }
  if (["top_gifter", "top_gifters", "top_liker", "top_likers"].includes(type)) {
    const second = { name: "Second Viewer", avatar: null };
    const third = { name: "Third Viewer", avatar: null };
    return {
      entries: [
        { viewer: person, value: 1250 },
        { viewer: second, value: 750 },
        { viewer: third, value: 250 },
      ],
      slots: 3,
      visible: true,
    };
  }
  if (["top_gift", "top_streak", "last_gifter"].includes(type)) {
    return {
      gift: { name: "Rose", image: null, value: 5, count: 7 },
      viewer: person,
      visible: true,
    };
  }
  if (["last_follower", "last_sharer", "last_liker"].includes(type)) {
    return { viewer: person, visible: true };
  }
  if (type === "coin_jar" || type === "gift_rain") {
    return {
      stream: "local-e2e",
      seq: 2,
      gifts: [{ image: null, value: 5 }],
      drops: [
        [1, 0],
        [2, 0],
      ],
      visible: true,
    };
  }
  if (type === "balloon_pop") {
    return {
      stream: "local-e2e",
      seq: 2,
      pops: 1,
      level: 650,
      gifts: [{ image: null, value: 5 }],
      drops: [
        [1, 0, 500, 0],
        [2, 0, 650, 0],
      ],
      visible: true,
    };
  }
  return {
    stream: "local-e2e",
    seq: 2,
    reign: 3,
    king: { viewer: person, score: 1250 },
    challengers: [{ viewer: { name: "Challenger", avatar: null }, score: 750 }],
    recent: [{ seq: 2, image: null, amount: 250 }],
    visible: true,
  };
}

async function waitForSnapshotPlay(url, timeoutMs = 20000) {
  const started = Date.now();
  let snapshot;
  while (Date.now() - started < timeoutMs) {
    snapshot = await (await fetch(`${url}/state`)).json();
    if (snapshot.play?.playId) return snapshot;
    await sleep(200);
  }
  throw new Error(`Lucky play did not reach OBS within ${timeoutMs}ms: ${JSON.stringify(snapshot)}`);
}

async function capture(url, name, { afterOpen } = {}) {
  const createdResponse = await fetch(`http://127.0.0.1:${chromePort}/json/new?${encodeURIComponent(url)}`, {
    method: "PUT",
  });
  if (!createdResponse.ok) throw new Error(`Could not create Chrome target for ${name}: ${createdResponse.status}`);
  const target = await createdResponse.json();
  const page = new Cdp(target.webSocketDebuggerUrl);
  await page.open();
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: 800,
    height: 600,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  await sleep(300);
  if (afterOpen) await afterOpen();
  await sleep(900);
  const text = await page.evaluate("document.body.innerText");
  const shot = await page.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  writeFileSync(resolve(output, `${name}.png`), Buffer.from(shot.data, "base64"));
  page.close();
  await fetch(`http://127.0.0.1:${chromePort}/json/close/${target.id}`);
  assert(page.errors.length === 0, `${name} renderer errors: ${JSON.stringify(page.errors)}`);
  return { text: text.slice(0, 500), bytes: Buffer.byteLength(shot.data, "base64") };
}

const report = { ok: false, appPort, chromePort, output, steps, captures: {}, errors: [] };
try {
  const overlays = [];
  for (const type of overlayTypes) {
    const name = `Matrix ${type}`;
    let overlay = await evaluate(`(async () => {
      const current = await window.api.getStreamOverlays();
      return current.data.overlays.find((item) => item.type === ${JSON.stringify(type)} && item.name === ${JSON.stringify(name)}) || null;
    })()`);
    if (!overlay) {
      const created = await evaluate(
        `await window.api.createStreamOverlay({ type: ${JSON.stringify(type)}, name: ${JSON.stringify(name)} })`,
      );
      assert(created.ok && created.data.locked === false, `Could not create ${type}: ${JSON.stringify(created)}`);
      overlay = created.data;
    }
    const url = await evaluate(`await window.api.getStreamOverlayUrl({ id: ${JSON.stringify(overlay.id)} })`);
    assert(url.ok && url.data.obsUrl.startsWith("http://127.0.0.1:"), `No local OBS URL for ${type}`);
    overlays.push({ ...overlay, obsUrl: url.data.obsUrl });
  }
  step("all-19-overlay-types-created", { count: overlays.length });
  const origin = new URL(overlays[0].obsUrl).origin;

  const currentStatus = await evaluate("await window.api.getLiveStatus()");
  if (currentStatus.ok && currentStatus.data.state !== "disconnected")
    await evaluate("await window.api.disconnectFromLive()");
  // Offline simulation (no TikTok): the streamer's own setting is put back once the live checks are done.
  const tiktokSettings = await evaluate("await window.api.getTikTokLiveSettings()");
  assert(tiktokSettings.ok, `TikTok LIVE settings unavailable: ${JSON.stringify(tiktokSettings)}`);
  await evaluate("await window.api.setTikTokLiveSimulation(true)");
  const connection = await evaluate(
    "await window.api.connectToLive({ gameId: null, platform: 'tiktok', handle: 'hms_e2e' })",
  );
  assert(connection.ok, `Local LIVE simulation failed: ${JSON.stringify(connection)}`);
  let status = await evaluate("await window.api.getLiveStatus()");
  assert(status.ok && status.data.state === "connected", `Simulation did not connect: ${JSON.stringify(status)}`);
  step("local-live-connected-without-provider");

  const gift = await evaluate(`await window.api.injectTestLiveEvent({ event: 'gift', payload: {
    giftId: '5655', giftName: 'Rose', repeatCount: 1, repeatEnd: true,
    value: { amount: 1, unit: 'diamonds' }, giftImageUrl: null, user: ${JSON.stringify(viewer)}
  } })`);
  assert(gift.ok, `Gift injection failed: ${JSON.stringify(gift)}`);
  for (const [event, payload] of [
    ["like", { user: viewer, likeCount: 100, roomTotal: 100 }],
    ["like", { user: viewer, likeCount: 50, roomTotal: 150 }],
    ["follow", { user: viewer }],
    ["share", { user: viewer }],
    ["subscribe", { user: { ...viewer, id: "subscriber-1" } }],
    ["chat", { user: viewer, comment: "!local", isSubscriber: false }],
  ]) {
    const injected = await evaluate(
      `await window.api.injectTestLiveEvent({ event: ${JSON.stringify(event)}, payload: ${JSON.stringify(payload)} })`,
    );
    assert(injected.ok, `${event} injection failed: ${JSON.stringify(injected)}`);
  }
  await sleep(2200);
  const stats = await evaluate("await window.api.getLiveStats()");
  assert(stats.ok && stats.data.gifts === 1, `Gift stats were not recorded: ${JSON.stringify(stats)}`);
  assert(stats.data.likes === 150, `Like stats were not recorded: ${JSON.stringify(stats)}`);
  assert(
    stats.data.followers === 1 && stats.data.shares === 1,
    `Social stats were not recorded: ${JSON.stringify(stats)}`,
  );
  step("live-event-engine-gift-like-follow-share-subscribe-chat", { stats: stats.data });

  await evaluate("await window.api.disconnectFromLive()");
  if (!tiktokSettings.data.simulationForced)
    await evaluate(`await window.api.setTikTokLiveSimulation(${tiktokSettings.data.simulation === true})`);
  status = await evaluate("await window.api.getLiveStatus()");
  assert(status.ok && status.data.state === "disconnected", "Simulation did not disconnect");
  step("local-live-disconnect");

  for (const overlay of overlays) {
    await post(origin, "/api/stream-overlays/progress", {
      items: [{ overlayId: overlay.id, state: fixture(overlay.type), justCompleted: overlay.type === "like_goal" }],
    });
    const snapshot = await (await fetch(`${overlay.obsUrl}/state`)).json();
    assert(snapshot.family === "stream" && snapshot.type === overlay.type, `Snapshot mismatch for ${overlay.type}`);
    overlay.snapshot = snapshot;
  }
  step("overlay-http-snapshots-updated", { count: overlays.length });

  const games = await evaluate("await window.api.getGames()");
  const gameId = games.data[0].id;
  const widgets = await evaluate("await window.api.getLuckyWidgets()");
  assert(widgets.data.widgets.wheel.obsUrl && widgets.data.widgets.cards.obsUrl, "Lucky OBS URLs are unavailable");
  for (const kind of ["wheel", "cards"]) {
    const saved = await evaluate(
      `await window.api.saveLuckyProfile({ kind: ${JSON.stringify(kind)}, gameId: ${JSON.stringify(gameId)}, enabled: true, entries: [{ type: 'challenge', id: ${JSON.stringify(`matrix-${kind}-1`)}, label: '10 star jumps', weight: 1, enabled: true }] })`,
    );
    assert(saved.ok, `Lucky ${kind} profile failed: ${JSON.stringify(saved)}`);
    let played = await evaluate(
      `await window.api.luckyPlayNow({ kind: ${JSON.stringify(kind)}, gameId: ${JSON.stringify(gameId)}, fireEvent: false })`,
    );
    if (played.ok && played.data.status === "skipped") {
      await evaluate(`await window.api.luckyClearQueue({ kind: ${JSON.stringify(kind)} })`);
      played = await evaluate(
        `await window.api.luckyPlayNow({ kind: ${JSON.stringify(kind)}, gameId: ${JSON.stringify(gameId)}, fireEvent: false })`,
      );
    }
    assert(played.ok && played.data.status !== "skipped", `Lucky ${kind} play failed: ${JSON.stringify(played)}`);
    await waitForSnapshotPlay(widgets.data.widgets[kind].obsUrl);
    await sleep(15000);
  }
  step("lucky-wheel-and-cards-play-delivered");

  const mute = await evaluate("await window.api.getMuteWheel()");
  assert(mute.ok && mute.data.obsUrl, "Mute Wheel OBS URL is unavailable");
  const muteFrame = {
    v: 1,
    seq: 1,
    spin: {
      id: "matrix-spin-1",
      action: "mute",
      segments: [
        { label: "+15s", seconds: 15, weight: 1, color: "#e63946" },
        { label: "+35s", seconds: 35, weight: 1, color: "#2a9d8f" },
      ],
      winner: 1,
      seed: 42,
      durationMs: 4000,
      elapsedMs: 0,
      viewer: viewer.displayName,
    },
    result: null,
    mute: null,
    queued: 0,
    sound: { enabled: false, volume: 0 },
  };
  await post(origin, "/api/mute-wheel/live", { frame: muteFrame });
  const muteSnapshot = await (await fetch(`${mute.data.obsUrl}/state`)).json();
  assert(muteSnapshot.frame?.spin?.id === "matrix-spin-1", "Mute Wheel frame was not delivered");
  step("mute-wheel-frame-delivered");

  const banner = await evaluate("await window.api.getBannerOverlay()");
  assert(banner.ok && banner.data.obsUrl, "Banner OBS URL is unavailable");
  const commands = await evaluate(`await window.api.getGameCommands(${JSON.stringify(gameId)})`);
  assert(commands.ok && commands.data.length > 0, "Banner commands are unavailable");
  const mapping = await evaluate(
    `await window.api.createTriggerMapping({ gameId: ${JSON.stringify(gameId)}, trigger: 'like', likesRequired: 10, commandId: ${JSON.stringify(commands.data[0].id)}, commandParams: {}, enabled: true, platform: 'tiktok' })`,
  );
  assert(mapping.ok, `Banner mapping failed: ${JSON.stringify(mapping)}`);
  const activated = await evaluate(
    `await window.api.setBannerOverlayActiveGame({ bannerOverlayId: ${JSON.stringify(banner.data.bannerOverlay.id)}, gameId: ${JSON.stringify(gameId)} })`,
  );
  assert(activated.ok, `Banner active game failed: ${JSON.stringify(activated)}`);
  await post(origin, "/api/banner-overlays/fired", { mappingIds: [mapping.data.id] });
  const bannerSnapshot = await (await fetch(`${banner.data.obsUrl}/state`)).json();
  assert(bannerSnapshot.enabled && Object.keys(bannerSnapshot.items).length > 0, "Banner state was not delivered");
  assert(bannerSnapshot.fired[mapping.data.id] === 1, "Banner fired counter was not delivered");
  step("banner-config-and-fired-delivered");

  for (const overlay of overlays) {
    let captureOptions;
    if (overlay.type === "follower_alert" || overlay.type === "gift_rain") {
      const empty =
        overlay.type === "follower_alert"
          ? { stream: "local-e2e", seq: 0, recent: [], visible: true }
          : { stream: "local-e2e", seq: 0, gifts: [{ image: null, value: 5 }], drops: [], visible: true };
      await post(origin, "/api/stream-overlays/progress", {
        items: [{ overlayId: overlay.id, state: empty, justCompleted: false }],
      });
      captureOptions = {
        afterOpen: () =>
          post(origin, "/api/stream-overlays/progress", {
            items: [{ overlayId: overlay.id, state: fixture(overlay.type), justCompleted: false }],
          }),
      };
    }
    report.captures[overlay.type] = await capture(overlay.obsUrl, overlay.type, captureOptions);
    console.log(`SCREENSHOT ${overlay.type}`);
  }
  for (const kind of ["wheel", "cards"]) {
    await evaluate(`await window.api.luckyClearQueue({ kind: ${JSON.stringify(kind)} })`);
    const played = await evaluate(
      `await window.api.luckyPlayNow({ kind: ${JSON.stringify(kind)}, gameId: ${JSON.stringify(gameId)}, fireEvent: false })`,
    );
    assert(
      played.ok && played.data.status !== "skipped",
      `Lucky ${kind} screenshot play failed: ${JSON.stringify(played)}`,
    );
    await waitForSnapshotPlay(widgets.data.widgets[kind].obsUrl);
    report.captures[`lucky-${kind}`] = await capture(widgets.data.widgets[kind].obsUrl, `lucky-${kind}`);
    await sleep(15000);
  }
  report.captures["mute-wheel"] = await capture(mute.data.obsUrl, "mute-wheel");
  report.captures.banner = await capture(banner.data.obsUrl, "banner");
  step("all-obs-screenshots-and-renderers", { count: Object.keys(report.captures).length });

  const regenerated = await evaluate(
    `await window.api.regenerateStreamOverlayUrl({ id: ${JSON.stringify(overlays[0].id)} })`,
  );
  assert(regenerated.ok && regenerated.data.obsUrl !== overlays[0].obsUrl, "Regenerate did not rotate the URL");
  const oldResponse = await fetch(`${overlays[0].obsUrl}/state`);
  assert(oldResponse.status === 410, `Old overlay URL should return 410, got ${oldResponse.status}`);
  const currentResponse = await fetch(`${regenerated.data.obsUrl}/state`);
  assert(currentResponse.ok, "Regenerated overlay URL is not available");
  step("url-regeneration-and-revocation");

  report.ok = true;
  step("local-obs-suite-finished");
} catch (error) {
  report.errors.push({ message: error.message, stack: error.stack });
  console.error(error.stack || error);
  process.exitCode = 1;
} finally {
  writeFileSync(resolve(output, "obs-report.json"), JSON.stringify(report, null, 2));
  app.close();
  console.log(`OBS report: ${resolve(output, "obs-report.json")}`);
}
