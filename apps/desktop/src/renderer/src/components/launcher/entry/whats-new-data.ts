function firstLine(text2) {
  return (
    (text2 ?? "")
      .split(/\n/)
      .map((l) => l.trim())
      .find(Boolean) ?? ""
  );
}
function parseDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function buildWhatsNew(news, changelogs, games) {
  const byId = new Map(games.map((g) => [g.id, g]));
  const out = [];
  for (const release of changelogs ?? []) {
    const date = parseDate(release.date);
    if (!date) continue;
    const isApp = !release.target || release.target === "desktop";
    const game2 = isApp ? null : byId.get(release.target);
    if (!isApp && !game2) continue;
    const line = firstLine(release.entries[0]?.text) || firstLine(release.body);
    if (!line) continue;
    out.push({
      id: `cl:${release.id ?? `${release.target ?? "desktop"}:${release.version}`}`,
      kind: isApp ? "app" : "game",
      title: game2 ? game2.name : "HypeMyStream",
      version: release.version || null,
      line,
      thumb: game2 ? (game2.poster ?? game2.icon ?? game2.banner) : null,
      hero: game2 ? (game2.banner ?? game2.poster) : null,
      date,
      body: release.body ?? null,
      entries: release.entries,
    });
  }
  for (const item of news ?? []) {
    const date = parseDate(item.publishedAt);
    if (!date) continue;
    const image = item.imageUrl?.startsWith("https://") ? item.imageUrl : null;
    out.push({
      id: `news:${item.id}`,
      kind: "news",
      title: item.title,
      version: null,
      line: firstLine(item.body),
      thumb: image,
      hero: image,
      date,
      body: item.body,
      entries: [],
    });
  }
  out.sort((a, b) => b.date.getTime() - a.date.getTime());
  return out.slice(0, 4);
}
