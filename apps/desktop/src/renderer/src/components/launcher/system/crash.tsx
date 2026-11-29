import { decodeRendererCrash } from "../../../../../shared/ipc-renderer-crash";
import { QuietAppErrorScreen } from "./screens";

let taken = false;
let crash = null;

export function takeRendererCrash() {
  if (taken) return crash;
  taken = true;
  try {
    crash = decodeRendererCrash(window.location.hash);
    if (crash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  } catch {
    crash = null;
  }
  return crash;
}

function crashError(info) {
  const parts2 =
    info.reason === "unresponsive"
      ? ["unresponsive", "restarted after it stopped responding"]
      : ["render-process-gone", `reason: ${info.reason}`];
  if (info.exitCode != null && info.reason !== "unresponsive") parts2.push(`exit code ${info.exitCode}`);
  const error2 = new Error(parts2.join(" · "));
  error2.name = "RendererCrash";
  return error2;
}

export function QuietCrashScreen({ info }) {
  return <QuietAppErrorScreen kind="crash" error={crashError(info)} at={new Date(info.at)} />;
}
