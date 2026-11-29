const UNAUTHORIZED_STRIKES = 2;
const DEGRADED_AFTER_FAILURES = 2;
const SERVER_CODES = new Set(["SERVER_ERROR", "INTERNAL_ERROR", "DB_ERROR", "SERVICE_UNAVAILABLE"]);
function causeOf(code) {
  if (code === "NETWORK_ERROR") return "net";
  if (SERVER_CODES.has(code)) return "server";
  return null;
}

export function createHeartbeatMonitor(deps) {
  const now = deps.now ?? Date.now;
  let unauthorizedStreak = 0;
  let transientStreak = 0;
  let expired = false;
  let current = { state: "ok" };
  const setStatus = (next) => {
    if (
      next.state === current.state &&
      (next.state === "ok" || (current.state === "degraded" && current.cause === next.cause))
    ) {
      return;
    }
    current = next;
    deps.onStatusChange(next);
  };
  return {
    record(result) {
      if (expired) return "session-expired";
      if (result.ok) {
        unauthorizedStreak = 0;
        transientStreak = 0;
        setStatus({ state: "ok" });
        return "ok";
      }
      if (result.code === "UNAUTHORIZED") {
        transientStreak = 0;
        unauthorizedStreak += 1;
        if (unauthorizedStreak >= UNAUTHORIZED_STRIKES) {
          expired = true;
          setStatus({ state: "ok" });
          return "session-expired";
        }
        return "retry";
      }
      unauthorizedStreak = 0;
      const cause = causeOf(result.code);
      if (cause) {
        transientStreak += 1;
        if (transientStreak >= DEGRADED_AFTER_FAILURES) {
          setStatus(current.state === "degraded" ? { ...current, cause } : { state: "degraded", cause, since: now() });
        }
      }
      return "retry";
    },
    status: () => current,
    reset() {
      unauthorizedStreak = 0;
      transientStreak = 0;
      expired = false;
      setStatus({ state: "ok" });
    },
  };
}

export async function loadMeConfirmingUnauthorized(deps) {
  const first = await deps.load();
  if (first.ok || first.code !== "UNAUTHORIZED" || !(await deps.hasSessionCookie())) return first;
  deps.onConfirming?.(first);
  await deps.wait(deps.delayMs);
  const second = await deps.load();
  if (!second.ok && second.code === "UNAUTHORIZED") await deps.clearSession();
  return second;
}
