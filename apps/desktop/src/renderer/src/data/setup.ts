import { useEffect } from "react";
import { unwrapIpc } from "@hms/query-client";
import { queryOptions, skipToken, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";

export const setupKeys = {
  all: ["setup"],
  robloxHeartbeat: (gameId) => [...setupKeys.all, "roblox", "heartbeat", gameId],
  webhookStatus: (gameId) => [...setupKeys.all, "webhook", "status", gameId],
  internalGameState: (gameId) => [...setupKeys.all, "internal-game", "state", gameId],
  smartAppControl: () => [...setupKeys.all, "smart-app-control"],
  mcRemote: {
    /** Get-or-create for one game: the game page, which shows the address. */
    link: (gameId) => [...setupKeys.all, "mc-remote", "link", gameId],
    /** Read only, never creates an address: the sidebar's connection state. */
    status: () => [...setupKeys.all, "mc-remote", "status"],
  },
  mc: {
    all: () => [...setupKeys.all, "mc"],
    serverState: (gameId) => [...setupKeys.mc.all(), "server-state", gameId],
    java: () => [...setupKeys.mc.all(), "java"],
    defaultLocation: (gameId) => [...setupKeys.mc.all(), "default-location", gameId],
    setupPlan: (gameId) => [...setupKeys.mc.all(), "setup-plan", gameId],
    setupProgress: (gameId) => [...setupKeys.mc.all(), "setup-progress", gameId],
  },
  game: {
    all: () => [...setupKeys.all, "game"],
    status: (gameId) => [...setupKeys.game.all(), "status", gameId],
    depLatest: (gameId) => [...setupKeys.game.all(), "dep-latest", gameId],
  },
  roblox: {
    all: () => [...setupKeys.all, "roblox"],
    linkCode: (gameId) => [...setupKeys.roblox.all(), "link-code", gameId],
  },
  mod: {
    all: () => [...setupKeys.all, "mod"],
    injection: (gameId) => [...setupKeys.mod.all(), "injection", gameId],
    sourceHash: (url) => [...setupKeys.mod.all(), "source-hash", url],
  },
};

export const setupOpts = {
  mcServerState: (gameId) =>
    queryOptions({
      queryKey: setupKeys.mc.serverState(gameId),
      queryFn: () => window.api.mcGetServerState(gameId).then(unwrapIpc),
    }),
  mcJava: () =>
    queryOptions({
      queryKey: setupKeys.mc.java(),
      queryFn: () => window.api.mcDetectJava().then(unwrapIpc),
    }),
  mcSetupPlan: (gameId) =>
    queryOptions({
      queryKey: setupKeys.mc.setupPlan(gameId),
      queryFn: () => window.api.mcGetSetupPlan(gameId).then(unwrapIpc),
      // Sizes and the Java probe barely move; refetch when the sheet reopens after a minute.
      staleTime: 60000,
    }),
  mcSetupProgress: (gameId) =>
    queryOptions({
      queryKey: setupKeys.mc.setupProgress(gameId),
      queryFn: () => window.api.mcGetSetupProgress(gameId).then(unwrapIpc),
      // Kept fresh by the MC_SETUP_PROGRESS push (useMcSetupProgress), not by polling.
      staleTime: Number.POSITIVE_INFINITY,
    }),
  mcDefaultLocation: (gameId, gameName) =>
    queryOptions({
      queryKey: setupKeys.mc.defaultLocation(gameId),
      queryFn: () => window.api.mcGetDefaultLocation(gameName).then(unwrapIpc),
      staleTime: 0,
    }),
  gameSetup: (gameId) =>
    queryOptions({
      queryKey: setupKeys.game.status(gameId),
      queryFn: () => window.api.checkGameSetup(gameId).then(unwrapIpc),
    }),
  gameDepLatest: (gameId) =>
    queryOptions({
      queryKey: setupKeys.game.depLatest(gameId),
      queryFn: () => window.api.fetchGameDependencyLatest(gameId).then(unwrapIpc),
      staleTime: 2 * 60 * 60000,
      retry: false,
    }),
  // A pure function of the URL, so it is computed once per URL for the app lifetime.
  sourceUrlHash: (url) =>
    queryOptions({
      queryKey: setupKeys.mod.sourceHash(url),
      queryFn: url ? () => window.api.hashSourceUrl(url) : skipToken,
      staleTime: Number.POSITIVE_INFINITY,
      gcTime: Number.POSITIVE_INFINITY,
    }),
  robloxLinkCode: (gameId) =>
    queryOptions({
      queryKey: setupKeys.roblox.linkCode(gameId),
      queryFn: () => window.api.getRobloxLinkCode(gameId).then(unwrapIpc),
    }),
  mcRemoteStatus: () =>
    queryOptions({
      queryKey: setupKeys.mcRemote.status(),
      queryFn: () => window.api.mcRemoteGetLink().then(unwrapIpc),
    }),
  robloxHeartbeat: (gameId) =>
    queryOptions({
      queryKey: setupKeys.robloxHeartbeat(gameId),
      queryFn: () => window.api.checkRobloxHeartbeat(gameId).then(unwrapIpc),
    }),
};

export const useMcServerState = (gameId) =>
  useQuery({ ...setupOpts.mcServerState(gameId), refetchInterval: 1000, refetchIntervalInBackground: false });
export const useMcServerStateCached = (gameId, enabled = true) =>
  useQuery({ ...setupOpts.mcServerState(gameId), enabled, staleTime: 5000 });
export const useMcDetectJava = () => useQuery(setupOpts.mcJava());
export const useMcDefaultLocation = (gameId, gameName) => useQuery(setupOpts.mcDefaultLocation(gameId, gameName));

export const useMcSetupNewServer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.mcSetupNewServer(input).then(unwrapIpc),
    onSuccess: (_data, { gameId }) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};

