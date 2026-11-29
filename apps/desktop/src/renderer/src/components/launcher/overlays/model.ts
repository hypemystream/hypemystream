import { isGoalOverlayType, likeGoalStateOf, seedLikeGoalTrack } from "@hms/stream-overlays";

export const OTHER_GAMES = { kind: "other" };

export function sameTarget(a, b) {
  return a.kind === b.kind && (a.kind === "other" || (b.kind === "game" && a.gameId === b.gameId));
}

export function isGoalOverlay(overlay) {
  return isGoalOverlayType(overlay.type);
}

export function goalStripGames(overlay, libraryGames, liveGameId) {
  const own = new Set(overlay.games.map((g) => g.gameId));
  const byId = new Map(libraryGames.map((g) => [g.id, g]));
  const out = [];
  if (liveGameId)
    out.push({ gameId: liveGameId, game: byId.get(liveGameId) ?? null, live: true, own: own.has(liveGameId) });
  for (const g of libraryGames) {
    if (g.id !== liveGameId && own.has(g.id)) out.push({ gameId: g.id, game: g, live: false, own: true });
  }
  for (const s of overlay.games) {
    if (s.gameId !== liveGameId && !byId.has(s.gameId))
      out.push({ gameId: s.gameId, game: null, live: false, own: true });
  }
  return out;
}

export function gamesWithoutGoal(overlay, libraryGames, liveGameId) {
  const own = new Set(overlay.games.map((g) => g.gameId));
  return libraryGames.filter((g) => !own.has(g.id) && g.id !== liveGameId);
}

export function newGameConfig(defaults) {
  return {
    goal: defaults.goal,
    onComplete: defaults.onComplete,
    addAmount: defaults.addAmount,
    label: defaults.label,
    event: null,
  };
}

export function sampleRoomTotal(rule) {
  return Math.max(1, Math.round(rule.goal * 0.62));
}

export function previewState(rule, label, roomTotal) {
  return likeGoalStateOf(rule, seedLikeGoalTrack(rule, roomTotal), label, true);
}

export function goalStep(goal) {
  if (goal < 20) return 1;
  if (goal < 100) return 5;
  if (goal < 1000) return 50;
  if (goal < 10000) return 500;
  if (goal < 100000) return 1000;
  return 10000;
}

export function shortCount(n) {
  if (n >= 1000000) return `${Number((n / 1000000).toFixed(1))}M`;
  if (n >= 1000) return `${Number((n / 1000).toFixed(1))}K`;
  return String(n);
}

export function insertToken(template, token, caret) {
  const at = caret === null ? template.length : Math.max(0, Math.min(template.length, caret));
  const before = template.slice(0, at);
  const after = template.slice(at);
  const lead = before.length > 0 && !/\s$/.test(before) ? " " : "";
  const trail = after.length > 0 && !/^\s/.test(after) ? " " : "";
  const piece = `${lead}{${token}}${trail}`;
  return { text: `${before}${piece}${after}`, caret: before.length + piece.length };
}

const COPY_GUIDE_KEY = "hms:copyGuide:overlays";

export function copyGuideHidden() {
  try {
    return localStorage.getItem(COPY_GUIDE_KEY) === "hidden";
  } catch {
    return false;
  }
}

export function setCopyGuideHidden(hidden) {
  try {
    if (hidden) localStorage.setItem(COPY_GUIDE_KEY, "hidden");
    else localStorage.removeItem(COPY_GUIDE_KEY);
  } catch {}
}
const SELECTED_KEY = "hms:overlays:selected";

export function readSelectedOverlay() {
  try {
    return localStorage.getItem(SELECTED_KEY);
  } catch {
    return null;
  }
}

export function storeSelectedOverlay(id) {
  try {
    localStorage.setItem(SELECTED_KEY, id);
  } catch {}
}
