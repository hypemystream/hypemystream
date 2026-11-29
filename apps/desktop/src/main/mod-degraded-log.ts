export function classifyDegradedTransition(prev, reason) {
  if (reason === prev) return null;
  if (!reason) {
    return { level: "info", message: "Mod recovered from degraded", meta: { previousReason: prev } };
  }
  const transient = reason.includes("waiting") || reason.includes("probing");
  return {
    level: transient ? "info" : "warn",
    message: "Mod reported degraded",
    meta: { degradedReason: reason },
  };
}
