import { log, flushToDiskSync } from "./log-collector";

const MAX_STACK = 4000;
function recordCrash(kind, error) {
  const err = error instanceof Error ? error : new Error(typeof error === "string" ? error : String(error));
  log("error", `${kind}: ${err.message}`, { name: err.name, stack: err.stack?.slice(0, MAX_STACK) });
}

export function initCrashHandlers() {
  process.on("uncaughtException", (error) => {
    recordCrash("uncaughtException", error);
    flushToDiskSync();
    process.exit(1);
  });
  process.on("unhandledRejection", (reason) => {
    recordCrash("unhandledRejection", reason);
  });
}
