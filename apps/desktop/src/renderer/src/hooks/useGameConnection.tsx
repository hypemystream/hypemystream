import { createContext, useMemo, useState, useEffect, useCallback, useContext } from "react";
import { resolveModEngine, probeAttributionForEngine } from "../../../shared/game-connection-types";
import {
  toStableProbe,
  nextHeartbeatStaleAt,
  computeConnected,
  toGameModHealth,
} from "../components/game-page/useGameConnectionState";
import { isRemoteMinecraft } from "../components/minecraft/quiet/mc-model";
import { useFeatureFlag } from "../data/feature-flags";
import { useGames } from "../data/games";
import { setupOpts } from "../data/setup";
import { useQueryClient, useQuery, useQueries } from "@tanstack/react-query";

const GameConnectionContext = createContext(null);
function probeTargetFor(game2) {
  const engine = resolveModEngine(game2.id, game2.engine, game2.name);
  if (!engine) return null;
  const attribution = probeAttributionForEngine(engine);
  if (attribution == null) return null;
  if (attribution === "game-id") {
    return { key: `${engine}:${game2.id}`, engine, port: null, gameId: game2.id };
  }
  const rawPort = game2.engineConfig?.port;
  const port = typeof rawPort === "number" ? rawPort : null;
  return { key: `${engine}:${port ?? "default"}`, engine, port, gameId: null };
}
const ENGINE_HEALTH_KEY = ["games", "engine-health"];

export function GameConnectionProvider({ children }) {
  const qc = useQueryClient();
  const { data: games } = useGames();
  const targets = useMemo(() => {
    const next = [];
    const seenTargets = new Set();
    for (const game2 of games) {
      const target = probeTargetFor(game2);
      if (target && !seenTargets.has(target.key)) {
        seenTargets.add(target.key);
        next.push(target);
      }
    }
    return next;
  }, [games]);
  const minecraftGameIds = useMemo(
    () =>
      games
        .filter((g) => resolveModEngine(g.id, g.engine, g.name) === "minecraft" && !isRemoteMinecraft(g))
        .map((g) => g.id),
    [games],
  );
  const hasRemoteMinecraft = useMemo(() => games.some(isRemoteMinecraft), [games]);
  const remoteMinecraftOn = useFeatureFlag("minecraft.remote-minigames");
  const { data: remoteLink } = useQuery({
    ...setupOpts.mcRemoteStatus(),
    enabled: hasRemoteMinecraft && remoteMinecraftOn,
    refetchInterval: 10000,
  });
  const mcStates = useQueries({
    queries: minecraftGameIds.map((gameId) => ({
      ...setupOpts.mcServerState(gameId),
      refetchInterval: 5000,
      staleTime: 2500,
    })),
  });
  const v2Entries = minecraftGameIds.flatMap((gameId, i) => {
    const state = mcStates[i]?.data;
    return state?.config?.stack === "v2" ? [[gameId, state.giftsConnected === true]] : [];
  });
  for (const game2 of games) {
    if (isRemoteMinecraft(game2)) v2Entries.push([game2.id, remoteLink?.gameId === game2.id && remoteLink.inGame]);
  }
  const v2Signature = JSON.stringify(v2Entries);
  const v2ConnectedByGame = useMemo(() => new Map(v2Entries), [v2Signature]);
  const probes = useQueries({
    queries: targets.map((target) => ({
      queryKey: [...ENGINE_HEALTH_KEY, target.key],
      queryFn: async () => {
        const res = await window.api.checkEngineHealth(
          target.engine,
          target.port ?? undefined,
          target.gameId ?? undefined,
        );
        return res.ok ? res.data : null;
      },
      // 5s matches the pre-migration setInterval cadence. 3s was ~67% more background
      // traffic for no UX win (sidebar green-dot doesn't need 3s precision).
      refetchInterval: 5000,
      staleTime: 2500,
    })),
  });
  const now = Date.now();
  const probeEntries = targets.map((target, i) => [target.key, toStableProbe(probes[i]?.data ?? null, now)]);
  const probeSignature = JSON.stringify(probeEntries);
  const probeByKey = useMemo(() => new Map(probeEntries), [probeSignature]);
  const [, setStaleTick] = useState(0);
  const nextStaleAt = nextHeartbeatStaleAt(
    targets.map((_, i) => probes[i]?.data ?? null),
    now,
  );
  useEffect(() => {
    if (nextStaleAt == null) return;
    const timer = setTimeout(() => setStaleTick((t2) => t2 + 1), Math.max(0, nextStaleAt - Date.now()));
    return () => clearTimeout(timer);
  }, [nextStaleAt]);
  const entries = useMemo(
    () =>
      games.map((game2) => {
        const v2Connected = v2ConnectedByGame.get(game2.id);
        if (v2Connected !== undefined) {
          return { gameId: game2.id, label: game2.name, connected: v2Connected, health: null };
        }
        const target = probeTargetFor(game2);
        const probe = target ? (probeByKey.get(target.key) ?? null) : null;
        const connected = target != null && computeConnected(target.engine, game2.modSlug ?? null, probe);
        const health = connected && probe ? toGameModHealth(game2.id, probe) : null;
        return { gameId: game2.id, label: game2.name, connected, health };
      }),
    [games, probeByKey, v2ConnectedByGame],
  );
  const connectedGames = useMemo(() => entries.filter((e) => e.connected), [entries]);
  const refreshAll = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ENGINE_HEALTH_KEY });
  }, [qc]);
  const value = useMemo(() => ({ games: entries, connectedGames, refreshAll }), [entries, connectedGames, refreshAll]);
  return <GameConnectionContext.Provider value={value}>{children}</GameConnectionContext.Provider>;
}

export function useGameConnection() {
  const ctx = useContext(GameConnectionContext);
  if (!ctx) throw new Error("useGameConnection must be used within GameConnectionProvider");
  return ctx;
}

export function useIsGameConnected(gameId) {
  const { connectedGames } = useGameConnection();
  return connectedGames.some((g) => g.gameId === gameId);
}
