import { useEffect } from "react";
import { probeAttributionForEngine, capabilitiesForEngine } from "../../../../shared/game-connection-types";
import { useRobloxHeartbeat, useWebhookStatus, useInternalGameState } from "../../data/setup";
import { useIsGameConnected } from "../../hooks/useGameConnection";
import { isRemoteMinecraft } from "../minecraft/quiet/mc-model";

const HEARTBEAT_STALE_MS = 10000;

export function toStableProbe(probe, now) {
  if (!probe) return null;
  const { dispatcherHeartbeatMs, ...rest } = probe;
  const heartbeatStale =
    dispatcherHeartbeatMs != null &&
    (!Number.isFinite(dispatcherHeartbeatMs) || Math.abs(now - dispatcherHeartbeatMs) > HEARTBEAT_STALE_MS);
  return { ...rest, heartbeatStale };
}

export function nextHeartbeatStaleAt(probes, now) {
  let earliest = null;
  for (const probe of probes) {
    const hb = probe?.dispatcherHeartbeatMs;
    if (hb == null || !Number.isFinite(hb) || Math.abs(now - hb) > HEARTBEAT_STALE_MS) continue;
    const staleAt = hb + HEARTBEAT_STALE_MS + 1;
    if (earliest == null || staleAt < earliest) earliest = staleAt;
  }
  return earliest;
}

export function computeConnected(engine, modSlug, probe) {
  if (!probe) return false;
  if (probe.serverRunning !== true) return false;
  if (probe.heartbeatStale) return false;
  if ((probe.dispatcherConsecutiveErrors ?? 0) >= 3) return false;
  switch (probeAttributionForEngine(engine)) {
    case "slug-match":
      return probe.gameSlug != null && modSlug != null && probe.gameSlug === modSlug;
    case "port":
      return true;
    case "game-id":
      return true;
    default:
      return false;
  }
}

export function toGameModHealth(gameId, probe) {
  return {
    gameId,
    modVersion: probe.modVersion,
    gameVersion: probe.gameVersion,
    playerName: probe.playerName,
    worldName: probe.worldName,
    serverRunning: probe.serverRunning,
  };
}

export function gamePageEngine(game2) {
  return {
    // The local server's page. A remote game has no server on this PC, so none of it applies.
    isMinecraft: game2.engine === "minecraft" && !isRemoteMinecraft(game2),
    isRemoteMinecraft: isRemoteMinecraft(game2),
    isRoblox: game2.engine === "roblox",
    isHttpWebhook: game2.engine === "http_webhook",
    isHmsInternal: game2.engine === "hms-internal",
    isHmsRemote: game2.engine === "hms-remote",
    isKeyboard: game2.engine === "keyboard",
  };
}

/** Games that run in an app window (hms-internal, hms-remote) are connected while that window is open and loaded. */
export function usesInternalGameWindow(engine) {
  return engine === "hms-internal" || engine === "hms-remote";
}

/** The Home live-game card: window games follow their window, the others their mod connection. */
export function isLiveGameCardConnected(engine, probeConnected, internalGameState) {
  if (usesInternalGameWindow(engine)) return Boolean(internalGameState?.open && internalGameState?.ready);
  return probeConnected;
}

export function useGameConnectionState({ game: game2, liveGame, engine }) {
  const { isRoblox, isHttpWebhook, isHmsInternal, isHmsRemote } = engine;
  const { data: robloxHeartbeatData } = useRobloxHeartbeat(game2.id, isRoblox);
  const { data: webhookData } = useWebhookStatus(game2.id);
  const { data: internalGameData } = useInternalGameState(game2.id);
  const robloxConnected = robloxHeartbeatData?.connected ?? false;
  const webhookReachable = webhookData?.reachable ?? false;
  const internalGameConnected = Boolean(internalGameData?.open && internalGameData?.ready);
  const probeConnected = useIsGameConnected(liveGame.id);
  const caps = capabilitiesForEngine(liveGame.engine);
  const isConnected =
    caps?.transportKind === "http-relay"
      ? isRoblox
        ? robloxConnected
        : isHttpWebhook
          ? webhookReachable
          : isHmsInternal || isHmsRemote
            ? internalGameConnected
            : false
      : probeConnected;
  useEffect(() => {
    if (!isHttpWebhook) return;
    const configured = liveGame.serverOrigin?.trim();
    if (!configured) return;
    let origin;
    try {
      origin = new URL(configured).origin;
    } catch {
      return;
    }
    window.api.startWebhookWatch({ gameId: game2.id, origin });
    return () => {
      window.api.stopWebhookWatch(game2.id);
    };
  }, [isHttpWebhook, game2.id, liveGame.serverOrigin]);
  return { caps, isConnected };
}
