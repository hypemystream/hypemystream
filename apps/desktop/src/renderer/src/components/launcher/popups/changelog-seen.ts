const SEEN_KEY = "hms:changelogSeen";
const LEGACY_KEY = "hms:lastSeenChangelogVersion";
export const targetOf = (release) => release.target || "desktop";

export function readSeen(storage = safeStorage()) {
  try {
    const raw = storage?.getItem(SEEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.v !== 1 || typeof parsed.at !== "string" || !parsed.targets || typeof parsed.targets !== "object") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readLegacy(storage = safeStorage()) {
  try {
    return storage?.getItem(LEGACY_KEY) ?? null;
  } catch {
    return null;
  }
}

export function markAllSeen(all, now = new Date(), storage = safeStorage()) {
  const targets = {};
  for (const release of all) {
    const target = targetOf(release);
    if (!(target in targets)) targets[target] = release.version;
  }
  const seen2 = { v: 1, at: now.toISOString(), targets };
  try {
    storage?.setItem(SEEN_KEY, JSON.stringify(seen2));
    if (all[0]) storage?.setItem(LEGACY_KEY, all[0].version);
  } catch {}
  return seen2;
}

export function selectWelcomeReleases(all, isRelevant, seen2, legacyLastSeen) {
  const relevant = all.filter(isRelevant);
  if (!seen2) {
    if (legacyLastSeen == null) return { firstRun: true, releases: [], since: null };
    const anchor = all.find((r) => r.version === legacyLastSeen);
    if (!anchor) return { firstRun: false, releases: relevant.slice(0, 1), since: null };
    return { firstRun: false, releases: relevant.filter((r) => r.date > anchor.date), since: anchor.date };
  }
  const seenDay = seen2.at.slice(0, 10);
  const byTarget = new Map();
  for (const release of relevant) {
    const list = byTarget.get(targetOf(release)) ?? [];
    list.push(release);
    byTarget.set(targetOf(release), list);
  }
  const unseen = new Set();
  for (const [target, list] of byTarget) {
    const version = seen2.targets[target];
    const index = version ? list.findIndex((r) => r.version === version) : -1;
    const fresh = index >= 0 ? list.slice(0, index) : list.filter((r) => r.date > seenDay);
    for (const release of fresh) unseen.add(release);
  }
  return { firstRun: false, releases: relevant.filter((r) => unseen.has(r)), since: seen2.at };
}

export function hasWelcomeReleases(all, isRelevant) {
  const picked = selectWelcomeReleases(all, isRelevant, readSeen(), readLegacy());
  return !picked.firstRun && picked.releases.length > 0;
}

export function notesPreview(markdown) {
  return markdown
    .split("\n")
    .filter((line) => !/^\s*(#{1,6}\s|[-*_]{3,}\s*$)/.test(line))
    .map((line) =>
      line
        .replace(/^\s*([-*+]|\d+\.)\s+/, "")
        .replace(/\*\*|__|`/g, "")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .trim(),
    )
    .filter(Boolean)
    .join(" ");
}

export function releaseDate(date) {
  const m2 = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!m2) {
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return new Date(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
}

function safeStorage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
