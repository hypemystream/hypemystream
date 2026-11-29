export function installRendererErrorReporting() {
  window.addEventListener("error", (event2) => {
    if (!(event2.error instanceof Error) && !event2.message) return;
    try {
      window.api?.reportError?.({
        kind: "error",
        message: (event2.message || String(event2.error)).slice(0, 2000),
        stack: event2.error instanceof Error ? event2.error.stack?.slice(0, 4000) : undefined,
        source: event2.filename ? `${event2.filename}:${event2.lineno}:${event2.colno}` : undefined,
      });
    } catch {}
  });
  window.addEventListener("unhandledrejection", (event2) => {
    const reason = event2.reason;
    try {
      window.api?.reportError?.({
        kind: "unhandledrejection",
        message: (reason instanceof Error ? reason.message : String(reason)).slice(0, 2000),
        stack: reason instanceof Error ? reason.stack?.slice(0, 4000) : undefined,
      });
    } catch {}
  });
}
