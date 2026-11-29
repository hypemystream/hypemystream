import { useState, useCallback, useEffect } from "react";
import { isMcPluginUpdateAvailable } from "../../../../../shared/update-check";
import { useFeatureFlag } from "../../../data/feature-flags";
import { MinecraftReadinessV2 } from "../../minecraft/quiet/McReadiness";
import { McRemoteReadiness } from "../../minecraft/quiet/McRemoteReadiness";
import { useMcLocalServer } from "../../minecraft/quiet/useMcLocalServer";
import { useLaunchStatus } from "../../setup/LaunchStatusPill";
import { shouldRenderGenericStatusStrip, useStatusStripController } from "../../setup/StatusStrip";
import { useLiveGame } from "../LiveGameContext";
import { QlIcon } from "../icons";
import { QgIcon, PlayGlyph } from "./QgIcons";
import { QgPopover, QgMenuHead, QgMenuItem, QgMenuRule, QgConfirm } from "./QgPopover";
import { useAnchoredMenu, StepIconButton, ReadinessView, BodyPortal } from "./readiness-view";
import { useT } from "@hms/i18n/react";

export function GameReadiness({ ctl }) {
  const { isMinecraft, isRemoteMinecraft: isRemoteMinecraft2, isRoblox } = ctl.engine;
  if (isRemoteMinecraft2) return <RemoteMinecraftReadiness ctl={ctl} />;
  if (isMinecraft) return <MinecraftReadiness ctl={ctl} />;
  if (isRoblox) return <RobloxReadiness ctl={ctl} />;
  if (shouldRenderGenericStatusStrip(ctl.page.liveGame.engine)) return <StripReadiness ctl={ctl} />;
  if (ctl.connection.caps?.launch) return <LaunchOnlyReadiness ctl={ctl} />;
  return <PlainReadiness ctl={ctl} />;
}

