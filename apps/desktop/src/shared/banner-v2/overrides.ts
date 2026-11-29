export const BANNER_TEXT_OVERRIDE_MAX_LENGTH = 80;
function compact(override) {
  const out = {};
  for (const [key, value] of Object.entries(override ?? {})) {
    if (value !== null && value !== undefined) out[key] = value;
  }
  return out;
}
function mergeBannerMappingOverride(existing, patch) {
  const next = { ...existing };
  if (Object.hasOwn(patch, "textOverride")) {
    const text = typeof patch.textOverride === "string" ? patch.textOverride.trim() : "";
    next.textOverride = text ? text.slice(0, BANNER_TEXT_OVERRIDE_MAX_LENGTH) : undefined;
  }
  if (typeof patch.showOnBanner === "boolean") next.showOnBanner = patch.showOnBanner ? undefined : false;
  if (typeof patch.showText === "boolean") next.showText = patch.showText ? undefined : false;
  const merged = compact(next);
  return Object.keys(merged).length > 0 ? merged : null;
}

export function applyBannerMappingOverridePatch(overrides, mappingId, patch) {
  const next = { ...(overrides ?? {}) };
  const merged = mergeBannerMappingOverride(next[mappingId], patch);
  if (merged) next[mappingId] = merged;
  else delete next[mappingId];
  return next;
}

export function buildBannerGameSettingsPayload(input) {
  const { settings } = input;
  return {
    enabled: input.enabled ?? settings?.enabled ?? true,
    mappingOrder: [...(settings?.mappingOrder ?? [])],
    mappingOverrides: { ...(input.mappingOverrides ?? settings?.mappingOverrides ?? {}) },
  };
}
