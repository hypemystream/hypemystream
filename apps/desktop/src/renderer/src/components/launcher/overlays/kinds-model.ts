import {
  FOLLOWER_ALERT_DESIGNS,
  LEADER_DESIGNS,
  LEADER_LIST_DESIGNS,
  GIFT_SPOT_DESIGNS,
  LAST_VIEWER_DESIGNS,
  COIN_JAR_DESIGNS,
  GIFT_RAIN_DESIGNS,
  BALLOON_POP_DESIGNS,
  KING_OF_THE_HILL_DESIGNS,
  balloonAirOf,
} from "@hms/stream-overlays";

export function kindFamily(type) {
  switch (type) {
    case "follower_alert":
      return "alert";
    case "coin_jar":
      return "coinJar";
    case "gift_rain":
      return "giftRain";
    case "balloon_pop":
      return "balloon";
    case "king_of_the_hill":
      return "king";
    case "top_gifter":
    case "top_liker":
      return "leader";
    case "top_gifters":
    case "top_likers":
      return "leaderList";
    case "top_gift":
    case "top_streak":
    case "last_gifter":
      return "giftSpot";
    default:
      return "lastViewer";
  }
}

const LEVEL = { 0: "Basic", 1: "Simple", 2: "Styled", 3: "Beautiful" };
const DESIGN_NAME = {
  text: "Just text",
  pop: "Pop",
  banner: "Banner",
  card: "Card",
  glow: "Glow",
  badge: "Badge",
  spotlight: "Spotlight",
  row: "Row",
  list: "List",
  podium: "Podium",
  float: "Float",
  halo: "Halo",
  pill: "Pill",
  classic: "Glass jar",
  drift: "Drift",
  party: "Party balloon",
  royal: "Royal card",
  ribbon: "Ribbon",
};
function copies(ids) {
  return ids.map((id, i) => ({
    id,
    name: DESIGN_NAME[id] ?? "Card",
    // Basic → Beautiful along the list (five designs: the last two are both Beautiful).
    level: LEVEL[Math.min(3, Math.round((i * 3) / Math.max(1, Math.min(ids.length - 1, 3))))] ?? "Styled",
  }));
}

export const KIND_DESIGNS = {
  alert: copies(FOLLOWER_ALERT_DESIGNS),
  leader: copies(LEADER_DESIGNS),
  leaderList: copies(LEADER_LIST_DESIGNS),
  giftSpot: copies(GIFT_SPOT_DESIGNS),
  lastViewer: copies(LAST_VIEWER_DESIGNS),
  coinJar: copies(COIN_JAR_DESIGNS),
  giftRain: copies(GIFT_RAIN_DESIGNS),
  balloon: copies(BALLOON_POP_DESIGNS),
  king: copies(KING_OF_THE_HILL_DESIGNS),
};

export const SAMPLE_VIEWERS = ["Mia", "Leo", "Ava", "Kai", "Zoe", "Sam", "Noah", "Ivy", "Max", "Ruby"].map((name) => ({
  name,
  avatar: null,
}));

const FALLBACK_GIFTS = [
  { name: "Rose", image: null, value: 1 },
  { name: "Galaxy", image: null, value: 1000 },
];

export function pickSampleGifts(gifts) {
  const usable = gifts
    .filter((g) => g.isActive && g.iconUrl && g.coinValue > 0)
    .sort((a, b) => a.coinValue - b.coinValue)
    .map((g) => ({ name: g.name, image: g.iconUrl, value: g.coinValue }));
  const small = usable[0] ?? FALLBACK_GIFTS[0];
  const big = usable.filter((g) => g.value >= 500 && g.value <= 5000).at(-1) ?? usable.at(-1) ?? FALLBACK_GIFTS[1];
  return { small, big };
}

const SAMPLE_JAR_DROPS = 34;

