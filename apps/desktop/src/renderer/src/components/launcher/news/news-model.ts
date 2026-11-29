const DAY_MS = 86400000;
const NEW_GAME_DAYS = 30;
const FIRST_VISIT_DAYS = 30;
const LAST_VISIT_KEY = "hms:newsLastVisit";
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseDay(value) {
  if (!value) return 0;
  const m = DATE_ONLY.exec(value.trim());
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  return Date.parse(value) || 0;
}

const byNewest = (a, b) => b.time - a.time || b.published - a.published;

export function buildReleases(changelogs, games) {
  const byId = new Map(games.map((g) => [g.id, g]));
  const out = [];
  changelogs.forEach((release, index) => {
    const target = release.target ?? "desktop";
    const game = target === "desktop" ? null : (byId.get(target) ?? null);
    if (target !== "desktop" && !game) return;
    const time = parseDay(release.date);
    const publishedAt = release.publishedAt;
    out.push({
      kind: "release",
      key: `r:${release.id ?? `${target}:${release.version}:${release.date}:${index}`}`,
      scope: game ? "game" : "app",
      game,
      version: release.version,
      time,
      published: parseDay(publishedAt) || time,
      entries: (release.entries ?? [])
        .map((e) => ({ type: e.type, text: (e.text ?? "").trim() }))
        .filter((e) => e.text.length > 0),
      body: (release.body ?? "").trim(),
    });
  });
  return out.sort(byNewest);
}

export function buildPosts(news) {
  return news
    .map((item) => {
      const time = parseDay(item.publishedAt);
      return {
        kind: "post",
        key: `n:${item.id}`,
        title: item.title.trim(),
        paragraphs: item.body
          .split(/\r?\n\s*\r?\n/)
          .map((p) => p.replace(/\s*\r?\n\s*/g, " ").trim())
          .filter(Boolean),
        imageUrl: item.imageUrl,
        time,
        published: time,
      };
    })
    .sort(byNewest);
}

export function buildEverything(posts, releases) {
  return [...posts, ...releases].sort(byNewest);
}

export function hasArt(game) {
  return Boolean(game.posterUrl || game.bannerUrl || game.iconUrl);
}

export function pickNewGames(games, now, min = 6, max = 24) {
  const sorted = games
    .filter(hasArt)
    .map((game) => ({ game, time: parseDay(game.createdAt) }))
    .filter((g) => g.time > 0)
    .sort((a, b) => b.time - a.time);
  const recentCount = sorted.filter((g) => isNewGameAt(g.time, now)).length;
  return { list: sorted.slice(0, Math.min(max, Math.max(min, recentCount))).map((g) => g.game), recentCount };
}

function isNewGameAt(createdTime, now) {
  return createdTime > 0 && now - createdTime <= NEW_GAME_DAYS * DAY_MS;
}

export function isNewGame(game, now) {
  return game ? isNewGameAt(parseDay(game.createdAt), now) : false;
}

export function monthKey(time) {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function groupMonths(items) {
  const out = [];
  for (const item of items) {
    const key = monthKey(item.time);
    const last = out[out.length - 1];
    const found = last?.key === key ? last : out.find((m) => m.key === key);
    if (found) found.count++;
    else out.push({ key, time: item.time, count: 1 });
  }
  return out.sort((a, b) => b.key.localeCompare(a.key));
}

export function monthsWithCounts(all, shown) {
  const counts = new Map(groupMonths(shown).map((m) => [m.key, m.count]));
  return groupMonths(all).map((m) => ({ ...m, count: counts.get(m.key) ?? 0 }));
}

const HEADING = /^\s{0,3}#{1,6}\s+/;
const BOLD_LINE = /^\s*(\*\*|__)[^*_]+(\*\*|__)\s*:?\s*$/;
const LIST_ITEM = /^\s*([-*+]|\d+[.)])\s+/;
function stripInline(text) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[^*\w])[*_]([^*_]+)[*_](?=[^*\w]|$)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

export function markdownToPlain(md) {
  return md
    .split(/\r?\n/)
    .filter((l) => l.trim() && !HEADING.test(l) && !BOLD_LINE.test(l) && !/^\s*([-*_])\1{2,}\s*$/.test(l))
    .map((l) => stripInline(l.replace(LIST_ITEM, "").replace(/^\s*>\s?/, "")))
    .filter(Boolean)
    .join(" · ");
}

function markdownToText(md) {
  return md
    .split(/\r?\n/)
    .map((l) =>
      stripInline(
        l
          .replace(HEADING, "")
          .replace(LIST_ITEM, "")
          .replace(/^\s*>\s?/, ""),
      ),
    )
    .filter(Boolean)
    .join(" ");
}

export function splitNotes(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  let heading = null;
  if (i < lines.length && HEADING.test(lines[i])) {
    heading = stripInline(lines[i].replace(HEADING, "").replace(/\s+#+\s*$/, ""));
    i++;
  }
  const start = i;
  while (i < lines.length && !HEADING.test(lines[i]) && !BOLD_LINE.test(lines[i]) && !LIST_ITEM.test(lines[i])) i++;
  const intro = lines.slice(start, i).join("\n").trim();
  const rest = lines.slice(i).join("\n").trim();
  if (!rest || intro.length > 420) return { heading, intro: "", rest: [intro, rest].filter(Boolean).join("\n\n") };
  return { heading, intro, rest };
}

export function normalizeQuery(query) {
  return query.trim().toLocaleLowerCase();
}

function includes(text, q) {
  return Boolean(text) && text.toLocaleLowerCase().includes(q);
}

export function releaseMatches(item, q, appName) {
  if (!q) return true;
  return (
    includes(item.game?.name ?? appName, q) ||
    includes(`v${item.version}`, q) ||
    item.entries.some((e) => includes(e.text, q)) ||
    includes(markdownToText(item.body), q)
  );
}

export function postMatches(item, q) {
  if (!q) return true;
  return includes(item.title, q) || item.paragraphs.some((p) => includes(p, q));
}

export function splitMatches(text, q) {
  if (!q) return [{ text, hit: false, at: 0 }];
  const lower = text.toLocaleLowerCase();
  const out = [];
  let at = 0;
  for (let found = lower.indexOf(q); found !== -1; found = lower.indexOf(q, at)) {
    if (found > at) out.push({ text: text.slice(at, found), hit: false, at });
    out.push({ text: text.slice(found, found + q.length), hit: true, at: found });
    at = found + q.length;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false, at });
  return out.length ? out : [{ text, hit: false, at: 0 }];
}

export function keyed(items, id) {
  const seen = new Map();
  return items.map((item) => {
    const base = id(item);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { key: n > 1 ? `${base}#${n}` : base, item };
  });
}

export function readLastVisit(storage = safeStorage()) {
  try {
    const raw = storage?.getItem(LAST_VISIT_KEY);
    const value = raw ? Number(raw) : Number.NaN;
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeLastVisit(time, storage = safeStorage()) {
  try {
    storage?.setItem(LAST_VISIT_KEY, String(Math.round(time)));
  } catch {}
}

function safeStorage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function lastVisitBaseline(now, stored) {
  return stored ?? now - FIRST_VISIT_DAYS * DAY_MS;
}
