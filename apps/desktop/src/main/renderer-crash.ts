import { encodeRendererCrash } from "../shared/ipc-renderer-crash";

const HANG_GRACE_MS = 15000;
const MAX_RELOADS = 3;
const RELOAD_WINDOW_MS = 60000;

export function bindRendererCrashRecovery(win, deps) {
  const now = deps.now ?? Date.now;
  const contents = win.webContents;
  const reloads = [];
  let hangTimer = null;
  let killedForHang = false;
  const clearHang = () => {
    if (hangTimer) clearTimeout(hangTimer);
    hangTimer = null;
  };
  const onGone = (_event, details) => {
    clearHang();
    const reason = killedForHang ? "unresponsive" : details.reason;
    killedForHang = false;
    if (details.reason === "clean-exit") return;
    deps.log("error", `Main window renderer gone: ${reason}`, { reason, exitCode: details.exitCode });
    if (win.isDestroyed()) return;
    const at = now();
    while (reloads.length && at - reloads[0] > RELOAD_WINDOW_MS) reloads.shift();
    if (reloads.length >= MAX_RELOADS) {
      deps.log("error", "Main window renderer keeps crashing; not reloading again", { reloads: reloads.length });
      return;
    }
    reloads.push(at);
    const info = { reason, exitCode: details.exitCode ?? null, at };
    deps.reloadWithHash(encodeRendererCrash(info));
  };
  const onUnresponsive = () => {
    if (hangTimer || win.isDestroyed() || contents.isDestroyed()) return;
    if (contents.isDevToolsOpened()) return;
    deps.log("warn", "Main window unresponsive");
    hangTimer = setTimeout(() => {
      hangTimer = null;
      if (win.isDestroyed() || contents.isDestroyed()) return;
      deps.log("error", `Main window still unresponsive after ${HANG_GRACE_MS} ms; restarting its renderer`);
      killedForHang = true;
      contents.forcefullyCrashRenderer();
    }, HANG_GRACE_MS);
  };
  const onResponsive = () => {
    if (hangTimer) deps.log("info", "Main window responsive again");
    clearHang();
  };
  contents.on("render-process-gone", onGone);
  win.on("unresponsive", onUnresponsive);
  win.on("responsive", onResponsive);
  return () => {
    clearHang();
    contents.off("render-process-gone", onGone);
    win.off("unresponsive", onUnresponsive);
    win.off("responsive", onResponsive);
  };
}
