import { useState } from "react";
import { useMcServerState, useMcStopServer, useMcRestartServer, useMcInstallPlugin, setupOpts } from "../../data/setup";
import { copyText } from "../launcher/system/runtime";
import { useMcServerStart } from "../minecraft/ServerStart";
import { useT } from "@hms/i18n/react";
import { useQueryClient } from "@tanstack/react-query";

export function useMinecraftControls({ game: game2, liveGame, showActionError }) {
  const t2 = useT();
  const qc = useQueryClient();
  const { data: mcState } = useMcServerState(game2.id);
  const mcStopServer = useMcStopServer();
  const mcRestartServer = useMcRestartServer();
  const mcInstallPlugin = useMcInstallPlugin();
  const [mcPluginUpdateMessage, setMcPluginUpdateMessage] = useState(null);
  const [mcPluginUpdateError, setMcPluginUpdateError] = useState(null);
  const serverStart = useMcServerStart({ onError: showActionError });
  const [showMcSetup, setShowMcSetup] = useState(false);
  const [showMcWizard, setShowMcWizard] = useState(false);
  const [bannerIpCopied, setBannerIpCopied] = useState(false);
  const updatePlugin = async (allowStopServer) => {
    if (!liveGame.modFileUrl) return;
    setMcPluginUpdateMessage(null);
    setMcPluginUpdateError(null);
    const waitForMcServerStopped = async () => {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const state = await qc.fetchQuery(setupOpts.mcServerState(liveGame.id));
        if (state.status === "stopped") return;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      throw new Error(t2("The server is still shutting down. Try the update again once it has stopped."));
    };
    try {
      const serverIsActive = mcState?.status === "running" || mcState?.status === "starting";
      if (serverIsActive) {
        const allowStop = allowStopServer();
        if (!allowStop) return;
        setMcPluginUpdateMessage(t2("Stopping your Minecraft server before updating..."));
        await mcStopServer.mutateAsync(liveGame.id);
        await waitForMcServerStopped();
      } else if (mcState?.status === "stopping") {
        setMcPluginUpdateMessage(t2("Waiting for your Minecraft server to finish stopping..."));
        await waitForMcServerStopped();
      }
      await mcInstallPlugin.mutateAsync({
        gameId: liveGame.id,
        url: liveGame.modFileUrl,
        version: liveGame.modVersion,
      });
      setMcPluginUpdateMessage(
        t2("Plugin updated to v{version}. Your server is still off.", { version: liveGame.modVersion ?? "" }),
      );
    } catch (err) {
      setMcPluginUpdateError(err instanceof Error ? err.message : t2("Plugin update failed"));
    }
  };
  const handleMcPluginUpdate = () =>
    updatePlugin(() =>
      window.confirm(
        t2("We need to close your Minecraft server before the plugin update can begin. Allow the app to stop it now?"),
      ),
    );
  const runMcPluginUpdate = () => updatePlugin(() => true);
  const copyServerIp = async () => {
    if (!(await copyText("localhost:25565"))) return;
    setBannerIpCopied(true);
    setTimeout(() => setBannerIpCopied(false), 2000);
  };
  const startServer = () => {
    serverStart.requestStart({ id: game2.id, name: game2.name });
  };
  const stopServer = () => {
    mcStopServer.mutate(game2.id, {
      onError: () => showActionError(t2("Failed to stop server")),
    });
  };
  const restartServer = () => {
    mcRestartServer.mutate(game2.id, {
      onError: () => showActionError(t2("Failed to restart server")),
    });
  };
  const openServerSetup = () => (mcState?.config ? setShowMcSetup(true) : setShowMcWizard(true));
  return {
    mcState,
    bannerIpCopied,
    copyServerIp,
    startServer,
    stopServer,
    restartServer,
    pluginUpdatePending: mcInstallPlugin.isPending || mcStopServer.isPending,
    mcPluginUpdateMessage,
    mcPluginUpdateError,
    handleMcPluginUpdate,
    runMcPluginUpdate,
    /** The update would stop the server first, so the caller should confirm before `runMcPluginUpdate`. */
    pluginUpdateNeedsStop: mcState?.status === "running" || mcState?.status === "starting",
    showMcSetup,
    showMcWizard,
    openServerSetup,
    closeMcSetup: () => setShowMcSetup(false),
    closeMcWizard: () => setShowMcWizard(false),
    serverStart,
  };
}
