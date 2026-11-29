export function isUsableRegionalCatalog(catalog) {
  return catalog.mode === "regional" && catalog.gifts.length > 0;
}
