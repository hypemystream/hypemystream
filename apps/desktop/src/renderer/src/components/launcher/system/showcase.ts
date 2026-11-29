const KEY = "hms:entry-showcase:v1";
const MAX = 24;
const PLAYABLE = new Set(["play", "alpha", "beta"]);
function isShowcaseGame(value) {
  if (!value || typeof value !== "object") return false;
  const g = value;
  const optionalString = (v) => v === null || typeof v === "string";
  return (
    typeof g.id === "string" &&
    typeof g.name === "string" &&
    optionalString(g.poster) &&
    optionalString(g.banner) &&
    optionalString(g.icon)
  );
}
function safeUrl(url) {
  return typeof url === "string" && url.startsWith("https://") ? url : null;
}
function toShowcase(games) {
  const out = [];
  const seen2 = new Set();
  for (const game2 of games) {
    if (seen2.has(game2.id)) continue;
    if (!PLAYABLE.has(game2.state ?? "play")) continue;
    const poster = safeUrl(game2.posterUrl);
    const banner = safeUrl(game2.bannerUrl);
    if (!poster && !banner) continue;
    seen2.add(game2.id);
    out.push({ id: game2.id, name: game2.name, poster, banner, icon: safeUrl(game2.iconUrl) });
    if (out.length >= MAX) break;
  }
  return out;
}

export function readShowcase() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isShowcaseGame).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function writeShowcase(games) {
  const next = toShowcase(games);
  if (next.length === 0) return;
  try {
    const raw = JSON.stringify(next);
    if (localStorage.getItem(KEY) !== raw) localStorage.setItem(KEY, raw);
  } catch {}
}

const EXAMPLES_KEY = "hms:entry-examples:v1";
const MAX_EXAMPLES = 60;

export function readExamples() {
  try {
    const raw = localStorage.getItem(EXAMPLES_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== "object") return {};
    const out = {};
    for (const [id, v] of Object.entries(parsed)) {
      const e = v;
      if (e && typeof e.command === "string" && typeof e.description === "string") {
        out[id] = { command: e.command, description: e.description };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function writeExample(gameId, commands) {
  const pick = commands.find((c) => c.enabled && c.name.trim() && c.description.trim());
  if (!pick) return;
  try {
    const all = readExamples();
    const prev = all[gameId];
    if (prev && prev.command === pick.name && prev.description === pick.description) return;
    const rest = Object.entries(all).filter(([id]) => id !== gameId);
    const next = [[gameId, { command: pick.name, description: pick.description }], ...rest];
    localStorage.setItem(EXAMPLES_KEY, JSON.stringify(Object.fromEntries(next.slice(0, MAX_EXAMPLES))));
  } catch {}
}

export function showcasePoster(game2) {
  return game2.poster ?? game2.banner;
}
