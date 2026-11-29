const UNSIGNED_LOADER_ENGINES = new Set(["unity", "unreal", "gta"]);

export function engineUsesUnsignedLoader(engine) {
  return engine != null && UNSIGNED_LOADER_ENGINES.has(engine);
}

export const SMART_APP_CONTROL_VERDICT = "smart-app-control";

export function isSmartAppControlBlocking(input) {
  return input.state === "on" && (input.blockedFiles?.length ?? 0) > 0;
}
