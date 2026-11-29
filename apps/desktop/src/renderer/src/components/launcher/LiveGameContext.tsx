import { createContext, useState, useEffect, useRef, useMemo, useCallback, useContext } from "react";

import { useBannerOverlayOfflineGame } from "../../data/banner-overlays";
import { useLiveStatus, useConnectToLive, useDisconnectFromLive, useSwitchLiveGame } from "../../data/live";
import { triggerMappingOpts } from "../../data/mappings";
import { useStreamOverlaysOfflineGame } from "../../data/stream-overlays";
import { useT } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

const STORAGE_KEY = "hms:liveGameId";
const NOTE_MS = 6000;
const LiveGameContext = createContext(null);
function readStoredId() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
function storeId(id) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {}
}

export function LiveGameProvider({ libraryGames, handle: handle2, platform, onSetLiveHandle, children }) {
  const t2 = useT();
  const { data: liveStatus } = useLiveStatus();
  const connect = useConnectToLive();
  const disconnect = useDisconnectFromLive();
  const [liveError, setLiveError] = useState(null);
  const { mutate: switchGame, isPending: isSwitching } = useSwitchLiveGame();
  const [chosenId, setChosenId] = useState(readStoredId);
  const [justSwitched, setJustSwitched] = useState(false);
  const [switchError, setSwitchError] = useState(false);
  const state2 = liveStatus?.state ?? "disconnected";
  const isConnected = state2 === "connected";
  const hasSession = state2 !== "disconnected";
  const routedId = hasSession ? (liveStatus?.gameId ?? null) : null;
  useEffect(() => {
    if (isSwitching || !routedId || routedId === chosenId) return;
    setChosenId(routedId);
    storeId(routedId);
  }, [routedId, chosenId, isSwitching]);
  const lastRoutedRef = useRef(routedId);
  useEffect(() => {
    if (lastRoutedRef.current !== routedId || !hasSession) setSwitchError(false);
    lastRoutedRef.current = routedId;
  }, [routedId, hasSession]);
  useEffect(() => {
    if (!justSwitched && !switchError) return;
    const id = setTimeout(() => {
      setJustSwitched(false);
      setSwitchError(false);
    }, NOTE_MS);
    return () => clearTimeout(id);
  }, [justSwitched, switchError]);
  const liveGame = useMemo(
    () =>
      libraryGames.find((g) => g.id === routedId) ??
      libraryGames.find((g) => g.id === chosenId) ??
      libraryGames[0] ??
      null,
    [libraryGames, routedId, chosenId],
  );
  const isRouted = Boolean(liveGame && routedId === liveGame.id);
  useStreamOverlaysOfflineGame(liveGame?.id ?? null, platform, libraryGames.length > 0);
  useBannerOverlayOfflineGame(liveGame?.id ?? null, !hasSession && libraryGames.length > 0);
  const setLiveGame = useCallback(
    (gameId) => {
      setChosenId(gameId);
      storeId(gameId);
      setSwitchError(false);
      if (!hasSession) return;
      switchGame(
        { gameId },
        {
          onSuccess: () => setJustSwitched(true),
          onError: () => {
            setSwitchError(true);
            if (routedId) setChosenId(routedId);
          },
        },
      );
    },
    [hasSession, routedId, switchGame],
  );
  const { mutateAsync: connectAsync, isPending: isConnectPending } = connect;
  const { mutateAsync: disconnectAsync, isPending: isEnding } = disconnect;
  const liveGameId = liveGame?.id ?? null;
  const { data: liveGameMappings } = useQuery({
    ...triggerMappingOpts.list(liveGameId ?? ""),
    enabled: liveGameId !== null,
  });
  const noEventsForLiveGame = useMemo(
    () =>
      liveGameId !== null &&
      liveGameMappings !== undefined &&
      !liveGameMappings.some((m2) => m2.enabled && (m2.platform ?? "tiktok") === platform),
    [liveGameId, liveGameMappings, platform],
  );
  const goLive = useCallback(async () => {
    setLiveError(null);
    if (!handle2) {
      onSetLiveHandle();
      return;
    }
    try {
      await connectAsync({ gameId: liveGameId, platform, handle: handle2 });
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : t2("Failed to go live"));
    }
  }, [handle2, platform, liveGameId, onSetLiveHandle, connectAsync, t2]);
  const endLive = useCallback(async () => {
    setLiveError(null);
    try {
      await disconnectAsync();
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : t2("Failed to disconnect"));
    }
  }, [disconnectAsync, t2]);
  const live = useMemo(
    () => ({
      state: state2,
      isLive: isConnected,
      isConnecting: state2 === "connecting" || state2 === "reconnecting" || isConnectPending,
      isEnding,
      error: liveError,
      goLive,
      endLive,
    }),
    [state2, isConnected, isConnectPending, isEnding, liveError, goLive, endLive],
  );
  const value = useMemo(
    () => ({
      liveGame,
      libraryGames,
      isConnected,
      isRouted,
      isSwitching,
      justSwitched,
      switchError,
      platform,
      noEventsForLiveGame,
      setLiveGame,
      live,
    }),
    [
      liveGame,
      libraryGames,
      isConnected,
      isRouted,
      isSwitching,
      justSwitched,
      switchError,
      platform,
      noEventsForLiveGame,
      setLiveGame,
      live,
    ],
  );
  return <LiveGameContext.Provider value={value}>{children}</LiveGameContext.Provider>;
}

export function useLiveGame() {
  const value = useContext(LiveGameContext);
  if (!value) throw new Error("useLiveGame must be used inside LiveGameProvider");
  return value;
}