export const useMcPickServerDir = () =>
  useMutation({
    mutationFn: () => window.api.mcPickServerDir().then(unwrapIpc),
  });

export const useMcAcceptEula = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.mcAcceptEula(gameId).then(unwrapIpc),
    onSuccess: (_data, gameId) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};

export const useMcBrowseServer = () =>
  useMutation({
    mutationFn: (gameId) => window.api.mcBrowseServer(gameId).then(unwrapIpc),
  });

export const useMcStartServer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.mcStartServer(gameId).then(unwrapIpc),
    onSuccess: (_data, gameId) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};

export const useMcStopServer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.mcStopServer(gameId).then(unwrapIpc),
    onSuccess: (_data, gameId) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};

export const useMcRestartServer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.mcRestartServer(gameId).then(unwrapIpc),
    onSuccess: (_data, gameId) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};

export const useMcSendConsole = () =>
  useMutation({
    mutationFn: (input) => window.api.mcSendConsole(input).then(unwrapIpc),
  });

export const useMcInstallPlugin = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.mcInstallPlugin(input).then(unwrapIpc),
    onSuccess: (_data, { gameId }) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};

export const useMcReinstallPlugin = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.mcReinstallPlugin(input).then(unwrapIpc),
    onSuccess: (_data, { gameId }) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};

export const useMcUpdateConfig = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.mcUpdateConfig(input).then(unwrapIpc),
    onSuccess: (_data, { gameId }) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};

export const useMcRemoveServer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.mcRemoveServer(input).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.all() });
    },
  });
};

export const useMcSwitchServer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.mcSwitchServer(gameId).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.all() });
    },
  });
};

export const useMcSetupPlan = (gameId) => useQuery(setupOpts.mcSetupPlan(gameId));

export const useMcSetupProgress = (gameId) => {
  const qc = useQueryClient();
  useEffect(
    () =>
      window.api.onMcSetupProgress((progress) => {
        if (progress.gameId !== gameId) return;
        qc.setQueryData(setupKeys.mc.setupProgress(gameId), progress);
        if (progress.done) qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
      }),
    [qc, gameId],
  );
  return useQuery(setupOpts.mcSetupProgress(gameId));
};

export const useMcSetupV2 = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.mcSetupV2(input).then(unwrapIpc),
    onSuccess: (progress) => {
      qc.setQueryData(setupKeys.mc.setupProgress(progress.gameId), progress);
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(progress.gameId) });
    },
  });
};

export const useMcMigrateV2 = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.mcMigrateV2(gameId).then(unwrapIpc),
    onSuccess: (progress) => {
      qc.setQueryData(setupKeys.mc.setupProgress(progress.gameId), progress);
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(progress.gameId) });
    },
  });
};

export const useMcOpenServerFolder = () =>
  useMutation({
    mutationFn: (gameId) => window.api.mcOpenServerFolder(gameId).then(unwrapIpc),
  });

const useMcWorldAction = (call) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => call(gameId).then(unwrapIpc),
    onSuccess: (_data, gameId) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};
export const useMcBackupWorld = () => useMcWorldAction((gameId) => window.api.mcBackupWorld(gameId));
export const useMcResetWorld = () => useMcWorldAction((gameId) => window.api.mcResetWorld(gameId));
export const useMcReinstallMap = () => useMcWorldAction((gameId) => window.api.mcReinstallMap(gameId));

export const useMcDismissMapUpdate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.mcDismissMapUpdate(gameId).then(unwrapIpc),
    onSuccess: (_data, gameId) => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.serverState(gameId) });
    },
  });
};

export const useMcInstallJava = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.mcInstallJava().then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.mc.java() });
    },
  });
};

export const useGameSetupStatus = (gameId) => useQuery(setupOpts.gameSetup(gameId));
export const useSourceUrlHash = (url) => useQuery(setupOpts.sourceUrlHash(url ?? null)).data ?? null;

export const useSourceUrlHashState = (url) => {
  const query = useQuery(setupOpts.sourceUrlHash(url ?? null));
  return { hash: query.data ?? null, loading: query.isLoading };
};

