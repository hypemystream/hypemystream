export const CATEGORY_COLLAPSE_THRESHOLD = 20;
const NEVER_DEFAULT_COLLAPSE = new Set(["Chaos Catalog"]);

export function isCategoryCollapsed(commandCount, toggled, category = "") {
  if (NEVER_DEFAULT_COLLAPSE.has(category)) return toggled;
  return commandCount > CATEGORY_COLLAPSE_THRESHOLD !== toggled;
}
