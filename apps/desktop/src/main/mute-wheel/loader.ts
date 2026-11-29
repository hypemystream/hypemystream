const MUTE_WHEEL_CONFIG_TIMEOUT_MS = 4000;
const MUTE_WHEEL_CONFIG_RETRY_MS = [5000, 15000, 30000, 60000];

export function createMuteWheelConfigLoader(deps) {
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((timer) => clearTimeout(timer));
  let generation = 0;
  let retryTimer = null;
  let attempt = 0;
  let failureLogged = false;
  const cancel = () => {
    if (retryTimer !== null) clearTimer(retryTimer);
    retryTimer = null;
  };
  const loader = {
    async load() {
      cancel();
      const mine = ++generation;
      let result;
      try {
        result = await deps.get("/api/mute-wheel?live=1", { timeoutMs: MUTE_WHEEL_CONFIG_TIMEOUT_MS });
      } catch (err) {
        result = { ok: false, code: "NETWORK_ERROR", message: err instanceof Error ? err.message : String(err) };
      }
      if (mine !== generation) return;
      if (result.ok) {
        attempt = 0;
        if (failureLogged) deps.log("info", "Mute Wheel: config loaded after a failure");
        failureLogged = false;
        deps.apply(result.data);
        deps.setUnavailable(false);
        return;
      }
      deps.setUnavailable(true);
      if (result.code === "NOT_FOUND") return;
      if (!failureLogged) {
        failureLogged = true;
        deps.log("warn", "Mute Wheel: config unavailable, the wheel stays off until it loads", { code: result.code });
      }
      if (!deps.isLive()) return;
      const delay = MUTE_WHEEL_CONFIG_RETRY_MS[Math.min(attempt, MUTE_WHEEL_CONFIG_RETRY_MS.length - 1)];
      attempt++;
      retryTimer = setTimer(() => {
        retryTimer = null;
        if (deps.isLive()) loader.load().catch(() => {});
      }, delay);
    },
    cancel() {
      cancel();
      attempt = 0;
      generation++;
    },
  };
  return loader;
}
