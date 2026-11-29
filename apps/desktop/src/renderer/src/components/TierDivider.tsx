const FREE_ROLE_KEY = "everyone";

export function tierDividers(tiers, feature2, rowCount, userCap) {
  if (userCap === null || userCap >= rowCount) return [];
  const cheapestUnlock = (index) => {
    for (const tier of tiers) {
      if (tier.roleKey === FREE_ROLE_KEY) continue;
      const ceiling = tier.limits[feature2];
      if (ceiling === null || (ceiling !== undefined && ceiling > index)) return tier.label;
    }
    return null;
  };
  const markers = [];
  let prevLabel = null;
  for (let index = userCap; index < rowCount; index++) {
    const label2 = cheapestUnlock(index);
    if (label2 && label2 !== prevLabel) markers.push({ index, label: label2 });
    prevLabel = label2;
  }
  return markers;
}

export function tierDividerMap(tiers, feature2, rowCount, userCap) {
  const map = new Map();
  if (!tiers) return map;
  for (const marker of tierDividers(tiers, feature2, rowCount, userCap)) map.set(marker.index, marker.label);
  return map;
}
