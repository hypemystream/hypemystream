import { useState, useRef, useEffect } from "react";
import { capabilitiesForEngine, gtaProfileForGame } from "../../../../shared/game-connection-types";
import { useGameLaunch, useGameSetupStatus } from "../../data/setup";
import { getAntiCheatForStore, getAntiCheat, LaunchConfirmModal } from "./LaunchConfirmModal";
import { useT } from "@hms/i18n/react";
import { IpcError } from "@hms/query-client";

function useLaunchController(game2, isConnected, onError, antiCheat) {
  const t2 = useT();
  const launch = useGameLaunch(game2.id);
  const [awaitingConnect, setAwaitingConnect] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const awaitTimer = useRef(null);
  useEffect(() => {
    if (isConnected && awaitingConnect) setAwaitingConnect(false);
  }, [isConnected, awaitingConnect]);
  useEffect(
    () => () => {
      if (awaitTimer.current) clearTimeout(awaitTimer.current);
    },
    [],
  );
  const fire = () => {
    launch.mutate(undefined, {
      onSuccess: () => {
        setAwaitingConnect(true);
        if (awaitTimer.current) clearTimeout(awaitTimer.current);
        awaitTimer.current = setTimeout(() => setAwaitingConnect(false), 90000);
      },
      onError: (err) =>
        onError(
          // Xbox app (Game Pass) installs can't be launched by us — translate the guidance here
          // (the main process has no i18n; only the code crosses the IPC boundary reliably).
          // Anti-cheat games get their own copy that must NOT point at the Xbox app: launching
          // there starts the anti-cheat next to our injected files.
          err instanceof IpcError && err.code === "XBOX_ANTICHEAT_UNSUPPORTED"
            ? t2(
                "The Game Pass version of {name} is protected by anti-cheat and isn't supported yet. Use the Steam version to play with mods.",
                { name: game2.name },
              )
            : err instanceof IpcError && err.code === "XBOX_LAUNCH_UNSUPPORTED"
              ? t2(
                  "{name} is installed through the Xbox app. Start it from the Xbox app — we'll connect automatically once it's running.",
                  { name: game2.name },
                )
              : err instanceof IpcError && err.code === "EPIC_ANTICHEAT_UNSUPPORTED"
                ? t2(
                    "The Epic Games version of {name} is protected by anti-cheat and isn't supported yet. Use the Steam version to play with mods.",
                    { name: game2.name },
                  )
                : err instanceof IpcError && err.code === "EPIC_LAUNCH_UNSUPPORTED"
                  ? t2(
                      "{name} is installed through the Epic Games Launcher. Start it from there — we'll connect automatically once it's running.",
                      { name: game2.name },
                    )
                  : err instanceof Error
                    ? err.message
                    : t2("Couldn't launch {name} — try again.", { name: game2.name }),
        ),
    });
  };
  const requestLaunch = () => {
    if (antiCheat) setConfirmOpen(true);
    else fire();
  };
  const confirmLaunch = () => {
    setConfirmOpen(false);
    fire();
  };
  return {
    isPending: launch.isPending,
    awaitingConnect,
    requestLaunch,
    confirmOpen,
    confirmLaunch,
    cancelConfirm: () => setConfirmOpen(false),
  };
}
function isLaunchReady(engine, status) {
  const caps = capabilitiesForEngine(engine);
  if (!caps?.installMod) return true;
  const needsRuntime = !!caps.installRuntime;
  const installPath = status?.installPath ?? null;
  const modInstalled = !!status?.hasMod && !!status?.modSourceHash;
  const runtimeBlocked = !!status?.dependency?.baselineRequired || !!status?.dependency?.needsRepair;
  return !!installPath && (!needsRuntime || (!!status?.hasDependencies && !runtimeBlocked)) && modInstalled;
}

export function useLaunchStatus(game2, isConnected, onError) {
  const t2 = useT();
  const { data: status } = useGameSetupStatus(game2.id);
  const store = status?.installSource === "xbox" ? "xbox" : status?.installSource === "epic" ? "epic" : "steam";
  const storeAntiCheat = getAntiCheatForStore(game2, store);
  const antiCheat = storeAntiCheat ?? (gtaProfileForGame(game2) === "gta-v" ? getAntiCheat(game2) : null);
  const ctrl = useLaunchController(game2, isConnected, onError, antiCheat);
  const needsInstall = !!capabilitiesForEngine(game2.engine)?.installMod;
  const needsRuntime = !!capabilitiesForEngine(game2.engine)?.installRuntime;
  const isGtaV = gtaProfileForGame(game2) === "gta-v";
  const installPath = status?.installPath ?? null;
  const modInstalled = !!status?.hasMod && !!status?.modSourceHash;
  const ready = isLaunchReady(game2.engine, status);
  const disabledReason = !needsInstall
    ? null
    : !installPath
      ? t2("Install {name} first", { name: game2.name })
      : status?.dependency?.baselineRequired
        ? isGtaV
          ? t2("Update GTA Runtime before launching")
          : t2("Finish mod loader setup before launching")
        : status?.dependency?.needsRepair
          ? isGtaV
            ? t2("Repair GTA Runtime before launching")
            : t2(
                "Your mod loader is missing or was turned off — a game update may have reset it. Repairing reinstalls it.",
              )
          : needsRuntime && !status?.hasDependencies
            ? t2("Run setup — the mod loader isn't installed yet")
            : !modInstalled
              ? t2("Run setup — the mod isn't installed yet")
              : null;
  return {
    ready,
    disabledReason,
    antiCheat,
    store,
    ctrl,
    isPending: ctrl.isPending,
    awaitingConnect: ctrl.awaitingConnect,
    requestLaunch: ctrl.requestLaunch,
    confirmModal:
      ctrl.confirmOpen && antiCheat ? (
        <LaunchConfirmModal
          game={game2}
          antiCheat={antiCheat}
          store={store}
          onConfirm={ctrl.confirmLaunch}
          onCancel={ctrl.cancelConfirm}
        />
      ) : null,
  };
}