function useLiveSteps(ctl) {
  const t2 = useT();
  const lg = useLiveGame();
  const { live } = lg;
  const { game: game2 } = ctl.page;
  const unrouted = live.state !== "disconnected" && !lg.isRouted;
  const isThis = lg.liveGame?.id === game2.id && !unrouted;
  const picked = t2("Picked for LIVE");
  const pick = t2("Pick for LIVE");
  if (isThis) {
    return [
      {
        key: "live-game",
        state: "done",
        title: picked,
        detail:
          live.state === "disconnected"
            ? t2("Gifts fire here when you go LIVE")
            : t2("Gifts fire here while you're LIVE"),
      },
    ];
  }
  if (lg.isSwitching) return [{ key: "live-game", state: "busy", title: pick, detail: t2("Switching...") }];
  return [
    {
      key: "live-game",
      state: lg.switchError ? "bad" : unrouted ? "warn" : "next",
      title: pick,
      detail: lg.switchError
        ? t2("Failed to switch game")
        : unrouted
          ? t2("Not picked: gifts won't go anywhere")
          : lg.liveGame
            ? t2("Gifts go to {game}", { game: lg.liveGame.name })
            : t2("No live game yet"),
    },
  ];
}
function modOutdatedStep(ctl, t2) {
  if (ctl.modAuth.modAuthState !== "mod_outdated") return null;
  return {
    key: "mod-outdated",
    state: "warn",
    title: t2("Mod out of date"),
    detail: t2("This game needs signed commands, and the installed mod predates them."),
  };
}
function StripReadiness({ ctl }) {
  const t2 = useT();
  const { liveGame } = ctl.page;
  const { isConnected, caps } = ctl.connection;
  const strip = useStatusStripController(liveGame);
  const launch = useLaunchStatus(liveGame, isConnected, ctl.errors.showActionError);
  const liveSteps = useLiveSteps(ctl);
  const menu = useAnchoredMenu();
  const { state: state2 } = strip;
  const comingSoon = !liveGame.modFileUrl && ctl.injection.setupStatus?.hasMod === false;
  const name2 = liveGame.name;
  const cog = strip.showCog ? (
    <StepIconButton
      label={t2("Manage {name} mod", { name: name2 })}
      onClick={menu.toggle}
      buttonRef={menu.ref}
      expanded={menu.open}
    >
      <QgIcon name="gear" size={16} />
    </StepIconButton>
  ) : null;
  const runWizard = {
    label: t2("Run setup wizard"),
    tone: "secondary",
    lead: "wand",
    onClick: () => strip.openWizard(1),
  };
  let mod2;
  if (state2.kind === "loading") {
    mod2 = {
      key: "mod",
      state: "busy",
      title: t2("Checking your game setup"),
      detail: t2("Looking for {name} and the mod…", { name: name2 }),
      cta: { ...runWizard, lead: "spin" },
    };
  } else if (strip.setupError && !strip.status) {
    mod2 = {
      key: "mod",
      state: "bad",
      title: t2("Couldn't check your setup"),
      detail: t2("The check didn't answer. The wizard can still find your game."),
      cta: runWizard,
    };
  } else if (state2.kind === "setup" && comingSoon) {
    mod2 = {
      key: "mod",
      state: "warn",
      title: t2("Mod coming soon"),
      detail: t2("The mod for this game is not out yet. Your gift events are saved."),
      cta: { label: t2("Install & Set Up"), disabled: true },
    };
  } else if (state2.kind === "setup") {
    mod2 = {
      key: "mod",
      state: "next",
      title: t2("Install the mod"),
      detail: t2("Not installed yet"),
      cta: { label: t2("Install & Set Up"), onClick: () => strip.openWizard(1) },
    };
  } else if (state2.kind === "conflict") {
    mod2 = {
      key: "mod",
      state: "warn",
      title: t2("Mod conflict"),
      detail: t2("Another mod is using the same files. Your files are safe."),
      extra: cog,
      cta: { label: t2("Review mod conflict"), tone: "warn", onClick: strip.openConflictRecovery },
    };
  } else if (state2.kind === "tooling-update") {
    mod2 = {
      key: "mod",
      state: "warn",
      title:
        state2.reason === "repair"
          ? strip.isGtaV
            ? t2("GTA Runtime needs repair")
            : t2("Mod loader needs repair")
          : state2.reason === "baseline" && strip.isGtaV
            ? t2("GTA Runtime update required")
            : strip.isGtaV
              ? t2("GTA Runtime out of date")
              : t2("Mod loader out of date"),
      // GTA V names its loader "GTA Runtime" everywhere (button, launch reason), so its details say so too.
      detail:
        state2.reason === "repair"
          ? strip.isGtaV
            ? t2("ScriptHookV and the ASI Loader must both be present and match the last installed package.")
            : t2(
                "Your mod loader is missing or was turned off — a game update may have reset it. Repairing reinstalls it.",
              )
          : state2.reason === "baseline"
            ? strip.isGtaV
              ? t2(
                  "Your GTA Runtime was installed before version tracking was added. Update it once so HypeMyStream can keep ScriptHookV and the ASI Loader current.",
                )
              : t2("Finish mod loader setup before launching")
            : t2("A newer version is ready"),
      extra: cog,
      cta: {
        label: strip.isGtaV ? t2("Update GTA Runtime") : t2("Update mod loader"),
        onClick: () => strip.openWizard(2),
      },
    };
  } else if (state2.kind === "update") {
    mod2 = {
      key: "mod",
      state: "warn",
      title: t2("Update available"),
      // "vA → vB" when the installed version is known (gap G3); otherwise just the version that's out.
      detail: strip.status?.modVersion
        ? state2.subtitle
        : t2("v{version} is ready", { version: liveGame.modVersion ?? "?" }),
      extra: cog,
      cta: { label: t2("Update mod"), onClick: () => strip.openWizard(3) },
    };
  } else if (state2.kind === "il2cpp-repair") {
    mod2 = {
      key: "mod",
      state: "warn",
      title: t2("Game updated"),
      detail: t2("Reinstall the mod. Its first start after a game update is slow."),
      extra: cog,
      cta: { label: t2("Update mod"), onClick: strip.openIl2cppRepair },
    };
  } else if (ctl.modAuth.modAuthState === "mod_outdated") {
    mod2 = {
      key: "mod",
      state: "warn",
      title: t2("Mod out of date"),
      detail: t2("This game needs signed commands, and the installed mod predates them."),
      extra: cog,
      cta: { label: t2("Update mod"), onClick: () => strip.openWizard(3) },
    };
  } else {
    mod2 = {
      key: "mod",
      state: "done",
      title: t2("Mod installed"),
      detail: t2("v{version} · latest", { version: state2.modVersion }),
      extra: cog,
    };
  }
  const modAllowsLaunch =
    state2.kind === "update" ||
    (state2.kind === "tooling-update" && state2.reason === "upstream") ||
    (state2.kind === "ready" && ctl.modAuth.modAuthState === "mod_outdated");
  const modBlocksLaunch = state2.kind === "conflict" || state2.kind === "il2cpp-repair";
  const sideLaunch = (cta) =>
    modAllowsLaunch ? (
      <button
        type="button"
        className="ql-btn ql-btn-secondary ql-btn-xs"
        onClick={cta.onClick}
        disabled={cta.disabled}
        title={cta.title ?? cta.label}
        aria-label={cta.label}
      >
        {cta.lead === "spin" ? (
          <span className="qg-spin" aria-hidden="true" />
        ) : cta.lead === "restart" ? (
          <QgIcon name="restart" size={13} />
        ) : (
          <PlayGlyph size={11} />
        )}
        {cta.lead === "spin" ? t2("Launching…") : cta.lead === "restart" ? t2("Relaunch") : t2("Launch")}
      </button>
    ) : undefined;
  let conn;
  const connTitle = t2("Game connected");
  if (isConnected) {
    conn = { key: "conn", state: "done", title: connTitle, detail: t2("Running · mod connected") };
  } else if (ctl.injection.injectionFixable) {
    conn = {
      key: "conn",
      state: "bad",
      title: t2("Mod not loading"),
      detail: t2("The mod is installed but isn't loading — get help fixing it"),
      cta: { label: t2("Fix it"), lead: "wrench", onClick: ctl.injection.openInjectionModal },
    };
  } else if (!caps?.launch) {
    conn = { key: "conn", state: "next", title: connTitle, detail: t2("Launch your game to connect") };
  } else if (launch.isPending) {
    const cta = { label: t2("Launching…"), lead: "spin", disabled: true };
    conn = {
      key: "conn",
      state: "busy",
      title: connTitle,
      detail: t2("Starting {name}…", { name: name2 }),
      extra: sideLaunch(cta),
      cta,
    };
  } else if (launch.awaitingConnect) {
    const cta = {
      label: t2("Relaunch {name}", { name: name2 }),
      tone: "secondary",
      lead: "restart",
      onClick: launch.requestLaunch,
      title: t2("Waiting for {name} to connect — click to relaunch", { name: name2 }),
    };
    conn = {
      key: "conn",
      state: "busy",
      title: connTitle,
      detail: t2("Waiting for {name} to connect · up to 90 s", { name: name2 }),
      extra: sideLaunch(cta),
      cta,
    };
  } else if (launch.ready && modBlocksLaunch) {
    conn = {
      key: "conn",
      state: "todo",
      title: connTitle,
      detail: state2.kind === "conflict" ? t2("Waiting for setup") : t2("After the mod update"),
    };
  } else if (launch.ready) {
    const cta = { label: t2("Launch {name}", { name: name2 }), lead: "play", onClick: launch.requestLaunch };
    conn = {
      key: "conn",
      state: "next",
      title: connTitle,
      detail: t2("Waiting for you to launch it"),
      extra: sideLaunch(cta),
      cta,
    };
  } else {
    conn = {
      key: "conn",
      state: "todo",
      title: connTitle,
      detail: launch.disabledReason ?? t2("Launch after installing"),
      cta: {
        label: t2("Launch {name}", { name: name2 }),
        lead: "play",
        disabled: true,
        title: launch.disabledReason ?? undefined,
      },
    };
  }
  const closeAnd = (fn) => () => {
    menu.close();
    fn();
  };
  return (
    <ReadinessView steps={[mod2, conn, ...liveSteps]}>
      {menu.open && menu.ref.current && (
        <QgPopover anchor={menu.ref.current} onClose={menu.close} label={t2("Manage {name} mod", { name: name2 })}>
          <QgMenuHead>
            {state2.kind === "ready" ? t2("Mod v{version}", { version: state2.modVersion }) : t2("Mod")}
          </QgMenuHead>
          <QgMenuItem
            icon="folder"
            onClick={closeAnd(strip.openFolder)}
            disabled={!strip.installPath || strip.openFolderPending}
          >
            {t2("Open game folder")}
          </QgMenuItem>
          <QgMenuItem icon="pin" onClick={closeAnd(strip.changeFolder)} disabled={strip.changeFolderPending}>
            {t2("Change game folder")}
          </QgMenuItem>
          <QgMenuItem icon="restart" onClick={closeAnd(() => strip.openWizard(3))}>
            {t2("Reinstall mod")}
          </QgMenuItem>
          {strip.canDeepClean && (
            <QgMenuItem icon="broom" onClick={closeAnd(strip.openCleanRepair)} disabled={!strip.installPath}>
              {t2("Clean & repair mod")}
            </QgMenuItem>
          )}
          <QgMenuItem icon="wand" onClick={closeAnd(() => strip.openWizard(1))}>
            {t2("Run setup wizard")}
          </QgMenuItem>
          <QgMenuRule />
          <QgMenuItem
            icon="trash"
            danger
            onClick={closeAnd(strip.openUninstall)}
            disabled={!strip.installPath}
            note={t2("Saves are safe")}
          >
            {t2("Uninstall mod")}
          </QgMenuItem>
        </QgPopover>
      )}
      <BodyPortal>
        {strip.modals}
        {launch.confirmModal}
      </BodyPortal>
    </ReadinessView>
  );
}
function LaunchOnlyReadiness({ ctl }) {
  const t2 = useT();
  const { liveGame } = ctl.page;
  const { isConnected } = ctl.connection;
  const launch = useLaunchStatus(liveGame, isConnected, ctl.errors.showActionError);
  const liveSteps = useLiveSteps(ctl);
  const name2 = liveGame.name;
  const title = t2("Game window");
  const win = isConnected
    ? { key: "window", state: "done", title, detail: t2("Game window open") }
    : launch.isPending
      ? {
          key: "window",
          state: "busy",
          title,
          detail: t2("Starting {name}…", { name: name2 }),
          cta: { label: t2("Launching…"), lead: "spin", disabled: true },
        }
      : launch.awaitingConnect
        ? {
            key: "window",
            state: "busy",
            title,
            detail: t2("Waiting for {name} to connect · up to 90 s", { name: name2 }),
            cta: {
              label: t2("Relaunch {name}", { name: name2 }),
              tone: "secondary",
              lead: "restart",
              onClick: launch.requestLaunch,
            },
          }
        : {
            key: "window",
            state: "next",
            title,
            detail: t2("Opens {name} in its own window", { name: name2 }),
            cta: {
              label: t2("Launch {name}", { name: name2 }),
              lead: "play",
              onClick: launch.requestLaunch,
              disabled: !launch.ready,
              title: launch.disabledReason ?? undefined,
            },
          };
  const outdated = modOutdatedStep(ctl, t2);
  return (
    <ReadinessView steps={[win, ...(outdated ? [outdated] : []), ...liveSteps]}>
      <BodyPortal>{launch.confirmModal}</BodyPortal>
    </ReadinessView>
  );
}
function PlainReadiness({ ctl }) {
  const t2 = useT();
  const { isKeyboard, isHttpWebhook } = ctl.engine;
  const { isConnected } = ctl.connection;
  const liveSteps = useLiveSteps(ctl);
  const first = isKeyboard
    ? { key: "kbd", state: "done", title: t2("No mod needed"), detail: t2("Keys go to the focused game window") }
    : isHttpWebhook
      ? isConnected
        ? { key: "hook", state: "done", title: t2("Game server"), detail: t2("Your game's server answers") }
        : { key: "hook", state: "next", title: t2("Game server"), detail: t2("Waiting for your game's server") }
      : isConnected
        ? { key: "conn", state: "done", title: t2("Game connected"), detail: t2("Running · mod connected") }
        : { key: "conn", state: "next", title: t2("Game connected"), detail: t2("Launch your game to connect") };
  const outdated = modOutdatedStep(ctl, t2);
  return <ReadinessView steps={[first, ...(outdated ? [outdated] : []), ...liveSteps]} />;
}
function RobloxReadiness({ ctl }) {
  const t2 = useT();
  const { isConnected } = ctl.connection;
  const liveSteps = useLiveSteps(ctl);
  const {
    robloxCode,
    robloxStatus,
    robloxLinkedName,
    robloxGameUrl,
    robloxCodeCopied,
    robloxCooldown,
    resetPending,
    copyRobloxCode,
    resetRobloxCode,
    generateRobloxCode,
    openRobloxGame,
  } = ctl.roblox;
  const linkTitle = t2("Link your Roblox account");
  const link =
    robloxStatus === "verified" && robloxLinkedName
      ? {
          key: "link",
          state: "done",
          title: t2("Account Linked"),
          detail: t2("{name} on Roblox", { name: robloxLinkedName }),
        }
      : robloxCode
        ? {
            key: "link",
            state: "next",
            title: linkTitle,
            detail: t2("Enter this code in the Roblox game to link your account"),
            sub: (
              <span className="qg-code">
                <span className="qg-code-v">{robloxCode}</span>
                <button
                  type="button"
                  onClick={copyRobloxCode}
                  aria-label={robloxCodeCopied ? t2("Copied!") : t2("Copy code")}
                  title={robloxCodeCopied ? t2("Copied!") : t2("Copy code")}
                >
                  {robloxCodeCopied ? <QlIcon name="check" size={15} /> : <QgIcon name="copy" size={15} />}
                </button>
                <button
                  type="button"
                  onClick={resetRobloxCode}
                  disabled={resetPending || robloxCooldown}
                  aria-label={t2("Reset code")}
                  title={robloxCooldown ? t2("Please wait before resetting") : t2("Reset code")}
                >
                  <QgIcon name="restart" size={15} />
                </button>
              </span>
            ),
          }
        : {
            key: "link",
            state: "next",
            title: linkTitle,
            detail: t2("Generate a code to link your Roblox account"),
            sub: (
              <button
                type="button"
                className="ql-btn ql-btn-secondary ql-btn-xs"
                onClick={generateRobloxCode}
                disabled={resetPending}
              >
                <QgIcon name="keyboard" size={15} />
                {resetPending ? t2("Generating...") : t2("Generate Code")}
              </button>
            ),
          };
  const join = robloxGameUrl ? { label: t2("Join Game"), lead: "play", onClick: openRobloxGame } : undefined;
  const conn = isConnected
    ? {
        key: "conn",
        state: "done",
        title: t2("Game connected"),
        detail: t2("In game · heartbeat OK"),
        extra: join ? (
          <button type="button" className="ql-btn ql-btn-secondary ql-btn-xs" onClick={openRobloxGame}>
            <PlayGlyph size={11} />
            {t2("Join Game")}
          </button>
        ) : undefined,
      }
    : {
        key: "conn",
        // Blocked on the link until it's done; after that, joining is the current step (and owns the Join button).
        state: link.state === "done" ? "next" : "todo",
        title: t2("Game connected"),
        detail: t2("Join the game to connect"),
        cta: join,
      };
  const linkWithJoin = link.state === "done" || !join ? link : { ...link, cta: join };
  const outdated = modOutdatedStep(ctl, t2);
  return <ReadinessView steps={[linkWithJoin, conn, ...(outdated ? [outdated] : []), ...liveSteps]} />;
}
function RemoteMinecraftReadiness({ ctl }) {
  const t2 = useT();
  const liveSteps = useLiveSteps(ctl);
  const on2 = useFeatureFlag("minecraft.remote-minigames");
  if (!on2) {
    return (
      <ReadinessView
        steps={[
          {
            key: "unavailable",
            state: "warn",
            title: t2("Not available yet"),
            detail: t2("This game isn't open yet."),
          },
        ]}
      />
    );
  }
  return (
    <McRemoteReadiness
      gameId={ctl.page.liveGame.id}
      isLive={ctl.live.liveState === "connected"}
      liveSteps={liveSteps}
    />
  );
}
const PLUGIN_ANSWER_GRACE_MS = 20000;
function MinecraftReadiness({ ctl }) {
  const v2 = useFeatureFlag("minecraft.local-server-v2");
  return v2 ? <MinecraftReadinessQuiet ctl={ctl} /> : <MinecraftReadinessLegacy ctl={ctl} />;
}
function MinecraftReadinessQuiet({ ctl }) {
  const t2 = useT();
  const { liveGame } = ctl.page;
  const liveSteps = useLiveSteps(ctl);
  const server = useMcLocalServer(liveGame, { onError: ctl.errors.showActionError });
  const { pluginUpdatePending, runMcPluginUpdate, pluginUpdateNeedsStop } = ctl.minecraft;
  const [confirmStop, setConfirmStop] = useState(false);
  const config = server.config;
  const updatable =
    !!config &&
    config.stack === "v2" &&
    config.pluginInstalled &&
    !!liveGame.modFileUrl &&
    isMcPluginUpdateAvailable(config.pluginVersion, liveGame.modVersion ?? null);
  return (
    <>
      <MinecraftReadinessV2
        game={liveGame}
        server={server}
        liveSteps={liveSteps}
        pluginUpdate={
          updatable
            ? {
                version: liveGame.modVersion ?? "",
                pending: pluginUpdatePending,
                onUpdate: () => (pluginUpdateNeedsStop ? setConfirmStop(true) : void runMcPluginUpdate()),
              }
            : null
        }
      />
      {confirmStop && (
        <QgConfirm
          title={t2("Stop your server?")}
          body={t2(
            "We need to close your Minecraft server before the plugin update can begin. Allow the app to stop it now?",
          )}
          confirmLabel={t2("Stop and update")}
          onConfirm={() => {
            setConfirmStop(false);
            void runMcPluginUpdate();
          }}
          onCancel={() => setConfirmStop(false)}
        />
      )}
    </>
  );
}
function MinecraftReadinessLegacy({ ctl }) {
  const t2 = useT();
  const { liveGame } = ctl.page;
  const { isConnected } = ctl.connection;
  const liveSteps = useLiveSteps(ctl);
  const {
    mcState,
    bannerIpCopied,
    copyServerIp,
    startServer,
    stopServer,
    restartServer,
    pluginUpdatePending,
    mcPluginUpdateMessage,
    mcPluginUpdateError,
    runMcPluginUpdate,
    pluginUpdateNeedsStop,
    openServerSetup,
  } = ctl.minecraft;
  const config = mcState?.config ?? null;
  const status = mcState?.status ?? "stopped";
  const running2 = status === "running";
  const [confirmStop, setConfirmStop] = useState(false);
  const cancelStop = useCallback(() => setConfirmStop(false), []);
  const requestPluginUpdate = () => {
    if (pluginUpdateNeedsStop) setConfirmStop(true);
    else void runMcPluginUpdate();
  };
  const [pluginOverdue, setPluginOverdue] = useState(false);
  useEffect(() => {
    setPluginOverdue(false);
    if (!running2 || isConnected) return;
    const id = setTimeout(() => setPluginOverdue(true), PLUGIN_ANSWER_GRACE_MS);
    return () => clearTimeout(id);
  }, [running2, isConnected]);
  const cog = config ? (
    <StepIconButton label={t2("Server Control")} onClick={openServerSetup}>
      <QgIcon name="gear" size={16} />
    </StepIconButton>
  ) : null;
  let plugin;
  if (!config) {
    plugin = {
      key: "plugin",
      state: "next",
      title: t2("Set up a server"),
      detail: t2("Create a new server, or use one you already have"),
      cta: { label: t2("Server Setup"), lead: "wand", onClick: openServerSetup },
    };
  } else if (!config.pluginInstalled) {
    plugin = {
      key: "plugin",
      state: "warn",
      title: t2("Plugin not installed"),
      detail: t2("Your server runs without the HypeMyStream plugin"),
      extra: cog,
      cta: { label: t2("Install the plugin"), onClick: openServerSetup },
    };
  } else {
    const updatable =
      !!liveGame.modFileUrl && isMcPluginUpdateAvailable(config.pluginVersion, liveGame.modVersion ?? null);
    plugin = {
      key: "plugin",
      state: mcPluginUpdateError ? "warn" : "done",
      title: t2("Plugin v{version}", { version: config.pluginVersion ?? "?" }),
      detail: mcPluginUpdateError ? (
        <span className="qg-err">{t2("Update failed: {message}", { message: mcPluginUpdateError })}</span>
      ) : updatable ? (
        <button
          type="button"
          className="qg-link"
          onClick={requestPluginUpdate}
          disabled={pluginUpdatePending}
          title={t2("Update plugin to v{version}", { version: liveGame.modVersion ?? "" })}
        >
          {pluginUpdatePending
            ? t2("Updating plugin...")
            : t2("Update available (v{version})", { version: liveGame.modVersion ?? "" })}
        </button>
      ) : (
        t2("Latest")
      ),
      extra: cog,
    };
  }
  const steps = [plugin];
  if (config) {
    const probed = config.pluginInstalled;
    const external = probed && isConnected && (status === "stopped" || status === "error");
    const silent = probed && running2 && !isConnected;
    const serverState = external
      ? "done"
      : silent
        ? pluginOverdue
          ? "warn"
          : "busy"
        : status === "running"
          ? "done"
          : status === "error"
            ? "bad"
            : status === "stopped"
              ? "next"
              : "busy";
    const serverDetail = external
      ? `localhost:25565 · ${t2("Running outside the app")}`
      : silent
        ? pluginOverdue
          ? t2("The server is up but the plugin isn't answering. Server Control has the console.")
          : t2("Waiting for the HypeMyStream plugin to answer")
        : "localhost:25565";
    const serverCta = external
      ? undefined
      : silent
        ? pluginOverdue
          ? { label: t2("Restart server"), tone: "warn", lead: "restart", onClick: restartServer }
          : { label: t2("Connecting..."), lead: "spin", disabled: true }
        : status === "stopped" || status === "error"
          ? { label: t2("Start server"), lead: "play", onClick: startServer }
          : status === "starting"
            ? { label: t2("Starting server…"), lead: "spin", disabled: true }
            : undefined;
    steps.push({
      key: "server",
      state: serverState,
      title: (
        <>
          {t2("Server")}
          <span className={`qg-mchip is-${status}`}>
            <i />
            {t2(status)}
          </span>
        </>
      ),
      detail: serverDetail,
      extra: (
        <span className="qg-minis">
          {running2 && (
            <button
              type="button"
              onClick={copyServerIp}
              aria-label={t2("Copy server IP (localhost:25565)")}
              title={t2("Copy server IP (localhost:25565)")}
            >
              {bannerIpCopied ? <QlIcon name="check" size={13} /> : <QgIcon name="copy" size={13} />}
            </button>
          )}
          <button
            type="button"
            onClick={stopServer}
            disabled={status !== "running" && status !== "starting"}
            aria-label={t2("Stop server")}
            title={t2("Stop server")}
          >
            <QgIcon name="stop" size={13} />
          </button>
          <button
            type="button"
            onClick={restartServer}
            disabled={!running2}
            aria-label={t2("Restart server")}
            title={t2("Restart server")}
          >
            <QgIcon name="restart" size={13} />
          </button>
        </span>
      ),
      cta: serverCta,
    });
  }
  const outdated = modOutdatedStep(ctl, t2);
  if (outdated) steps.push(outdated);
  return (
    <ReadinessView
      steps={[...steps, ...liveSteps]}
      hint={mcPluginUpdateMessage ?? undefined}
      hintTone={mcPluginUpdateMessage ? "ok" : undefined}
    >
      {confirmStop && (
        <QgConfirm
          title={t2("Stop your server?")}
          body={t2(
            "We need to close your Minecraft server before the plugin update can begin. Allow the app to stop it now?",
          )}
          confirmLabel={t2("Stop and update")}
          onConfirm={() => {
            setConfirmStop(false);
            void runMcPluginUpdate();
          }}
          onCancel={cancelStop}
        />
      )}
    </ReadinessView>
  );
}
