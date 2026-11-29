export function matchesSection(game2, section) {
  const state2 = game2.state ?? "play";
  switch (section) {
    case "all":
      return true;
    case "available":
      return !state2.startsWith("locked:");
    case "new":
      return !state2.startsWith("locked:") && game2.releaseStatus === "new";
    case "soon":
      return state2 === "locked:coming_soon";
    case "early":
      return state2 === "alpha" || state2 === "beta";
  }
}

export function filterCatalog(games, options) {
  const query = options.search.trim().toLocaleLowerCase();
  const filtered = games.filter(
    (game2) =>
      matchesSection(game2, options.section) &&
      (!options.hideLibrary || !options.libraryIds.has(game2.id)) &&
      (!options.provider || game2.providers?.includes(options.provider)) &&
      (!options.collection || game2.collections?.some((c) => c.slug === options.collection)) &&
      (!query ||
        [game2.name, game2.description ?? "", ...(game2.collections?.map((c) => c.name) ?? [])].some((value) =>
          value.toLocaleLowerCase().includes(query),
        )),
  );
  return filtered.sort((a, b) =>
    options.sort === "az"
      ? a.name.localeCompare(b.name)
      : options.sort === "za"
        ? b.name.localeCompare(a.name)
        : Number(matchesSection(b, "new")) - Number(matchesSection(a, "new")) ||
          (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
  );
}
