const DEFAULT_MEDIA_FILES = 20;

export function mediaFilesCap(me) {
  const honest = me?.activeLimits?.mediaFiles;
  if (honest !== undefined) return honest;
  const legacy = me?.planDetails?.mediaFilesAllowed ?? DEFAULT_MEDIA_FILES;
  return legacy >= Number.MAX_SAFE_INTEGER ? null : legacy;
}

export function heldTierLabel(tiers, roles) {
  if (!roles?.length) return null;
  const held = tiers.filter((tier) => (tier.price?.amount ?? 0) > 0 && roles.includes(tier.roleKey));
  return held.at(-1)?.label ?? null;
}
