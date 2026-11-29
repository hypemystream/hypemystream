import {
  capText,
  safeMediaUrl,
  resolveLikeGoal,
  resolvedLikeGoalKey,
  seedLikeGoalTrack,
  likeGoalStateOf,
  advanceLikeGoalTrack,
  LIKE_GOAL_FIRES_PER_SAMPLE_CAP,
  FOLLOWER_ALERT_LIMITS,
  COIN_JAR_LIMITS,
  GIFT_RAIN_LIMITS,
  BALLOON_POP_LIMITS,
  balloonAirOf,
  KING_OF_THE_HILL_LIMITS,
} from "@hms/stream-overlays";

const NOTHING$1 = { updates: [], fires: [] };
function toOverlayViewer(viewer) {
  return { name: capText(viewer.nickname, 40) || "Unknown", avatar: safeMediaUrl(viewer.avatarUrl) };
}
function viewerKey(viewer) {
  const id = viewer.id?.trim();
  if (id) return `id:${id}`;
  const name = viewer.nickname?.trim().replace(/^@/, "").toLowerCase();
  return name && name !== "unknown" ? `name:${name}` : null;
}
function update(overlayId, state, justCompleted = false) {
  return { overlayId, state, source: "default", justCompleted };
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
class DayTracker {
  day = null;
  /** True once when the day store's day differs from the one seen before (never on the first look). */
  rolled(ctx) {
    const day = ctx.dayStore?.day() ?? null;
    if (day === null) return false;
    const before = this.day;
    this.day = day;
    return before !== null && before !== day;
  }
}
class CountedGoalEngine {
  constructor(type, amountOf) {
    this.type = type;
    this.amountOf = amountOf;
  }
  total = 0;
  entries = new Map();
  startStream() {
    this.total = 0;
    this.entries.clear();
  }
  /** This stream's count so far. */
  count() {
    return this.total;
  }
  reconcile(overlays, ctx) {
    const seen = new Set();
    const updates = [];
    for (const overlay of overlays) {
      seen.add(overlay.id);
      const resolved = resolveLikeGoal(overlay, ctx.gameId);
      const key = resolvedLikeGoalKey(resolved);
      const existing = this.entries.get(overlay.id);
      const entry =
        existing && existing.key === key
          ? { ...existing, resolved }
          : { key, resolved, track: seedLikeGoalTrack(resolved.rule, this.total) };
      this.entries.set(overlay.id, entry);
      updates.push({
        overlayId: overlay.id,
        state: likeGoalStateOf(resolved.rule, entry.track, resolved.label, true),
        source: resolved.source,
        justCompleted: false,
      });
    }
    for (const id of [...this.entries.keys()]) if (!seen.has(id)) this.entries.delete(id);
    return { updates, fires: [] };
  }
  add(amount, overlays, ctx) {
    if (!(amount > 0)) return NOTHING$1;
    this.total += Math.floor(amount);
    const updates = [];
    const fires = [];
    for (const overlay of overlays) {
      const entry = this.entries.get(overlay.id);
      if (!entry) continue;
      const { track, hits } = advanceLikeGoalTrack(
        entry.track,
        entry.resolved.rule,
        this.total,
        LIKE_GOAL_FIRES_PER_SAMPLE_CAP,
      );
      entry.track = track;
      const { resolved } = entry;
      if (
        hits > 0 &&
        resolved.source === "game" &&
        resolved.event &&
        resolved.gameId &&
        resolved.gameId === ctx.gameId
      ) {
        fires.push({ overlayId: overlay.id, gameId: resolved.gameId, event: resolved.event, count: hits });
      }
      updates.push({
        overlayId: overlay.id,
        state: likeGoalStateOf(resolved.rule, track, resolved.label, true),
        source: resolved.source,
        justCompleted: hits > 0,
      });
    }
    return { updates, fires };
  }
  onFollow(event, overlays, ctx) {
    return this.amountOf.follow ? this.add(this.amountOf.follow(event), overlays, ctx) : NOTHING$1;
  }
  onShare(event, overlays, ctx) {
    return this.amountOf.share ? this.add(this.amountOf.share(event), overlays, ctx) : NOTHING$1;
  }
  onGift(event, overlays, ctx) {
    return this.amountOf.gift ? this.add(this.amountOf.gift(event), overlays, ctx) : NOTHING$1;
  }
  sample() {
    return NOTHING$1;
  }
}
function coinsOf(event) {
  if (event.unit && event.unit !== "diamonds") return 0;
  return Math.max(0, event.units) * Math.max(0, event.value);
}
class FollowerAlertEngine {
  type = "follower_alert";
  seen = new Set();
  seq = 0;
  recent = [];
  stream = "";
  /** Per overlay: the seq when it joined this stream (alerts at or below it are not its own). */
  joined = new Map();
  startStream(ctx) {
    this.seen.clear();
    this.seq = 0;
    this.recent = [];
    this.stream = ctx.streamId;
    this.joined.clear();
  }
  state(overlayId) {
    const from = this.joined.get(overlayId) ?? this.seq;
    return { stream: this.stream, seq: this.seq, recent: this.recent.filter((a) => a.seq > from), visible: true };
  }
  reconcile(overlays) {
    const ids = new Set(overlays.map((o) => o.id));
    for (const id of [...this.joined.keys()]) if (!ids.has(id)) this.joined.delete(id);
    for (const id of ids) if (!this.joined.has(id)) this.joined.set(id, this.seq);
    return { updates: overlays.map((o) => update(o.id, this.state(o.id))), fires: [] };
  }
  onFollow(event, overlays) {
    const key = viewerKey(event.viewer);
    if (key) {
      if (this.seen.has(key)) return NOTHING$1;
      this.seen.add(key);
    }
    this.seq += 1;
    this.recent.push({ seq: this.seq, viewer: toOverlayViewer(event.viewer) });
    if (this.recent.length > FOLLOWER_ALERT_LIMITS.recent) this.recent.shift();
    return this.reconcile(overlays);
  }
  sample() {
    return NOTHING$1;
  }
}
const COIN_JAR_DROPS_PER_GIFT = 60;
class GiftLogEngine {
  constructor(type, limits) {
    this.type = type;
    this.limits = limits;
  }
  stream = "";
  seq = 0;
  gifts = [];
  drops = [];
  startStream(ctx) {
    this.stream = ctx.streamId;
    this.seq = 0;
    this.gifts = [];
    this.drops = [];
  }
  state() {
    return { stream: this.stream, seq: this.seq, gifts: this.gifts, drops: this.drops, visible: true };
  }
  reconcile(overlays) {
    const state = this.state();
    return { updates: overlays.map((o) => update(o.id, state)), fires: [] };
  }
  onGift(event, overlays) {
    const count = Math.min(COIN_JAR_DROPS_PER_GIFT, Math.max(0, Math.floor(event.units)));
    if (count === 0) return NOTHING$1;
    const image = safeMediaUrl(event.giftImageUrl);
    const value = Math.max(1, Math.round(event.value));
    let index = this.gifts.findIndex((g) => g.image === image && g.value === value);
    if (index < 0) {
      this.gifts = [...this.gifts, { image, value }];
      index = this.gifts.length - 1;
    }
    const added = [];
    for (let i = 0; i < count; i++) added.push([++this.seq, index]);
    this.drops = [...this.drops, ...added].slice(-this.limits.drops);
    if (this.gifts.length > this.limits.gifts) this.compact();
    return this.reconcile(overlays);
  }
  /** Drops the gift pictures no piece in the log points at any more, and renumbers the rest. */
  compact() {
    const used = [...new Set(this.drops.map(([, index]) => index))].sort((a, b) => a - b);
    const remap = new Map(used.map((old, next) => [old, next]));
    this.gifts = used.map((old) => this.gifts[old]).slice(-this.limits.gifts);
    this.drops = this.drops.flatMap(([seq, index]) => {
      const next = remap.get(index);
      return next === undefined || next >= this.gifts.length ? [] : [[seq, next]];
    });
  }
  sample() {
    return NOTHING$1;
  }
}
class CoinJarEngine extends GiftLogEngine {
  constructor() {
    super("coin_jar", COIN_JAR_LIMITS);
  }
}
class GiftRainEngine extends GiftLogEngine {
  constructor() {
    super("gift_rain", GIFT_RAIN_LIMITS);
  }
}
const BALLOON_PUFFS_PER_BATCH = 10;
class BalloonPopEngine {
  type = "balloon_pop";
  stream = "";
  seq = 0;
  tracks = new Map();
  startStream(ctx) {
    this.stream = ctx.streamId;
    this.seq = 0;
    this.tracks = new Map();
  }
  track(id) {
    let t = this.tracks.get(id);
    if (!t) {
      t = { air: 0, pops: 0, likes: 0, gifts: [], drops: [] };
      this.tracks.set(id, t);
    }
    return t;
  }
  state(o) {
    const t = this.track(o.id);
    const size = Math.max(1, o.defaultConfig.popRoses);
    return {
      stream: this.stream,
      seq: this.seq,
      pops: t.pops,
      level: Math.round(1000 * Math.min(1, t.air / size)),
      gifts: t.gifts,
      drops: t.drops,
      visible: true,
    };
  }
  /** Adds `air` to one balloon as one drop (index -1: likes). */
  add(o, t, index, air) {
    const size = Math.max(1, o.defaultConfig.popRoses);
    t.air += air;
    let popped = 0;
    if (t.air >= size) {
      popped = 1;
      t.pops++;
      t.air = Math.min(size / 2, t.air - size);
    }
    t.drops.push([++this.seq, index, Math.round(1000 * Math.min(1, t.air / size)), popped]);
    if (t.drops.length > BALLOON_POP_LIMITS.drops) t.drops = t.drops.slice(-40);
  }
  /** The gift's row in this balloon's picture table (pictures no drop points at any more are dropped first). */
  giftIndex(t, image, value) {
    const known = t.gifts.findIndex((g) => g.image === image && g.value === value);
    if (known >= 0) return known;
    if (t.gifts.length >= BALLOON_POP_LIMITS.gifts) {
      const used = [...new Set(t.drops.map(([, i]) => i).filter((i) => i >= 0))].sort((a, b) => a - b);
      const keep = used.slice(-39);
      const remap = new Map(keep.map((old, next) => [old, next]));
      t.gifts = keep.map((old) => t.gifts[old]);
      t.drops = t.drops.map(([seq, i, after, pop]) => [seq, i < 0 ? -1 : (remap.get(i) ?? -1), after, pop]);
    }
    t.gifts = [...t.gifts, { image, value }];
    return t.gifts.length - 1;
  }
  reconcile(overlays) {
    return { updates: overlays.map((o) => update(o.id, this.state(o))), fires: [] };
  }
  onGift(event, overlays) {
    const count = Math.min(COIN_JAR_DROPS_PER_GIFT, Math.max(0, Math.floor(event.units)));
    if (count === 0 || overlays.length === 0) return NOTHING$1;
    const image = safeMediaUrl(event.giftImageUrl);
    const value = Math.max(1, Math.round(event.value));
    for (const o of overlays) {
      const t = this.track(o.id);
      const index = this.giftIndex(t, image, value);
      for (let i = 0; i < count; i++) this.add(o, t, index, balloonAirOf(value));
    }
    return this.reconcile(overlays);
  }
  onLikeBatch(event, overlays) {
    const counted = overlays.filter((o) => o.defaultConfig.likes);
    if (counted.length === 0 || event.count <= 0) return NOTHING$1;
    const changed = [];
    for (const o of counted) {
      const t = this.track(o.id);
      t.likes += event.count;
      const puffs = Math.min(BALLOON_PUFFS_PER_BATCH, Math.floor(t.likes / BALLOON_POP_LIMITS.likesPerRose));
      if (puffs === 0) continue;
      t.likes = Math.min(t.likes - puffs * BALLOON_POP_LIMITS.likesPerRose, BALLOON_POP_LIMITS.likesPerRose);
      for (let i = 0; i < puffs; i++) this.add(o, t, -1, 1);
      changed.push(o);
    }
    return changed.length > 0 ? this.reconcile(changed) : NOTHING$1;
  }
  sample() {
    return NOTHING$1;
  }
}
class KingOfTheHillEngine {
  type = "king_of_the_hill";
  stream = "";
  seq = 0;
  reign = 0;
  king = null;
  challengers = new Map();
  recent = [];
  startStream(ctx) {
    this.stream = ctx.streamId;
    this.seq = 0;
    this.reign = 0;
    this.king = null;
    this.challengers = new Map();
    this.recent = [];
  }
  state() {
    const entry = (r) => ({ viewer: r.viewer, score: r.score });
    return {
      stream: this.stream,
      seq: this.seq,
      reign: this.reign,
      king: this.king ? entry(this.king) : null,
      challengers: [...this.challengers.values()]
        .sort((a, b) => b.score - a.score)
        .slice(0, KING_OF_THE_HILL_LIMITS.challengers)
        .map(entry),
      recent: this.recent,
      visible: true,
    };
  }
  reconcile(overlays) {
    const state = this.state();
    return { updates: overlays.map((o) => update(o.id, state)), fires: [] };
  }
  onGift(event, overlays) {
    const coins = Math.round(coinsOf(event));
    if (coins <= 0) return NOTHING$1;
    const viewer = toOverlayViewer(event.viewer);
    const key = viewerKey(event.viewer) ?? `name:${viewer.name.toLowerCase()}`;
    const gift = { seq: ++this.seq, image: safeMediaUrl(event.giftImageUrl), amount: coins };
    this.recent = [...this.recent, gift].slice(-12);
    if (!this.king) {
      this.king = { key, viewer, score: coins };
      this.reign++;
    } else if (this.king.key === key) {
      this.king = { ...this.king, viewer, score: this.king.score + coins };
    } else {
      const score = (this.challengers.get(key)?.score ?? 0) + coins;
      if (score > this.king.score) {
        this.king = { key, viewer, score };
        this.challengers = new Map();
        this.reign++;
      } else {
        this.challengers.set(key, { key, viewer, score });
      }
    }
    return this.reconcile(overlays);
  }
  sample() {
    return NOTHING$1;
  }
}
const DAY_KEEP = 50;
function readLeaderDay(raw) {
  const out = new Map();
  if (!isRecord(raw) || raw.v !== 1 || !Array.isArray(raw.entries)) return out;
  for (const e of raw.entries.slice(0, DAY_KEEP)) {
    if (!isRecord(e) || typeof e.key !== "string" || typeof e.name !== "string") continue;
    const value = typeof e.value === "number" && Number.isFinite(e.value) ? Math.max(0, Math.floor(e.value)) : 0;
    out.set(e.key, { viewer: { name: capText(e.name, 40), avatar: safeMediaUrl(e.avatar) }, value });
  }
  return out;
}
class LeaderEngine {
  constructor(type, metric) {
    this.type = type;
    this.metric = metric;
  }
  stream = new Map();
  /** This stream since the local day began (equals `stream` unless the stream crossed midnight). */
  today = new Map();
  /** Per overlay: the day's earlier streams (loaded once per day). */
  carry = new Map();
  dirty = new Set();
  day = new DayTracker();
  startStream() {
    this.stream.clear();
    this.today.clear();
    this.carry.clear();
    this.dirty.clear();
    this.day = new DayTracker();
  }
  /** A stream that crossed midnight: the new day starts from nothing (yesterday never carries into it). */
  rollDay(ctx) {
    if (!this.day.rolled(ctx)) return false;
    this.carry.clear();
    this.today.clear();
    return true;
  }
  carryOf(overlayId, ctx) {
    let carried = this.carry.get(overlayId);
    if (!carried) {
      carried = readLeaderDay(ctx.dayStore?.get(overlayId) ?? null);
      this.carry.set(overlayId, carried);
    }
    return carried;
  }
  merged(overlay, ctx) {
    if (!overlay.defaultConfig.keepForDay) return [...this.stream.entries()];
    this.rollDay(ctx);
    const all = new Map();
    for (const [key, t] of this.carryOf(overlay.id, ctx)) all.set(key, { ...t });
    for (const [key, t] of this.today) {
      const prev = all.get(key);
      all.set(key, { viewer: t.viewer, value: (prev?.value ?? 0) + t.value });
    }
    return [...all.entries()];
  }
  stateOf(overlay, ctx) {
    const slots = Math.max(1, Math.min(10, overlay.defaultConfig.count));
    const entries = this.merged(overlay, ctx)
      .sort((a, b) => b[1].value - a[1].value)
      .slice(0, slots)
      .map(([, t]) => ({ viewer: t.viewer, value: t.value }));
    return { entries, slots, visible: true };
  }
  reconcile(overlays, ctx) {
    return { updates: overlays.map((o) => update(o.id, this.stateOf(o, ctx))), fires: [] };
  }
  add(viewer, amount, overlays, ctx) {
    const key = viewerKey(viewer);
    if (!key || !(amount > 0)) return NOTHING$1;
    const drawn = toOverlayViewer(viewer);
    this.rollDay(ctx);
    for (const tallies of [this.stream, this.today]) {
      const prev = tallies.get(key);
      tallies.set(key, {
        viewer: { name: drawn.name, avatar: drawn.avatar ?? prev?.viewer.avatar ?? null },
        value: (prev?.value ?? 0) + Math.floor(amount),
      });
    }
    const updates = [];
    for (const overlay of overlays) {
      if (overlay.defaultConfig.keepForDay) this.dirty.add(overlay.id);
      updates.push(update(overlay.id, this.stateOf(overlay, ctx)));
    }
    return { updates, fires: [] };
  }
  onGift(event, overlays, ctx) {
    if (this.metric !== "gifts") return NOTHING$1;
    return this.add(event.viewer, Math.max(0, event.units) * Math.max(0, event.value), overlays, ctx);
  }
  onLikeBatch(event, overlays, ctx) {
    if (this.metric !== "likes") return NOTHING$1;
    return this.add(event.viewer, event.count, overlays, ctx);
  }
  /**
   * Save the day's best for "Keep for the day" overlays that changed (at most once per sample). Past midnight, those
   * overlays redraw with the new day (nothing yet) at once.
   */
  sample(overlays, ctx) {
    if (this.rollDay(ctx)) {
      const kept = overlays.filter((o) => o.defaultConfig.keepForDay);
      return { updates: kept.map((o) => update(o.id, this.stateOf(o, ctx))), fires: [] };
    }
    if (!ctx.dayStore || this.dirty.size === 0) return NOTHING$1;
    for (const overlay of overlays) {
      if (!this.dirty.has(overlay.id) || !overlay.defaultConfig.keepForDay) continue;
      const value = {
        v: 1,
        entries: this.merged(overlay, ctx)
          .sort((a, b) => b[1].value - a[1].value)
          .slice(0, DAY_KEEP)
          .map(([key, t]) => ({ key, name: t.viewer.name, avatar: t.viewer.avatar, value: t.value })),
      };
      ctx.dayStore.set(overlay.id, value);
    }
    this.dirty.clear();
    return NOTHING$1;
  }
}
function readSpotDay(raw) {
  if (!isRecord(raw) || raw.v !== 1 || !isRecord(raw.gift) || !isRecord(raw.viewer)) return null;
  const g = raw.gift;
  const v = raw.viewer;
  if (typeof g.name !== "string" || typeof v.name !== "string") return null;
  const num = (x, min) => (typeof x === "number" && Number.isFinite(x) ? Math.max(min, Math.floor(x)) : min);
  return {
    gift: { name: capText(g.name, 60), image: safeMediaUrl(g.image), value: num(g.value, 0), count: num(g.count, 1) },
    viewer: { name: capText(v.name, 40), avatar: safeMediaUrl(v.avatar) },
  };
}
class GiftSpotEngine {
  constructor(type, mode) {
    this.type = type;
    this.mode = mode;
  }
  spot = null;
  /** `best`: this stream's top gift since the local day began (equals `spot` unless the stream crossed midnight). */
  todaySpot = null;
  carry = new Map();
  dirty = false;
  day = new DayTracker();
  startStream() {
    this.spot = null;
    this.todaySpot = null;
    this.carry.clear();
    this.dirty = false;
    this.day = new DayTracker();
  }
  /** A stream that crossed midnight: yesterday's top gift never carries into the new day. */
  rollDay(ctx) {
    if (!this.day.rolled(ctx)) return false;
    this.carry.clear();
    this.todaySpot = null;
    return true;
  }
  keeps(overlay) {
    const config = overlay.defaultConfig;
    return this.mode === "best" && config.keepForDay === true;
  }
  shown(overlay, ctx) {
    if (!this.keeps(overlay)) return this.spot;
    this.rollDay(ctx);
    if (!this.carry.has(overlay.id)) this.carry.set(overlay.id, readSpotDay(ctx.dayStore?.get(overlay.id) ?? null));
    const carried = this.carry.get(overlay.id) ?? null;
    const today = this.todaySpot;
    if (!carried) return today;
    if (!today) return carried;
    return today.gift.value > carried.gift.value ? today : carried;
  }
  stateOf(overlay, ctx) {
    const spot = this.shown(overlay, ctx);
    return { gift: spot?.gift ?? null, viewer: spot?.viewer ?? null, visible: true };
  }
  reconcile(overlays, ctx) {
    return { updates: overlays.map((o) => update(o.id, this.stateOf(o, ctx))), fires: [] };
  }
  onGift(event, overlays, ctx) {
    if (event.units <= 0) return NOTHING$1;
    const next = {
      gift: {
        name: capText(event.giftName, 60) || "Gift",
        image: safeMediaUrl(event.giftImageUrl),
        value: Math.max(0, Math.floor(event.value)),
        count: Math.max(1, Math.floor(event.repeatCount)),
      },
      viewer: toOverlayViewer(event.viewer),
    };
    if (this.mode === "best") {
      this.rollDay(ctx);
      const today = this.todaySpot;
      const topsToday = !today || next.gift.value > today.gift.value;
      const cur2 = this.spot;
      const topsStream = !cur2 || next.gift.value > cur2.gift.value;
      if (!topsToday && !topsStream) return NOTHING$1;
      if (topsToday) this.todaySpot = next;
      if (topsStream) this.spot = next;
      this.dirty = true;
      return this.reconcile(overlays, ctx);
    }
    const cur = this.spot;
    if (this.mode === "streak" && cur && next.gift.count <= cur.gift.count) return NOTHING$1;
    this.spot = next;
    return this.reconcile(overlays, ctx);
  }
  sample(overlays, ctx) {
    if (this.mode === "best" && this.rollDay(ctx)) {
      const kept = overlays.filter((o) => this.keeps(o));
      return { updates: kept.map((o) => update(o.id, this.stateOf(o, ctx))), fires: [] };
    }
    if (!this.dirty || !ctx.dayStore) return NOTHING$1;
    for (const overlay of overlays) {
      if (!this.keeps(overlay)) continue;
      const spot = this.shown(overlay, ctx);
      if (spot) ctx.dayStore.set(overlay.id, { v: 1, gift: spot.gift, viewer: spot.viewer });
    }
    this.dirty = false;
    return NOTHING$1;
  }
}
class LastViewerEngine {
  constructor(type, on) {
    this.type = type;
    this.on = on;
  }
  viewer = null;
  startStream() {
    this.viewer = null;
  }
  state() {
    return { viewer: this.viewer, visible: true };
  }
  reconcile(overlays) {
    return { updates: overlays.map((o) => update(o.id, this.state())), fires: [] };
  }
  set(viewer, overlays) {
    const next = toOverlayViewer(viewer);
    if (this.viewer && this.viewer.name === next.name && this.viewer.avatar === next.avatar) return NOTHING$1;
    this.viewer = next;
    return this.reconcile(overlays);
  }
  onFollow(event, overlays) {
    return this.on === "follow" ? this.set(event.viewer, overlays) : NOTHING$1;
  }
  onShare(event, overlays) {
    return this.on === "share" ? this.set(event.viewer, overlays) : NOTHING$1;
  }
  onLikeBatch(event, overlays) {
    if (this.on !== "like" || !(event.count > 0) || viewerKey(event.viewer) === null) return NOTHING$1;
    return this.set(event.viewer, overlays);
  }
  sample() {
    return NOTHING$1;
  }
}
export const NOTHING = { updates: [], fires: [] };
class LikeGoalEngine {
  type = "like_goal";
  entries = new Map();
  /** The room total the tracks were seeded to (false until the first positive total of this connection). */
  seeded = false;
  startStream() {
    this.entries.clear();
    this.seeded = false;
  }
  resync() {
    this.seeded = false;
  }
  stateOf(entry, ctx) {
    return likeGoalStateOf(entry.resolved.rule, entry.track, entry.resolved.label, ctx.countsLikes);
  }
  reconcile(overlays, ctx) {
    const seen = new Set();
    const updates = [];
    const total = this.seeded ? (ctx.roomTotal ?? 0) : 0;
    for (const overlay of overlays) {
      seen.add(overlay.id);
      const resolved = resolveLikeGoal(overlay, ctx.gameId);
      const key = resolvedLikeGoalKey(resolved);
      const existing = this.entries.get(overlay.id);
      const entry =
        existing && existing.key === key
          ? { ...existing, resolved }
          : { key, resolved, track: seedLikeGoalTrack(resolved.rule, total) };
      this.entries.set(overlay.id, entry);
      updates.push({
        overlayId: overlay.id,
        state: this.stateOf(entry, ctx),
        source: resolved.source,
        justCompleted: false,
      });
    }
    for (const id of [...this.entries.keys()]) if (!seen.has(id)) this.entries.delete(id);
    return { updates, fires: [] };
  }
  onRoomLikes(overlays, ctx) {
    if (this.seeded || !ctx.countsLikes || !ctx.roomTotal || ctx.roomTotal <= 0) return NOTHING;
    this.seeded = true;
    const updates = [];
    for (const overlay of overlays) {
      const resolved = resolveLikeGoal(overlay, ctx.gameId);
      const entry = {
        key: resolvedLikeGoalKey(resolved),
        resolved,
        track: seedLikeGoalTrack(resolved.rule, ctx.roomTotal),
      };
      this.entries.set(overlay.id, entry);
      updates.push({
        overlayId: overlay.id,
        state: this.stateOf(entry, ctx),
        source: resolved.source,
        justCompleted: false,
      });
    }
    return { updates, fires: [] };
  }
  sample(overlays, ctx) {
    if (!this.seeded || !ctx.countsLikes || ctx.roomTotal == null) return NOTHING;
    const updates = [];
    const fires = [];
    for (const overlay of overlays) {
      const entry = this.entries.get(overlay.id);
      if (!entry || ctx.roomTotal <= entry.track.total) continue;
      const { track, hits } = advanceLikeGoalTrack(
        entry.track,
        entry.resolved.rule,
        ctx.roomTotal,
        LIKE_GOAL_FIRES_PER_SAMPLE_CAP,
      );
      entry.track = track;
      const { resolved } = entry;
      if (
        hits > 0 &&
        resolved.source === "game" &&
        resolved.event &&
        resolved.gameId !== null &&
        resolved.gameId === ctx.gameId
      ) {
        fires.push({ overlayId: overlay.id, gameId: resolved.gameId, event: resolved.event, count: hits });
      }
      updates.push({
        overlayId: overlay.id,
        state: this.stateOf(entry, ctx),
        source: resolved.source,
        justCompleted: hits > 0,
      });
    }
    return { updates, fires };
  }
}

export function offlineProgress(config, opts) {
  const ctx = {
    gameId: opts.gameId,
    countsLikes: opts.countsLikes,
    roomTotal: null,
    dayStore: opts.dayStore ?? null,
    now: opts.now ?? Date.now,
    streamId: "",
  };
  const engines = createTypeEngines();
  const items = [];
  for (const type of Object.keys(engines)) {
    const engine = engines[type];
    const overlays = (config?.overlays ?? []).filter((o) => o.enabled && o.type === type);
    if (overlays.length === 0) continue;
    engine.startStream(ctx);
    for (const update2 of engine.reconcile(overlays, ctx).updates) {
      items.push({ overlayId: update2.overlayId, state: update2.state, justCompleted: false });
    }
  }
  return items;
}

export function createTypeEngines() {
  return {
    like_goal: new LikeGoalEngine(),
    share_goal: new CountedGoalEngine("share_goal", { share: () => 1 }),
    follower_goal: new CountedGoalEngine("follower_goal", { follow: () => 1 }),
    coin_goal: new CountedGoalEngine("coin_goal", { gift: coinsOf }),
    follower_alert: new FollowerAlertEngine(),
    top_gifter: new LeaderEngine("top_gifter", "gifts"),
    top_gifters: new LeaderEngine("top_gifters", "gifts"),
    top_liker: new LeaderEngine("top_liker", "likes"),
    top_likers: new LeaderEngine("top_likers", "likes"),
    top_gift: new GiftSpotEngine("top_gift", "best"),
    top_streak: new GiftSpotEngine("top_streak", "streak"),
    last_gifter: new GiftSpotEngine("last_gifter", "last"),
    last_follower: new LastViewerEngine("last_follower", "follow"),
    last_sharer: new LastViewerEngine("last_sharer", "share"),
    last_liker: new LastViewerEngine("last_liker", "like"),
    coin_jar: new CoinJarEngine(),
    gift_rain: new GiftRainEngine(),
    balloon_pop: new BalloonPopEngine(),
    king_of_the_hill: new KingOfTheHillEngine(),
  };
}
