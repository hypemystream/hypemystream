const PATTERNS = [
  { trigger: "gift", re: /^(.+?) sent (.+?)(?: x(\d+))?$/ },
  { trigger: "follower", re: /^(.+) followed$/ },
  { trigger: "subscribe", re: /^(.+) subscribed$/ },
  { trigger: "like", re: /^(.+) liked ×(\d+)$/ },
  { trigger: "share", re: /^(.+) shared the stream$/ },
];

export function parseActivity(entry) {
  const pattern = PATTERNS.find((p) => p.trigger === entry.trigger);
  const m2 = pattern?.re.exec(entry.label);
  if (!pattern || !m2) return null;
  const who = m2[1];
  switch (pattern.trigger) {
    case "gift": {
      const units = m2[3] ? Number(m2[3]) : 1;
      return {
        who,
        rest: entry.label.slice(who.length + 1).replace(/ x(\d+)$/, " ×$1"),
        gift: m2[2],
        units,
        likes: null,
      };
    }
    case "like":
      return { who, rest: entry.label.slice(who.length + 1), gift: null, units: 1, likes: Number(m2[2]) };
    default:
      return { who, rest: entry.label.slice(who.length + 1), gift: null, units: 1, likes: null };
  }
}

export function firedFor(entry, parsed, mappings) {
  if (!parsed) return null;
  let hits2;
  let units = 1;
  switch (entry.trigger) {
    case "gift": {
      const gift2 = parsed.gift?.toLowerCase() ?? "";
      hits2 = mappings.filter(
        (m2) => m2.trigger === "gift" && (m2.giftName === null || m2.giftName.toLowerCase() === gift2),
      );
      units = parsed.units;
      break;
    }
    case "like":
      hits2 = mappings.filter(
        (m2) => m2.trigger === "like" && (parsed.likes === null || m2.likesRequired === parsed.likes),
      );
      break;
    case "follower":
    case "subscribe":
    case "share":
      hits2 = mappings.filter((m2) => m2.trigger === entry.trigger);
      break;
    default:
      return null;
  }
  if (hits2.length === 0) return { kind: "none" };
  const first = hits2[0];
  const perEntry = entry.trigger === "like" || entry.trigger === "share" ? 1 : Math.max(1, first.recurrence);
  return { kind: "fired", name: first.name, more: hits2.length - 1, count: units * perEntry };
}
