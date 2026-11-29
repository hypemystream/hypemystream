const COIN_UNITS = new Set(["diamonds", "jewels"]);

export function coinTierKeys(mappings) {
  return mappings.filter(
    (m) => m.trigger === "gift_value" && m.enabled && !m.locked && Boolean(m.audioUploadId) && m.minCoins != null,
  );
}

export function pickCoinTier(tiers, amount, unit, hasOwnSound) {
  if (hasOwnSound || tiers.length === 0 || !COIN_UNITS.has(unit) || !(amount > 0)) return [];
  const matches = tiers.filter(
    (m) => amount >= (m.minCoins ?? Number.POSITIVE_INFINITY) && (m.maxCoins == null || amount <= m.maxCoins),
  );
  if (matches.length === 0) return [];
  const top = Math.max(...matches.map((m) => m.minCoins ?? 0));
  return matches.filter((m) => m.minCoins === top);
}