export const useRescanGameSetup = (gameId) => {
  const qc = useQueryClient();
  return async () => {
    await window.api.rescanGameInstalls(gameId).catch(() => {});
    await qc.invalidateQueries({ queryKey: setupKeys.game.status(gameId) });
  };
};

export const useGameInstallDependencies = (gameId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.installGameDependencies(gameId).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.game.status(gameId) });
      qc.invalidateQueries({ queryKey: setupKeys.game.depLatest(gameId) });
    },
  });
};

export const useGameInstallMod = (gameId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.installGameMod(gameId).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.game.status(gameId) });
    },
  });
};

export const useGameUninstallMod = (gameId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.uninstallGameMod(gameId).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.game.status(gameId) });
    },
  });
};

export const useGameRecoverConflicts = (gameId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.recoverGameConflicts(gameId).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.game.status(gameId) });
      qc.invalidateQueries({ queryKey: setupKeys.game.depLatest(gameId) });
    },
  });
};

export const useGameCleanRepairMod = (gameId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.cleanRepairGameMod(gameId).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.game.status(gameId) });
    },
  });
};

export const useGameRebuildIl2cppInterop = (gameId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.rebuildIl2cppInterop(gameId).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.game.status(gameId) });
    },
  });
};

export const useGameLaunch = (gameId) =>
  useMutation({
    mutationFn: () => window.api.launchGame(gameId).then(unwrapIpc),
  });

export const useGameOpenFolder = (gameId) =>
  useMutation({
    mutationFn: () => window.api.openGameFolder(gameId).then(unwrapIpc),
  });

export const useSetGameInstallDir = (gameId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (detectedPath) => window.api.setGameInstallDir(gameId, detectedPath).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: setupKeys.game.status(gameId) });
    },
  });
};

export const useGameDependencyUpdate = (gameId, status) => {
  const latestQ = useQuery({
    ...setupOpts.gameDepLatest(gameId),
    enabled: !!status?.hasDependencies && !status.dependency?.baselineRequired && !status.dependency?.needsRepair,
  });
  const installed = status?.dependency?.installedReleaseId ?? null;
  const latest = latestQ.data?.releaseId ?? null;
  const updateAvailable = !!status?.hasDependencies && !!installed && !!latest && installed !== latest;
  return {
    updateAvailable,
    baselineRequired: status?.dependency?.baselineRequired ?? false,
    needsRepair: status?.dependency?.needsRepair ?? false,
    installedReleaseId: installed,
    latestReleaseId: latest,
    latestDisplayVersion: latestQ.data?.displayVersion ?? null,
  };
};

export const useRobloxLinkCode = (gameId, enabled = true) =>
  useQuery({
    ...setupOpts.robloxLinkCode(gameId),
    enabled,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && status !== "verified" ? 3000 : false;
    },
  });

export const useRobloxHeartbeat = (gameId, enabled = true) =>
  useQuery({
    ...setupOpts.robloxHeartbeat(gameId),
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    enabled,
  });

export const useMcRemoteLink = (gameId) =>
  useQuery({
    queryKey: setupKeys.mcRemote.link(gameId),
    queryFn: () => window.api.mcRemoteEnsureLink(gameId).then(unwrapIpc),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

export const useResetMcRemoteLink = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.mcRemoteResetLink(gameId).then(unwrapIpc),
    onSuccess: (data, gameId) => {
      qc.setQueryData(setupKeys.mcRemote.link(gameId), data);
      qc.invalidateQueries({ queryKey: setupKeys.mcRemote.status() });
    },
  });
};

export const useResetRobloxLinkCode = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.resetRobloxLinkCode(gameId).then(unwrapIpc),
    onSuccess: (data, gameId) => {
      qc.setQueryData(setupKeys.roblox.linkCode(gameId), data);
      qc.invalidateQueries({ queryKey: setupKeys.roblox.linkCode(gameId) });
      qc.invalidateQueries({ queryKey: setupKeys.robloxHeartbeat(gameId) });
    },
  });
};

export const useWebhookStatus = (gameId) =>
  useQuery({
    queryKey: setupKeys.webhookStatus(gameId),
    queryFn: skipToken,
  });

export const useInternalGameState = (gameId) =>
  useQuery({
    queryKey: setupKeys.internalGameState(gameId),
    queryFn: skipToken,
    // Only pushed by the main process (window opened/loaded/closed): keep it while no page shows it.
    gcTime: Number.POSITIVE_INFINITY,
  });

export const useSmartAppControl = (enabled) =>
  useQuery({
    queryKey: setupKeys.smartAppControl(),
    queryFn: () => window.api.getSmartAppControl().then(unwrapIpc),
    enabled,
    staleTime: 60000,
  });

export const useInjectionState = (gameId, enabled) =>
  useQuery({
    queryKey: setupKeys.mod.injection(gameId),
    queryFn: () => window.api.getInjectionState(gameId).then(unwrapIpc),
    enabled,
    refetchInterval: enabled ? 15000 : false,
    staleTime: 10000,
  });
