export const TIKTOK_REGIONS = [
  { code: "us", label: "United States" },
  { code: "uk", label: "United Kingdom" },
  { code: "de", label: "Germany" },
  { code: "ro", label: "Romania" },
  { code: "es", label: "Spain" },
  { code: "be", label: "Belgium" },
  { code: "fr", label: "France" },
  { code: "ca", label: "Canada" },
  { code: "jp", label: "Japan" },
  { code: "br", label: "Brazil" },
  { code: "mx", label: "Mexico" },
  { code: "co", label: "Colombia" },
  { code: "ar", label: "Argentina" },
  { code: "cl", label: "Chile" },
  { code: "au", label: "Australia" },
  { code: "kr", label: "South Korea" },
  { code: "pe", label: "Peru" },
  { code: "pl", label: "Poland" },
  { code: "sg", label: "Singapore" },
  { code: "it", label: "Italy" },
  { code: "id", label: "Indonesia" },
  { code: "th", label: "Thailand" },
  { code: "sa", label: "Saudi Arabia" },
  { code: "il", label: "Israel" },
  { code: "nl", label: "Netherlands" },
  { code: "ie", label: "Ireland" },
  { code: "pt", label: "Portugal" },
  { code: "gr", label: "Greece" },
  { code: "at", label: "Austria" },
  { code: "ch", label: "Switzerland" },
  { code: "hu", label: "Hungary" },
  { code: "sk", label: "Slovakia" },
  { code: "dk", label: "Denmark" },
  { code: "no", label: "Norway" },
  { code: "se", label: "Sweden" },
  { code: "nz", label: "New Zealand" },
  { code: "jm", label: "Jamaica" },
  { code: "tr", label: "Turkey" },
  { code: "ua", label: "Ukraine" },
  { code: "by", label: "Belarus" },
  { code: "ng", label: "Africa" },
  { code: "cd", label: "DR Congo" },
  { code: "ge", label: "Central Asia & Caucasus" },
  { code: "kz", label: "Kazakhstan" },
  { code: "az", label: "Azerbaijan" },
  { code: "kg", label: "Kyrgyzstan" },
  { code: "my", label: "Malaysia" },
  { code: "ph", label: "Philippines" },
  { code: "vn", label: "Vietnam" },
  { code: "np", label: "Nepal" },
];

TIKTOK_REGIONS.map((region) => region.code);

export function isTikTokRegion(value) {
  return typeof value === "string" && /^[a-z]{2}$/.test(value);
}

export function publishedMarketsToTikTokRegions(markets) {
  const seen2 = new Set();
  const regions = [];
  for (const market of markets) {
    const normalized = market.code.trim().toLowerCase() === "gb" ? "uk" : market.code.trim().toLowerCase();
    if (!isTikTokRegion(normalized) || seen2.has(normalized)) continue;
    seen2.add(normalized);
    const searchTerms = Array.isArray(market.searchTerms)
      ? market.searchTerms.filter((term) => typeof term === "string")
      : [];
    regions.push(
      searchTerms.length > 0
        ? { code: normalized, label: market.name, searchTerms }
        : { code: normalized, label: market.name },
    );
  }
  return regions;
}

export function tikTokRegionSearchText(region) {
  const code = region.code === "uk" ? "gb uk" : region.code;
  return [region.label, code, ...(region.searchTerms ?? [])].join(" ").toLowerCase();
}
