const BANNER_PLATFORM_ORDER = ["tiktok", "youtube", "twitch", "kick"];
function platformRank(platform) {
  const index = BANNER_PLATFORM_ORDER.indexOf(platform ?? "tiktok");
  return index === -1 ? BANNER_PLATFORM_ORDER.length : index;
}

export function sortPlatformMajor(items2, platformOf) {
  return items2
    .map((item, index) => ({ item, index, rank: platformRank(platformOf(item)) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ item }) => item);
}

function projectBannerOrderOntoGiftEvents(giftEventIds, bannerCardOrder) {
  const inList = new Set(giftEventIds);
  const seen2 = new Set();
  const cardsInNewOrder = [];
  for (const id of bannerCardOrder) {
    if (!inList.has(id) || seen2.has(id)) continue;
    seen2.add(id);
    cardsInNewOrder.push(id);
  }
  let next = 0;
  return giftEventIds.map((id) => (seen2.has(id) ? cardsInNewOrder[next++] : id));
}

export function projectBannerOrderOntoPlatforms(mappings, bannerCardOrder) {
  const partitions = new Map();
  for (const mapping of mappings) {
    const platform = mapping.platform ?? "tiktok";
    const ids = partitions.get(platform) ?? [];
    ids.push(mapping.id);
    partitions.set(platform, ids);
  }
  return sortPlatformMajor([...partitions.entries()], ([platform]) => platform).map(([platform, ids]) => {
    const orderedIds = projectBannerOrderOntoGiftEvents(ids, bannerCardOrder);
    return { platform, orderedIds, changed: orderedIds.some((id, index) => id !== ids[index]) };
  });
}
