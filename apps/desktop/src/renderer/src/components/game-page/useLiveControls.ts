import { useMemo, useRef, useState, useEffect } from "react";
import { useLiveStatus, useConnectToLive, useDisconnectFromLive, useSwitchLiveGame } from "../../data/live";
import { playConnectSound, playConnectionLostSound } from "../../lib/system-sounds";
import { useT, useLocale } from "@hms/i18n/react";
import { useQueryClient } from "@tanstack/react-query";

export function useLiveControls({ game: game2, platform, handle: handle2, showActionError, onModAuthState }) {
  const t2 = useT();
  const locale = useLocale();
  useQueryClient();
  const timeFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    [locale],
  );
  const { data: liveStatus } = useLiveStatus();
  const connectToLive = useConnectToLive();
  const disconnectFromLive = useDisconnectFromLive();
  const switchLiveGame = useSwitchLiveGame();
  const manualDisconnectRef = useRef(false);
  const prevLiveStateRef = useRef("disconnected");
  const [liveConnecting, setLiveConnecting] = useState(false);
  const [liveConnectError, setLiveConnectError] = useState();
  const [eventLogResetKey, setEventLogResetKey] = useState(0);
  const liveState = liveStatus?.state ?? "disconnected";
  const liveMessage = liveConnectError ?? (liveStatus?.state === "disconnected" ? liveStatus?.message : undefined);
  useEffect(() => {
    const cleanupStatus = window.api.onLiveStatus((status) => {
      const s2 = status;
      if (s2.gameId === game2.id) {
        const prev = prevLiveStateRef.current;
        if (s2.state === "connected" && prev === "connecting") {
          playConnectSound();
        }
        if (s2.state === "disconnected" && prev !== "disconnected" && !manualDisconnectRef.current) {
          playConnectionLostSound();
        }
        prevLiveStateRef.current = s2.state;
        if (s2.modAuthState) onModAuthState(s2.modAuthState);
        if (s2.state !== "connecting") setLiveConnecting(false);
        setLiveConnectError(undefined);
      }
    });
    return () => {
      cleanupStatus();
    };
  }, [game2.id, onModAuthState]);
  const handleConnectToLive = async () => {
    if (!handle2) return;
    manualDisconnectRef.current = false;
    setLiveConnecting(true);
    setLiveConnectError(undefined);
    try {
      await connectToLive.mutateAsync({ gameId: game2.id, platform, handle: handle2 });
    } catch (err) {
      setLiveConnecting(false);
      setLiveConnectError(err instanceof Error ? err.message || t2("Failed to connect") : t2("Failed to connect"));
    }
  };
  const handleDisconnectFromLive = async () => {
    manualDisconnectRef.current = true;
    try {
      await disconnectFromLive.mutateAsync();
      setEventLogResetKey((k) => k + 1);
      setLiveConnectError(undefined);
    } catch {
      showActionError(t2("Failed to disconnect from live"));
    }
  };
  const handleSwitchToThisGame = async () => {
    setLiveConnecting(true);
    setLiveConnectError(undefined);
    try {
      await switchLiveGame.mutateAsync({ gameId: game2.id });
    } catch (err) {
      setLiveConnectError(
        err instanceof Error ? err.message || t2("Failed to switch game") : t2("Failed to switch game"),
      );
    } finally {
      setLiveConnecting(false);
    }
  };
  return {
    liveStatus,
    liveState,
    liveMessage,
    liveConnecting,
    eventLogResetKey,
    timeFormat,
    connectPending: connectToLive.isPending,
    disconnectPending: disconnectFromLive.isPending,
    switchPending: switchLiveGame.isPending,
    handleConnectToLive,
    handleDisconnectFromLive,
    handleSwitchToThisGame,
  };
}
