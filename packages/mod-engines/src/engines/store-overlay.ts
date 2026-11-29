import type { Game } from "../shared/game-types";

/**
 * Stores an install can come from. Steam is the implicit base — the top-level engine_config fields
 * describe the Steam SKU — so only non-Steam stores ever carry an overlay. Mirrors
 * `storeIdSchema` in @hms/game-manifest; adding a store (GOG, …) is an edit there plus one key
 * in `stores`.
 */
export type StoreId = "steam" | "xbox" | "epic";

/** Non-Steam stores, i.e. the ones a `stores` block can describe. */
export type OverlayStoreId = Exclude<StoreId, "steam">;

/**
 * How the desktop starts a non-Steam SKU. Named after the mechanism, not the store, so a future
 * store reuses whichever fits: "gdk-registered-exe" starts the executable registered in
 * MicrosoftGame.config; "launcher-only" means we never start it (the user launches from the
 * store's own app and the mod connects once it is running); "epic-launcher-uri" opens the
 * com.epicgames.launcher:// URI so Epic starts the game (ownership auth) — also the default for
 * undeclared Epic installs, so declaring it only matters alongside other overrides.
 */
export type StoreLaunchStrategy = "gdk-registered-exe" | "launcher-only" | "epic-launcher-uri";

/**
 * A game's declared SKU for one non-Steam store, read from `engine_config.stores.<store>`
 * (@hms/game-manifest `storeOverlaySchema`; validated by the API on write — this is the defensive
 * runtime read). Writing the block is the explicit, real-hardware-validated statement of how that
 * store's build differs from the Steam SKU: binaries layout, exe name, install folder name, launch
 * strategy — and that it has NO anti-cheat obstacle for modding (`antiCheat: null` is the only
 * wire shape; shipped clients' bundled schemas reject anything else — see the wire-format freeze
 * note on `storeOverlaySchema`). A SKU whose anti-cheat is a user-set launcher opt-out (GTA V on
 * Epic) still declares `null`; the disclosure UI is renderer policy keyed on profile + store.
 * Absence means: no anti-cheat → that store's installs inherit the base config; anti-cheat
 * configured → that store's installs are refused (engines/anti-cheat-guard.ts, issue #1004).
 */
export type StoreOverlay = {
  binariesPath?: string;
  exeName?: string;
  folderName?: string;
  ue4ssSettingsPatch?: Record<string, string>;
  antiCheat: null;
  launch: StoreLaunchStrategy;
};

/** Read a game's declared SKU for one store; null when absent or malformed (malformed ⇒ safe). */
export function storeOverlay(game: Game, store: OverlayStoreId): StoreOverlay | null {
  const cfg = game.engineConfig;
  if (!cfg || typeof cfg !== "object") return null;
  const stores = (cfg as { stores?: unknown }).stores;
  if (!stores || typeof stores !== "object") return null;
  const raw = (stores as Record<string, unknown>)[store];
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  // The declaration is only trusted whole: an explicit null anti-cheat statement plus a known
  // launch strategy. Anything else reads as undeclared, which fails safe (blocked when the base
  // config carries anti-cheat).
  if (o.antiCheat !== null) return null;
  if (o.launch !== "gdk-registered-exe" && o.launch !== "launcher-only" && o.launch !== "epic-launcher-uri") {
    return null;
  }
  const ue4ssSettingsPatch = o.ue4ssSettingsPatch;
  if (
    ue4ssSettingsPatch !== undefined &&
    (!ue4ssSettingsPatch ||
      typeof ue4ssSettingsPatch !== "object" ||
      Array.isArray(ue4ssSettingsPatch) ||
      !Object.values(ue4ssSettingsPatch).every((value) => typeof value === "string"))
  ) {
    return null;
  }
  return {
    binariesPath: typeof o.binariesPath === "string" ? o.binariesPath : undefined,
    exeName: typeof o.exeName === "string" ? o.exeName : undefined,
    folderName: typeof o.folderName === "string" ? o.folderName : undefined,
    ue4ssSettingsPatch: ue4ssSettingsPatch as Record<string, string> | undefined,
    antiCheat: null,
    launch: o.launch,
  };
}

/** Convenience for the Xbox app / Game Pass store. */
export function xboxStoreOverlay(game: Game): StoreOverlay | null {
  return storeOverlay(game, "xbox");
}

/**
 * Convenience for the Epic Games Store. Usually null — Epic support is engine-level (Epic ships
 * Steam's Win64 packaging, so the base config applies and launch is keyed on install provenance);
 * a declared block is the exception path for a deviating Epic build or an anti-cheat statement.
 */
export function epicStoreOverlay(game: Game): StoreOverlay | null {
  return storeOverlay(game, "epic");
}
