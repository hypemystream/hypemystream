// Import attributes are required: this module is loaded by the Electron main
// process via Node's native ESM loader (externalized workspace dep), which
// rejects a bare JSON import with ERR_IMPORT_ATTRIBUTE_MISSING. Vite/bun/tsc
// all accept the attribute too.
import catalogDe from "../locales/catalog/de.json" with { type: "json" };
import catalogEs from "../locales/catalog/es.json" with { type: "json" };
import catalogFr from "../locales/catalog/fr.json" with { type: "json" };
import catalogIt from "../locales/catalog/it.json" with { type: "json" };
import catalogJa from "../locales/catalog/ja.json" with { type: "json" };
import catalogKo from "../locales/catalog/ko.json" with { type: "json" };
import catalogPt from "../locales/catalog/pt.json" with { type: "json" };
import catalogRo from "../locales/catalog/ro.json" with { type: "json" };
import de from "../locales/de.json" with { type: "json" };
import es from "../locales/es.json" with { type: "json" };
import fr from "../locales/fr.json" with { type: "json" };
import giftsJa from "../locales/gifts/ja.json" with { type: "json" };
import it from "../locales/it.json" with { type: "json" };
import ja from "../locales/ja.json" with { type: "json" };
import ko from "../locales/ko.json" with { type: "json" };
import pt from "../locales/pt.json" with { type: "json" };
import ro from "../locales/ro.json" with { type: "json" };

/**
 * Raw locale dictionaries (English source → translation), keyed by locale code.
 * Adding a language is two lines: `import xx from "../locales/xx.json"` above,
 * then an `xx` entry here. The `Locale` union and the DB reflector both derive
 * from this object, so nothing else needs a per-language edit.
 *
 * Consumed by the app at runtime (via `t`) and by the admin translations route.
 */
export const locales = { fr, es, de, pt, it, ro, ja, ko } as const;

/**
 * Catalog dictionaries (game/command content), one file per locale under locales/catalog/. Keys are
 * the English strings authored in `@hms/game-manifest` manifests (command names, descriptions,
 * categories, field labels) — extracted and completeness-gated by scripts/check-i18n.ts. Kept apart
 * from the chrome dictionaries above because their keys are dynamic manifest strings, not `TKey`s.
 */
export const catalogLocales = {
  fr: catalogFr,
  es: catalogEs,
  de: catalogDe,
  pt: catalogPt,
  it: catalogIt,
  ro: catalogRo,
  ja: catalogJa,
  ko: catalogKo,
} as const;

/**
 * Gift-name dictionaries (platform gift catalogs), one file per locale under locales/gifts/.
 * Keys are canonical English gift names as stored in the `gifts` table. Unlike catalog
 * dictionaries these are OPTIONAL per locale — gift names are dynamic platform data, so a
 * locale without a file (or a gift not in the file) falls back to the English name. Purely
 * presentational: mappings, webhooks, and the DB always identify gifts by id/English name.
 */
export const giftLocales: Partial<Record<string, Record<string, string>>> = {
  ja: giftsJa,
};

/** Every supported locale: English (the source) plus each registered translation file. */
export type Locale = "en" | keyof typeof locales;

/**
 * Keys ARE the English source strings (gettext style) — what you read in the
 * code is what English users see. fr.json maps English → French, and TKey is
 * derived from it, so a new English string fails typecheck at the call site
 * until its French entry exists. French stays the canonical, required-complete
 * reference; other locales may be partial (untranslated keys fall back to English).
 */
export type TKey = keyof typeof fr;

/** Display metadata for the language pickers — `label` is each language's endonym (native name). */
export interface LocaleMeta {
  code: Locale;
  label: string;
}

/**
 * The selectable languages, in display order. Single source of truth for the UI
 * pickers and for runtime locale validation (see `isLocale`). Keep one entry per
 * `Locale`; "en" has no file (it's the key itself), every other entry needs a
 * matching `locales` dictionary above.
 */
export const LOCALES: LocaleMeta[] = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "de", label: "Deutsch" },
  { code: "pt", label: "Português" },
  { code: "it", label: "Italiano" },
  { code: "ro", label: "Română" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
];

/** All locale codes, derived from {@link LOCALES}. */
export const LOCALE_CODES: readonly Locale[] = LOCALES.map((l) => l.code);

/** Runtime guard for untrusted input (IPC payloads, persisted settings, OS locale). */
export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALE_CODES as readonly string[]).includes(value);
}

/** Signature of t(), for helpers that take the translate function as a parameter. */
export type TranslateFn = typeof t;