export function sampleKindState(type, opts) {
  const viewers = SAMPLE_VIEWERS;
  const gift = (g, count) => ({ name: g.name, image: g.image, value: g.value, count });
  let state;
  switch (kindFamily(type)) {
    case "alert":
      state = { stream: "", seq: 1, recent: [{ seq: 1, viewer: viewers[0] }], visible: true };
      break;
    case "leader":
    case "leaderList": {
      const slots = kindFamily(type) === "leader" ? 1 : Math.max(1, Math.min(10, opts.count));
      const likes = type === "top_liker" || type === "top_likers";
      const values = likes
        ? [2480, 1720, 960, 610, 420, 300, 210, 150, 90, 40]
        : [4999, 1500, 700, 299, 150, 99, 30, 10, 5, 1];
      state = {
        entries: viewers.slice(0, slots).map((viewer, i) => ({ viewer, value: values[i] ?? 1 })),
        slots,
        visible: true,
      };
      break;
    }
    case "coinJar": {
      const drops = Array.from({ length: SAMPLE_JAR_DROPS }, (_, i) => [i + 1, i % 9 === 4 ? 1 : 0]);
      const jarGift = (g) => ({ image: g.image, value: g.value });
      state = {
        stream: "sample",
        seq: drops.length,
        gifts: [jarGift(opts.gifts.small), jarGift(opts.gifts.big)],
        drops,
        visible: true,
      };
      break;
    }
    case "giftRain": {
      const drops = Array.from({ length: 12 }, (_, i) => [i + 1, i % 5 === 2 ? 1 : 0]);
      state = {
        stream: "sample",
        seq: drops.length,
        gifts: [opts.gifts.small, opts.gifts.big].map((g) => ({ image: g.image, value: g.value })),
        drops,
        visible: true,
      };
      break;
    }
    case "balloon": {
      const drops = Array.from({ length: 8 }, (_, i) => [i + 1, i % 4 === 3 ? 1 : 0, 70 * (i + 1), 0]);
      state = {
        stream: "sample",
        seq: drops.length,
        pops: 0,
        level: 560,
        gifts: [opts.gifts.small, opts.gifts.big].map((g) => ({ image: g.image, value: g.value })),
        drops,
        visible: true,
      };
      break;
    }
    case "king":
      state = {
        stream: "sample",
        seq: 3,
        reign: 1,
        king: { viewer: viewers[2], score: 1250 },
        challengers: [
          { viewer: viewers[0], score: 820 },
          { viewer: viewers[1], score: 300 },
        ],
        recent: [],
        visible: true,
      };
      break;
    case "giftSpot":
      state =
        type === "top_streak"
          ? { gift: gift(opts.gifts.small, 40), viewer: viewers[1], visible: true }
          : type === "top_gift"
            ? { gift: gift(opts.gifts.big, 1), viewer: viewers[2], visible: true }
            : { gift: gift(opts.gifts.small, 5), viewer: viewers[3], visible: true };
      break;
    default:
      state = { viewer: viewers[type === "last_sharer" ? 4 : type === "last_liker" ? 5 : 0], visible: true };
  }
  return state;
}

function hasKeepForDay(type) {
  return (
    type === "top_gift" ||
    type === "top_gifter" ||
    type === "top_gifters" ||
    type === "top_liker" ||
    type === "top_likers"
  );
}

export function hasSettingsTab(type) {
  return (
    type === "follower_alert" ||
    type === "coin_jar" ||
    type === "gift_rain" ||
    type === "balloon_pop" ||
    hasKeepForDay(type)
  );
}

export function hasLookFields(family) {
  return family !== "coinJar" && family !== "giftRain" && family !== "balloon" && family !== "king";
}

export function hasTitleField(family) {
  return family !== "coinJar" && family !== "giftRain" && family !== "balloon";
}

const TEST_VIEWERS = SAMPLE_VIEWERS.slice(0, 5);

export function withTestGifts(type, state, n, opts) {
  if (n <= 0) return state;
  switch (kindFamily(type)) {
    case "coinJar":
    case "giftRain": {
      const log = state;
      const extra = Array.from({ length: n }, (_, i) => [log.seq + i + 1, i % 4 === 3 ? 1 : 0]);
      return { ...log, seq: log.seq + n, drops: [...log.drops, ...extra] };
    }
    case "balloon": {
      const b = state;
      const size = Math.max(1, opts.popRoses);
      let air = (b.level / 1000) * size;
      let pops = b.pops;
      const drops = [...b.drops];
      for (let i = 0; i < n; i++) {
        const index = i % 4 === 3 ? 1 : 0;
        air += balloonAirOf(b.gifts[index]?.value ?? 1);
        let popped = 0;
        if (air >= size) {
          popped = 1;
          pops++;
          air = Math.min(size / 2, air - size);
        }
        drops.push([b.seq + i + 1, index, Math.round((1000 * air) / size), popped]);
      }
      return { ...b, seq: b.seq + n, pops, level: Math.round((1000 * air) / size), drops: drops.slice(-40) };
    }
    case "king": {
      const k = state;
      let { king, reign, seq } = k;
      let challengers = [...k.challengers];
      const recent = [...k.recent];
      for (let i = 0; i < n; i++) {
        const viewer = TEST_VIEWERS[(seq + i) % TEST_VIEWERS.length];
        const amount = [99, 299, 30, 500, 1][(seq + i) % 5];
        recent.push({ seq: seq + i + 1, image: null, amount });
        if (!king) {
          king = { viewer, score: amount };
          reign++;
          continue;
        }
        if (king.viewer.name === viewer.name) {
          king = { ...king, score: king.score + amount };
          continue;
        }
        const score = (challengers.find((c) => c.viewer.name === viewer.name)?.score ?? 0) + amount;
        if (score > king.score) {
          king = { viewer, score };
          challengers = [];
          reign++;
        } else {
          challengers = [...challengers.filter((c) => c.viewer.name !== viewer.name), { viewer, score }]
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);
        }
      }
      seq += n;
      return { ...k, seq, reign, king, challengers, recent: recent.slice(-12) };
    }
    default:
      return state;
  }
}
