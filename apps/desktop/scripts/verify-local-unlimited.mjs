import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
};
const port = Number(option("--port", process.env.CDP_PORT || "9333"));
const outputDirectory = resolve(option("--out", "test-artifacts/local-unlimited"));
mkdirSync(outputDirectory, { recursive: true });

const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const target = targets.find((item) => item.type === "page" && !/jumpscare-overlay/i.test(item.url || ""));
if (!target) throw new Error(`No HypeMyStream renderer target on CDP port ${port}`);

const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolveOpen, reject) => {
  socket.onopen = resolveOpen;
  socket.onerror = reject;
});
let nextId = 0;
const pending = new Map();
const runtimeErrors = [];
const consoleErrors = [];
const steps = [];
let currentStep = "attach";

socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === "Runtime.exceptionThrown") {
    const details = message.params.exceptionDetails;
    runtimeErrors.push({
      step: currentStep,
      text: details.text,
      description: details.exception?.description,
      url: details.url,
    });
  }
  if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
    consoleErrors.push({
      step: currentStep,
      values: message.params.args.map((arg) => arg.value ?? arg.description ?? arg.type),
    });
  }
  const request = pending.get(message.id);
  if (!request) return;
  pending.delete(message.id);
  message.error ? request.reject(new Error(JSON.stringify(message.error))) : request.resolve(message.result);
};

