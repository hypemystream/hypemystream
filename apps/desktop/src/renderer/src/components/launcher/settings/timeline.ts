export const TIMELINE_SECONDS = 10;
export const BIG_SLOT = 4;
const BURST = [
  { slot: 0, at: 0.1, dur: 4.4, priority: 50 },
  { slot: 1, at: 0.9, dur: 3.2, priority: 50 },
  { slot: 2, at: 1.7, dur: 4.2, priority: 50 },
  { slot: 3, at: 2.5, dur: 2.6, priority: 50 },
  { slot: BIG_SLOT, at: 2.9, dur: 3.8, priority: 90 },
  { slot: 5, at: 6, dur: 2.2, priority: 50 },
  { slot: 6, at: 7.2, dur: 2.6, priority: 50 },
];
const GHOST_SECONDS = 1.2;
const EPS = 1e-9;

export function simulateOverlap(settings, events = BURST) {
  const bars = [];
  let live = [];
  const lastStart = new Map();
  const add = (e, kind) => {
    const end = kind === "skip" ? e.at + GHOST_SECONDS : e.at + e.dur;
    const bar = {
      slot: e.slot,
      start: e.at,
      end: Math.min(end, TIMELINE_SECONDS),
      kind,
      duckFrom: null,
      duckTo: null,
      big: settings.mode === "priority" && e.priority > 50,
      lane: 0,
    };
    bars.push(bar);
    return bar;
  };
  for (const e of events) {
    live = live.filter((l) => l.bar.end > e.at + EPS);
    switch (settings.mode) {
      case "cooldown": {
        const key = settings.cooldown_scope === "same-sound" ? `slot:${e.slot}` : "category";
        const last = lastStart.get(key);
        if (last !== undefined && (e.at - last) * 1000 < settings.cooldown_ms - EPS) {
          add(e, "skip");
          break;
        }
        lastStart.set(key, e.at);
        add(e, "play");
        break;
      }
      case "bouncer": {
        if (live.length >= settings.bouncer_max) {
          if (settings.bouncer_overflow === "drop-new") {
            add(e, "skip");
            break;
          }
          const oldest = live.shift();
          if (oldest) {
            oldest.bar.end = e.at;
            oldest.bar.kind = "cut";
          }
        }
        live.push({ bar: add(e, "play"), priority: e.priority });
        break;
      }
      case "priority": {
        const lower = live.filter((l) => e.priority > l.priority);
        const lessThanAll = live.length > 0 && live.every((l) => l.priority > e.priority);
        if (lower.length === 0 && lessThanAll) {
          if (settings.priority_overlap === "skip") {
            add(e, "skip");
            break;
          }
          live.push({ bar: add(e, "quiet"), priority: e.priority });
          break;
        }
        const bar = add(e, "play");
        for (const l of lower) {
          if (l.bar.duckFrom !== null || l.bar.kind !== "play") continue;
          l.bar.duckFrom = e.at;
          l.bar.duckTo = Math.min(l.bar.end, bar.end);
        }
        live.push({ bar, priority: e.priority });
        break;
      }
      default:
        add(e, "play");
    }
  }
  const rank = (b) => (b.big ? 0 : b.kind !== "play" || b.duckFrom !== null ? 1 : 2);
  const laneBars = [];
  for (const bar of [...bars].sort((a, b) => rank(a) - rank(b) || a.start - b.start)) {
    let lane = laneBars.findIndex((list) => list.every((o) => o.end <= bar.start + EPS || bar.end <= o.start + EPS));
    if (lane < 0) {
      lane = laneBars.length;
      laneBars.push([]);
    }
    laneBars[lane].push(bar);
    bar.lane = lane;
  }
  const kinds = new Set(bars.map((b) => b.kind));
  if (bars.some((b) => b.duckFrom !== null)) kinds.add("duck");
  return { bars, lanes: Math.max(1, laneBars.length), kinds };
}
