import { useSyncExternalStore } from "react";
import { type Locale, getLocale, subscribe, t, tCatalog, tGift } from "./index";

/** Current locale, reactive — re-renders the component when the language changes. */
export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, getLocale);
}

/**
 * Reactive t() for components: subscribes to locale changes so translated
 * text re-renders when the user switches language. Non-render code (event
 * handlers, plain modules) should import t from "@hms/i18n" directly.
 */
export function useT(): typeof t {
  useSyncExternalStore(subscribe, getLocale);
  return t;
}

/**
 * Reactive tCatalog() for components rendering game/command content (manifest
 * strings). Same subscription contract as useT().
 */
export function useTCatalog(): typeof tCatalog {
  useSyncExternalStore(subscribe, getLocale);
  return tCatalog;
}

/**
 * Reactive tGift() for components rendering platform gift names. Same subscription
 * contract as useT(). Presentation-only — never use the result to identify a gift.
 */
export function useTGift(): typeof tGift {
  useSyncExternalStore(subscribe, getLocale);
  return tGift;
}