function send(method, params = {}) {
  return new Promise((resolveResult, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve: resolveResult, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const response = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (response.exceptionDetails) {
    throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
  }
  return response.result.value;
}

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
async function waitFor(expression, timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await sleep(200);
  }
  const text = await evaluate("document.body.innerText.slice(0, 3000)");
  throw new Error(`Timed out waiting for ${expression}\n${text}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function screenshot(name) {
  await sleep(250);
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  writeFileSync(resolve(outputDirectory, `${name}.png`), Buffer.from(shot.data, "base64"));
}

async function step(name, action) {
  currentStep = name;
  const beforeErrors = runtimeErrors.length + consoleErrors.length;
  try {
    await action();
    steps.push({ name, ok: true, newErrors: runtimeErrors.length + consoleErrors.length - beforeErrors });
    console.log(`PASS ${name}`);
  } catch (error) {
    steps.push({ name, ok: false, error: error.message });
    await screenshot(`FAIL-${name}`).catch(() => {});
    throw error;
  }
}

async function clickButton(text, { includes = false, optional = false } = {}) {
  const clicked = await evaluate(`(() => {
    const wanted = ${JSON.stringify(text)};
    const buttons = [...document.querySelectorAll('button')].filter((el) => !el.disabled);
    const button = buttons.find((el) => {
      const value = (el.innerText || el.textContent || '').trim().replace(/\\s+/g, ' ');
      return ${includes} ? value.includes(wanted) : value === wanted;
    });
    if (!button) return false;
    button.click();
    return true;
  })()`);
  if (!clicked && !optional) {
    const buttons = await evaluate(
      "[...document.querySelectorAll('button')].map((el) => el.innerText.trim()).filter(Boolean)",
    );
    throw new Error(`Button not found: ${text}. Available: ${JSON.stringify(buttons)}`);
  }
  return clicked;
}

async function clickAria(label, { optional = false } = {}) {
  const clicked = await evaluate(`(() => {
    const button = document.querySelector('button[aria-label=' + JSON.stringify(${JSON.stringify(label)}) + ']');
    if (!button || button.disabled) return false;
    button.click();
    return true;
  })()`);
  if (!clicked && !optional) throw new Error(`Button with aria-label not found: ${label}`);
  return clicked;
}

async function openAccount() {
  const expanded = await evaluate(
    "document.querySelector('button[aria-label=\"Account\"]')?.getAttribute('aria-expanded')",
  );
  if (expanded !== "true") {
    const clicked = await evaluate(`(() => {
      const button = document.querySelector('button[aria-label="Account"]');
      if (!button) return false;
      button.click();
      return true;
    })()`);
    assert(clicked, "Account button was not found");
    await sleep(150);
  }
}

async function openAccountPage(label) {
  await openAccount();
  await clickButton(label);
  await sleep(700);
}

async function api(expression) {
  return evaluate(`(async () => (${expression}))()`);
}

await send("Page.enable");
await send("Runtime.enable");
await send("Page.addScriptToEvaluateOnNewDocument", {
  source:
    "window.__hmsE2EErrors = []; window.addEventListener('unhandledrejection', (event) => window.__hmsE2EErrors.push(String(event.reason)));",
});

try {
  await step("boot-without-auth-or-paywall", async () => {
    // A fresh profile has no LIVE username, so the app asks for one first; give it a test name to get past that.
    const identities = await api("(await window.api.getMe()).data.liveIdentities");
    if (identities.length === 0) await api("await window.api.setLiveHandle({ platform: 'tiktok', handle: 'hms_e2e' })");
    await send("Page.reload", { ignoreCache: true });
    await waitFor("document.querySelector('.ql-shell')");
    await sleep(1500);
    const result = await api(`{
      me: await window.api.getMe(),
      tiers: await window.api.getTiers(),
      status: await window.api.getAppStatus(),
      flags: await window.api.getFeatureFlags(),
      loginInputs: document.querySelectorAll('input[type="password"]').length,
      body: document.body.innerText
    }`);
    assert(result.me.ok && result.me.data.user.id === "local-unlimited-user", "Local user was not returned");
    assert(result.me.data.user.emailVerifiedAt, "Local user is not verified");
    assert(
      Object.values(result.me.data.activeLimits).every((value) => value === null),
      "Plan limits remain",
    );
    assert(result.tiers.ok && result.tiers.data.paymentsEnabled === false, "Payments are enabled");
    assert(result.status.ok && result.status.data.maintenance.active === false, "Maintenance gate is active");
    assert(result.flags.flags["lucky.widgets"] === true, "Lucky feature is disabled");
    assert(result.loginInputs === 0, "Login form is visible");
    assert(!/Upgrade|Checkout|Subscribe now|Paywall/i.test(result.body), "Paywall text is visible on boot");
    await screenshot("01-dashboard-empty");
  });

  await step("library-all-games-unlocked", async () => {
    await clickButton("Library");
    await waitFor("document.querySelector('.lb')");
    await sleep(1200);
    const result = await api(`{
      games: await window.api.getGames(),
      userGames: await window.api.getUserGames(),
      body: document.body.innerText
    }`);
    assert(result.games.ok && result.games.data.length >= 100, "Local catalog is incomplete");
    // As in the original catalog: alpha/beta games are playable, and two games were never released.
    const lockedInOriginal = new Set(["game-rollin-ravioli", "0b6bb647-3e6a-4f76-ac97-cd46d70dffb9"]);
    const locked = result.games.data.filter(
      (game) => !["play", "alpha", "beta"].includes(game.state) && !lockedInOriginal.has(game.id),
    );
    assert(locked.length === 0, `Catalog contains locked games: ${locked.map((game) => game.id).join(", ")}`);
    assert(result.userGames.ok, "User game library failed");
    assert(!result.body.includes("locked:plan"), "Plan lock is present in the catalog");
    await screenshot("02-library-unlocked");
  });

  await step("add-game-through-ui", async () => {
    const gameName = "Minecraft - Survival";
    const alreadyAdded = await evaluate(`(async () => {
      const [games, userGames] = await Promise.all([window.api.getGames(), window.api.getUserGames()]);
      const game = games.data.find((item) => item.name === ${JSON.stringify(gameName)});
      return Boolean(game && userGames.data.some((item) => item.gameId === game.id));
    })()`);
    const clicked =
      alreadyAdded ||
      (await evaluate(`(() => {
      const card = [...document.querySelectorAll('.lb-card')].find((el) => el.innerText.includes(${JSON.stringify(gameName)}));
      if (!card) return false;
      const button = [...card.querySelectorAll('button')].find((el) => el.innerText.trim() === 'Add');
      if (!button) return false;
      button.click();
      return true;
    })()`));
    if (!clicked) {
      // The Library page shows a selection of cards, not every game; add it the way the card's button does.
      const added = await api(`await (async () => {
        const games = await window.api.getGames();
        const game = games.data.find((item) => item.name === ${JSON.stringify(gameName)});
        return window.api.addUserGame(game.id);
      })()`);
      assert(added.ok, `Could not add ${gameName}`);
    }
    await sleep(1000);
    const userGames = await api("await window.api.getUserGames()");
    assert(userGames.ok && userGames.data.length > 0, "No game was added");

    const game = await evaluate(`(async () => {
      const games = await window.api.getGames();
      return games.data.find((game) => game.name === ${JSON.stringify(gameName)});
    })()`);
    const commands = await api(`await window.api.getGameCommands(${JSON.stringify(game.id)})`);
    assert(commands.ok && commands.data.length > 0, "Local commands are missing");
    const existing = await api(`await window.api.getTriggerMappings(${JSON.stringify(game.id)})`);
    if (existing.data.length === 0) {
      const mapping = await api(`await window.api.createTriggerMapping({
        gameId: ${JSON.stringify(game.id)},
        trigger: 'like',
        likesRequired: 10,
        commandId: ${JSON.stringify(commands.data[0].id)},
        commandParams: {},
        enabled: true,
        platform: 'tiktok'
      })`);
      assert(mapping.ok && mapping.data.locked === false, "Mapping is locked");
    }
    await screenshot("03-game-added");
  });

  await step("game-and-banner-editor", async () => {
    await send("Page.reload", { ignoreCache: true });
    await waitFor("document.querySelector('.ql-shell')");
    await sleep(900);
    await clickButton("Play");
    await sleep(700);
    const openedGame = await clickButton("Open game page", { optional: true });
    if (!openedGame) await clickButton("Minecraft - Survival", { includes: true, optional: true });
    await sleep(1800);
    const text = await evaluate("document.body.innerText");
    assert(text.includes("Minecraft - Survival"), "Game page did not open");
    assert(!text.includes("Upgrade"), "Upgrade paywall is visible on the game page");
    await screenshot("04-game-page");
    const opened = await clickAria("Edit Banner Overlay");
    assert(opened, "Banner editor did not open");
    await sleep(1500);
    const banner = await api("await window.api.getBannerOverlay()");
    assert(banner.ok && banner.data.bannerOverlay.id === "local-banner-overlay", "Local banner is unavailable");
    const bannerText = await evaluate("document.body.innerText");
    assert(!bannerText.includes("Couldn't load this game's banner"), "Banner game state failed");
    assert(!bannerText.includes("Nothing on your banner yet"), "Banner mappings are not rendered");
    await screenshot("05-banner-editor");
  });

  await step("soundboard-and-local-media", async () => {
    await clickButton("Sounds & Scares");
    await sleep(1200);
    const wav = "UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=";
    const upload = await evaluate(`(async () => {
      const binary = atob(${JSON.stringify(wav)});
      return window.api.uploadAudioFile({ fileName: 'local-e2e.wav', bytes: Uint8Array.from(binary, (char) => char.charCodeAt(0)) });
    })()`);
    assert(upload.ok && upload.data.url.startsWith("data:audio/wav;base64,"), "Local audio upload failed");
    await send("Page.reload", { ignoreCache: true });
    await waitFor("document.querySelector('.ql-shell')");
    await sleep(700);
    await clickButton("Sounds & Scares");
    await sleep(700);
    const opened = await evaluate(`(() => {
      const button = [...document.querySelectorAll('button')].find((el) => !el.disabled && el.innerText.trim().startsWith('A gift'));
      if (!button) return false;
      button.click();
      return true;
    })()`);
    assert(opened, "The Add sound preset button was not found");
    await sleep(900);
    const editorText = await evaluate("document.body.innerText");
    assert(editorText.includes("New sound"), "The correct SoundEditor did not open");
    assert(!editorText.includes("This page couldn’t open"), "SoundEditor crashed while opening");
    await waitFor("document.querySelector('[title=\"local-e2e.wav\"] input[type=\"radio\"]')", 10000);
    const picked = await evaluate(`(() => {
      const input = document.querySelector('[title="local-e2e.wav"] input[type="radio"]');
      if (!input) return false;
      input.click();
      return true;
    })()`);
    assert(picked, "The uploaded local audio was not selectable");
    await clickButton("Add sound");
    await sleep(1000);
    const mappings = await api("await window.api.getSoundboardMappings()");
    assert(mappings.ok && mappings.data.length > 0, "Soundboard mapping was not created through the UI");
    assert(mappings.data.every((mapping) => !mapping.locked), "Soundboard mapping is locked");
    const text = await evaluate("document.body.innerText");
    assert(!text.includes("Upgrade"), "Upgrade paywall is visible in Sounds");
    assert(!text.includes("This page couldn’t open"), "Soundboard crashed after adding a sound");
    assert(!text.includes("NaN"), "Local audio metadata contains invalid values");
    await screenshot("06-soundboard");
  });

  await step("unlimited-overlays", async () => {
    const current = await api("await window.api.getStreamOverlays()");
    assert(current.ok, "Stream overlay list failed");
    const types = ["like_goal", "coin_jar", "gift_rain", "balloon_pop", "king_of_the_hill"];
    for (let index = current.data.overlays.length; index < 22; index++) {
      const created = await api(
        `await window.api.createStreamOverlay({ type: ${JSON.stringify(types[index % types.length])}, name: ${JSON.stringify(`E2E Overlay ${index + 1}`)} })`,
      );
      assert(created.ok && created.data.locked === false, `Overlay ${index + 1} was locked`);
    }
    await send("Page.reload", { ignoreCache: true });
    await waitFor("document.querySelector('.ql-shell')");
    await sleep(700);
    await clickButton("Overlays");
    await sleep(1500);
    const list = await api("await window.api.getStreamOverlays()");
    assert(list.data.overlays.length >= 22, "Overlay cap still applies");
    assert(list.data.access.designs && list.data.access.styling, "Overlay design access is restricted");
    assert(
      list.data.overlays.every((overlay) => !overlay.locked),
      "An overlay is locked",
    );
    const text = await evaluate("document.body.innerText");
    assert(text.includes("E2E Overlay"), "Created overlays are not rendered in the UI");
    assert(!text.includes("Upgrade"), "Upgrade paywall is visible in Overlays");
    await screenshot("07-overlays-unlimited");
  });

  await step("tts-all-voices", async () => {
    await clickButton("TTS");
    await sleep(1200);
    const settings = await api("await window.api.getTtsSettings()");
    assert(settings.ok && settings.data.voiceLocked === false, "TTS voice is locked");
    assert(settings.data.effectiveVoice === settings.data.voice, "TTS effective voice overrides the unlocked voice");
    const text = await evaluate("document.body.innerText");
    assert(!text.includes("Upgrade"), "Upgrade paywall is visible in TTS");
    await screenshot("08-tts");
  });

  await step("settings-no-account-or-billing-gates", async () => {
    await openAccountPage("Settings");
    const text = await evaluate("document.body.innerText");
    const me = await api("await window.api.getMe()");
    assert(me.ok && me.data.user.email === "local@localhost", "Local account is missing in Settings");
    assert(!text.includes("Password"), "Password controls remain in local mode");
    assert(!text.includes("Upgrade"), "Upgrade paywall is visible in Settings");
    assert(!text.includes("Billing"), "Billing controls remain in local mode");
    await screenshot("09-settings-local");
  });

  await step("webhooks-and-profiles", async () => {
    await openAccountPage("Webhooks");
    await sleep(1000);
    const profiles = await api("await window.api.getWebhookProfiles()");
    assert(profiles.ok && profiles.data.locked === false, "Webhook profiles are locked");
    const created = await api(
      "await window.api.createWebhookMapping({ trigger: 'like', likesRequired: 15, url: 'http://127.0.0.1:65530/webhook', method: 'POST', enabled: true, platform: 'tiktok' })",
    );
    assert(created.ok && created.data.locked === false, "Webhook mapping is locked");
    const text = await evaluate("document.body.innerText");
    assert(!text.includes("Upgrade"), "Upgrade paywall is visible in Webhooks");
    await screenshot("10-webhooks");
  });

  await step("lucky-wheel-and-cards", async () => {
    await openAccountPage("Lucky Wheel");
    await sleep(1200);
    const widgets = await api("await window.api.getLuckyWidgets()");
    assert(widgets.ok && widgets.data.widgets.wheel.locked === false, "Lucky Wheel is locked");
    assert(widgets.data.widgets.cards.locked === false, "Lucky Cards is locked");
    let text = await evaluate("document.body.innerText");
    assert(!text.includes("Upgrade"), "Upgrade paywall is visible in Lucky Wheel");
    await screenshot("11-lucky-wheel");
    await openAccountPage("Lucky Cards");
    await sleep(800);
    text = await evaluate("document.body.innerText");
    assert(!text.includes("Upgrade"), "Upgrade paywall is visible in Lucky Cards");
    await screenshot("12-lucky-cards");
  });

  await step("mute-wheel-unlocked", async () => {
    const dto = await api("await window.api.getMuteWheel()");
    assert(dto.ok && dto.data.locked === false, "Mute Wheel is locked");
    await clickButton("Play");
    await sleep(700);
    const opened = await clickAria("Open Mute Wheel");
    assert(opened, "Mute Wheel page did not open");
    await sleep(1200);
    const text = await evaluate("document.body.innerText");
    assert(!text.includes("Upgrade"), "Upgrade paywall is visible in Mute Wheel");
    await screenshot("13-mute-wheel");
  });

  await step("support-and-news-offline", async () => {
    await openAccountPage("Help & support");
    await sleep(700);
    const tickets = await api("await window.api.getTickets()");
    assert(tickets.ok && Array.isArray(tickets.data), "Support tickets failed");
    await screenshot("14-support");
    await openAccountPage("News & updates");
    await sleep(700);
    const news = await api("await window.api.getNews()");
    const changelogs = await api("await window.api.getChangelogs()");
    assert(news.ok && changelogs.ok, "Offline news failed");
    await screenshot("15-news");
  });

  await step("account-menu-has-no-logout", async () => {
    await openAccount();
    const text = await evaluate("document.body.innerText");
    assert(text.includes("Self-hosted · runs on this computer"), "Self-hosted label is missing");
    assert(!text.includes("Log Out"), "Logout remains in the local account menu");
    await screenshot("16-account-menu");
  });

  await sleep(500);
  const rejected = await evaluate("window.__hmsE2EErrors || []");
  assert(rejected.length === 0, `Unhandled renderer rejections: ${JSON.stringify(rejected)}`);
  assert(runtimeErrors.length === 0, `Renderer exceptions: ${JSON.stringify(runtimeErrors)}`);
  assert(consoleErrors.length === 0, `Console errors: ${JSON.stringify(consoleErrors)}`);

  const report = { ok: true, target: target.url, outputDirectory, steps, runtimeErrors, consoleErrors };
  writeFileSync(resolve(outputDirectory, "e2e-report.json"), JSON.stringify(report, null, 2));
  console.log(`E2E PASS: ${steps.length} steps. Report: ${resolve(outputDirectory, "e2e-report.json")}`);
} catch (error) {
  const report = {
    ok: false,
    error: error.message,
    target: target.url,
    outputDirectory,
    steps,
    runtimeErrors,
    consoleErrors,
  };
  writeFileSync(resolve(outputDirectory, "e2e-report.json"), JSON.stringify(report, null, 2));
  console.error(error.stack || error);
  process.exitCode = 1;
} finally {
  socket.close();
}
