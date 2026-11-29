const SAN_ANDREAS_SLUG = "gta-san-andreas-definitive";
function isFocusPausedSanAndreas(engine, gameId) {
  return engine === "gta" && gameId?.replace(/^game-/, "") === SAN_ANDREAS_SLUG;
}

export function shouldAwaitManualDispatcherAck(engine, gameId) {
  return !isFocusPausedSanAndreas(engine, gameId);
}

export function manualQueuedMessage(engine, gameId, message) {
  return isFocusPausedSanAndreas(engine, gameId) && message === "queued"
    ? "Queued — switch back to GTA to run it."
    : message;
}