let currentLocale: Locale = "en";
let devMode = false;
const listeners = new Set<() => void>();

/** Set the starting locale before first render. Does not notify subscribers. */
export function initI18n(locale: Locale, dev = false): void {
  currentLocale = locale;
  devMode = dev;
}

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale): void {
  if (locale === currentLocale) return;
  currentLocale = locale;
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function resolveTemplate(
  dicts: Record<string, Record<string, string> | undefined>,
  locale: Locale,
  key: string,
  scope: "" | "catalog ",
): string {
  if (locale === "en") return key;
  const translated = dicts[locale]?.[key];
  if (translated !== undefined) return translated;
  if (devMode) console.warn(`[i18n] Missing ${locale} ${scope}translation for "${key}"`);
  return key;
}

function applyParams(template: string, key: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  const result = template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
  // Only warn when params were passed — some strings (template-token hints)
  // intentionally display literal {tokens} and are called without params.
  if (devMode && /\{\w+\}/.test(result)) {
    console.warn(`[i18n] Unreplaced placeholder in "${key}": ${result}`);
  }
  return result;
}

/**
 * Pure chrome translation for an explicit locale — the server-side entry (the API resolves each
 * request against that user's stored language, so it must never touch the module-global locale).
 */
export function translate(locale: Locale, key: TKey, params?: Record<string, string | number>): string {
  return applyParams(resolveTemplate(locales, locale, key, ""), key, params);
}

/**
 * Pure catalog translation (game/command content) for an explicit locale. Keys are the English
 * strings from the game manifests, so they're untyped; a missing entry falls back to English.
 */
export function translateCatalog(locale: Locale, key: string, params?: Record<string, string | number>): string {
  return applyParams(resolveTemplate(catalogLocales, locale, key, "catalog "), key, params);
}

/**
 * Translate an English source string into the current locale. English is the
 * key itself, so a missing translation gracefully shows English (with a
 * console warning in dev); never throws.
 */
export function t(key: TKey, params?: Record<string, string | number>): string {
  return translate(currentLocale, key, params);
}

/** `t()` for catalog content (game/command strings from the manifests) in the current locale. */
export function tCatalog(key: string, params?: Record<string, string | number>): string {
  return translateCatalog(currentLocale, key, params);
}

/**
 * Gift names arrive from the platform with region/version variations in case, spacing, and
 * apostrophe style ("It’s corn" vs "It's corn"), so dictionary lookup goes through the same
 * normalization the API's gift clustering uses (apps/api/lib/gifts/normalize-name.ts).
 */
function normalizeGiftKey(name: string): string {
  return name.normalize("NFKC").replace(/’/g, "'").trim().replace(/\s+/g, " ").toLowerCase();
}

const giftIndexCache: Partial<Record<string, Map<string, string>>> = {};

/**
 * Pure gift-name translation for an explicit locale. Presentation-only: gifts are identified
 * everywhere (mappings, DB, exports) by id/canonical English name — this only changes what the
 * user sees. Unknown gifts and locales without a gifts dictionary fall back to the English name.
 */
export function translateGift(locale: Locale, name: string): string {
  if (locale === "en") return name;
  const dict = giftLocales[locale];
  if (!dict) return name;
  let index = giftIndexCache[locale];
  if (!index) {
    index = new Map();
    for (const [key, value] of Object.entries(dict)) index.set(normalizeGiftKey(key), value);
    giftIndexCache[locale] = index;
  }
  return index.get(normalizeGiftKey(name)) ?? name;
}

/** `translateGift` in the current locale — the desktop renderer's entry point. */
export function tGift(name: string): string {
  return translateGift(currentLocale, name);
}

const pluralRules: Partial<Record<Locale, Intl.PluralRules>> = {};

/**
 * Count-aware translation using each locale's CLDR plural rules (in French,
 * 0 is singular: « 0 commande »). `count` is provided as a {count} param
 * automatically; pass extra params if the strings need them.
 *
 * NOTE: this is binary (`one` / `other`) — any CLDR category other than "one"
 * (e.g. Romanian's "few" for 2–19) falls through to `other`. That's incomplete
 * for languages with richer plural rules; see README.md § "Limitations".
 */
export function tCount(count: number, one: TKey, other: TKey, params?: Record<string, string | number>): string {
  let rules = pluralRules[currentLocale];
  if (!rules) {
    rules = new Intl.PluralRules(currentLocale);
    pluralRules[currentLocale] = rules;
  }
  return t(rules.select(count) === "one" ? one : other, { count, ...params });
}
