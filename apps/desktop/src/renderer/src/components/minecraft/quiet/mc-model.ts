import { useRef, useState, useEffect } from "react";
export const MC_SERVER_ADDRESS = "localhost:25565";
export const mcServerListName = (gameName) => `HMS · ${gameName}`;
export const mcServerMotd = (gameName) => `${gameName} · Hype My Stream`;
export const MC_SERVER_ICON_TEXT = "HMS";
export const JAVA_PATH_EXAMPLE = "C:\\Program Files\\Java\\bin\\java.exe";

export function isLocalMinecraft(game2) {
  if (game2.engine !== "minecraft") return false;
  return game2.engineConfig?.hosting === "local";
}

export function isRemoteMinecraft(game2) {
  if (game2.engine !== "minecraft") return false;
  return game2.engineConfig?.hosting === "remote";
}

export function setUpConfig(state) {
  return state?.config?.serverJar ? state.config : null;
}

export function mcPhase(state, progress) {
  if (progress && !progress.done && !progress.error) return "installing";
  if (!setUpConfig(state)) return "not-set-up";
  if (state?.issue || state?.status === "error") return "error";
  switch (state?.status) {
    case "starting":
      return "starting";
    case "stopping":
      return "stopping";
    case "running":
      return state.giftsConnected ? "connected" : "running";
    default:
      return "off";
  }
}

export const isLegacyServer = (state) => !!state?.config && state.config.stack !== "v2";

export function isMapGame(game2, config) {
  if (config?.pack?.hasMap) return true;
  return game2?.engineConfig?.map === true;
}

export function mapUpdateVersion(config) {
  const available = config?.pack?.hasMap ? config.pack.mapVersion : undefined;
  const installed = config?.installedMapVersion;
  if (available === undefined || installed === undefined || available <= installed) return null;
  if (config?.dismissedMapVersion !== undefined && config.dismissedMapVersion >= available) return null;
  return available;
}

export function backupsFolder(serverDir) {
  const sep = serverDir.includes("\\") ? "\\" : "/";
  return `${serverDir.replace(/[\\/]+$/, "")}${sep}backups`;
}

export function setupPercent(progress) {
  if (progress.steps.length === 0) return 0;
  let sum = 0;
  for (const step of progress.steps) {
    if (step.state === "done" || step.state === "skipped") sum += 1;
    else if (step.state === "active" && step.bytesTotal) sum += Math.min(1, (step.bytesDone ?? 0) / step.bytesTotal);
  }
  return Math.round((sum / progress.steps.length) * 100);
}

export const activeStep = (progress) =>
  progress.steps.find((s2) => s2.state === "active") ?? progress.steps.find((s2) => s2.state === "error");
const MB = 1024 * 1024;

export function toMb(bytes) {
  const mb = bytes / MB;
  if (mb >= 10) return String(Math.round(mb));
  return String(Math.max(0.1, Math.round(mb * 10) / 10));
}

function nextSpeed(prev, bytes, at2) {
  if (!prev || bytes < prev.bytes) return { bytes, at: at2, speed: 0 };
  const dt = (at2 - prev.at) / 1000;
  if (dt <= 0) return { ...prev, bytes };
  const sample = (bytes - prev.bytes) / dt;
  const speed = prev.speed > 0 ? prev.speed * 0.6 + sample * 0.4 : sample;
  return { bytes, at: at2, speed };
}

export function useStepSpeeds(progress, now = Date.now) {
  const samples = useRef(new Map());
  const [speeds, setSpeeds] = useState({});
  useEffect(() => {
    if (!progress) return;
    const at = now();
    const next = {};
    for (const step of progress.steps) {
      if (step.state !== "active" || step.bytesDone === undefined) {
        samples.current.delete(step.key);
        continue;
      }
      const sample = nextSpeed(samples.current.get(step.key), step.bytesDone, at);
      samples.current.set(step.key, sample);
      if (sample.speed > 0) next[step.key] = sample.speed;
    }
    setSpeeds(next);
  }, [progress, now]);
  return speeds;
}

export function secondsLeft(progress, speeds) {
  const speed = Object.values(speeds).reduce((a, b) => a + (b ?? 0), 0);
  if (speed <= 0) return null;
  let remaining = 0;
  for (const step of progress.steps) {
    if ((step.state === "active" || step.state === "waiting") && step.bytesTotal) {
      remaining += step.bytesTotal - (step.bytesDone ?? 0);
    }
  }
  return remaining > 0 ? Math.ceil(remaining / speed) : null;
}
