/**
 * Why a BepInEx mod didn't load, for a game that's running with files intact but an unreachable bridge.
 *   - loaderPresent:  the doorstop proxy (winhttp.dll) is in the game root.
 *   - loaderEnabled:  doorstop_config.ini `enabled = true` (null if the config is missing/unparseable).
 *   - ranThisSession: BepInEx wrote its log at/after the game started (null if we can't compare).
 *   - markOfTheWeb:   a loader/plugin DLL carries a "downloaded from the internet" mark (Windows only; null off-Windows).
 *   - verdict:        blocked (present+enabled but never ran → AV/SmartScreen), loader-disabled (off/missing),
 *                     crashed (ran this session but bridge dead), or unknown (couldn't decide).
 */
export type InjectionVerdict = "blocked" | "loader-disabled" | "crashed" | "unknown";

export type InjectionProbe = {
  loaderPresent: boolean;
  loaderEnabled: boolean | null;
  ranThisSession: boolean | null;
  markOfTheWeb: boolean | null;
  verdict: InjectionVerdict;
};
