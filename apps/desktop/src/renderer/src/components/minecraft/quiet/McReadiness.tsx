import { QlIcon } from "../../launcher/icons";
import { QgIcon } from "../../launcher/quiet-game/QgIcons";
import { StepIconButton, ReadinessView } from "../../launcher/quiet-game/readiness-view";
import { McIssueCard } from "./IssueCard";
import {
  setUpConfig,
  mcPhase,
  activeStep,
  setupPercent,
  isLegacyServer,
  MC_SERVER_ADDRESS,
  mcServerListName,
  MC_SERVER_ICON_TEXT,
  mcServerMotd,
} from "./mc-model";
import { useT } from "@hms/i18n/react";

function playerLine(t2, state) {
  const player = state.players?.[0] ?? "";
  const admin = state.config?.admin;
  const isAdmin =
    admin?.mode === "first-join" ||
    (admin?.mode === "username" && admin.username?.toLowerCase() === player.toLowerCase());
  return isAdmin ? t2("{player} · admin", { player }) : player;
}
function mcReadinessSteps(t2, input, on2) {
  const { game: game2, state: state2, progress } = input;
  const name2 = game2.name;
  const config = setUpConfig(state2);
  const phase = mcPhase(state2, progress);
  state2?.status ?? "stopped";
  const players = state2?.players ?? [];
  const cog = config ? (
    <StepIconButton label={t2("Server Control")} onClick={on2.onControl}>
      <QgIcon name="gear" size={16} />
    </StepIconButton>
  ) : null;
  let setup;
  if (phase === "installing" && progress) {
    const current2 = activeStep(progress);
    setup = {
      key: "setup",
      state: "busy",
      title: progress.kind === "migrate" ? t2("Updating your server") : t2("Setting up your game server"),
      detail: t2("{percent}% · keeps going if you leave this page", { percent: setupPercent(progress) }),
      sub: (
        <div className="mcq-bar is-thin" aria-hidden="true">
          <i style={{ width: `${setupPercent(progress)}%` }} />
        </div>
      ),
      cta: { label: t2("Show progress"), tone: "secondary", onClick: on2.onSetup },
    };
    if (current2?.state === "error") setup.state = "bad";
  } else if (progress?.error && !config) {
    setup = {
      key: "setup",
      state: "bad",
      title: t2("Setup didn't finish"),
      detail: t2("Nothing is lost. Try again when you're online."),
      cta: { label: t2("Try again"), onClick: on2.onSetup },
    };
  } else if (!config) {
    setup = {
      key: "setup",
      state: "next",
      title: t2("Set up your game server"),
      detail: t2("A private Minecraft server on this PC. Takes about 2 minutes."),
      cta: { label: t2("Set up"), lead: "wand", onClick: on2.onSetup },
    };
  } else if (isLegacyServer(state2)) {
    const version = input.latestVersion ?? "";
    setup = {
      key: "setup",
      state: "warn",
      title: t2("Update your server to {version}", { version }),
      detail: t2("Join from any Minecraft version. Your world is backed up first."),
      extra: cog,
      cta: {
        label: t2("Back up & update"),
        tone: "warn",
        lead: input.migratePending ? "spin" : "restart",
        onClick: on2.onMigrate,
        disabled: input.migratePending,
      },
    };
  } else if (input.pluginUpdate) {
    const update = input.pluginUpdate;
    setup = {
      key: "setup",
      state: "warn",
      title: t2("Update available"),
      detail: (
        <button type="button" className="qg-link" onClick={update.onUpdate} disabled={update.pending}>
          {update.pending ? t2("Updating plugin...") : t2("Update plugin to v{version}", { version: update.version })}
        </button>
      ),
      extra: cog,
    };
  } else {
    setup = {
      key: "setup",
      state: "done",
      title: t2("Game server set up"),
      detail: t2("{game} · Minecraft {version}", { game: name2, version: config.serverVersion ?? "" }),
      extra: cog,
    };
  }
  const ready = !!config && phase !== "installing";
  let start;
  if (!ready) {
    start = {
      key: "start",
      state: "todo",
      title: t2("Start the server"),
      detail: t2("One click each time you stream"),
    };
  } else if (phase === "error") {
    start = {
      key: "start",
      state: "bad",
      title: t2("The server stopped"),
      detail: state2?.issue ? t2("See below for the fix") : t2("It stopped with an error. Server Control has the log."),
      cta: state2?.issue ? undefined : { label: t2("Start server"), lead: "play", onClick: on2.onStart },
    };
  } else if (phase === "starting" || input.starting) {
    start = {
      key: "start",
      state: "busy",
      title: t2("Starting the server"),
      detail: t2("Loading the world…"),
      cta: { label: t2("Starting server…"), lead: "spin", disabled: true },
    };
  } else if (phase === "stopping") {
    start = {
      key: "start",
      state: "busy",
      title: t2("Stopping the server"),
      detail: t2("Saving your world…"),
      cta: { label: t2("Stopping server…"), lead: "spin", disabled: true },
    };
  } else if (phase === "off") {
    start = {
      key: "start",
      state: "next",
      title: t2("Start the server"),
      detail: t2("One click each time you stream"),
      cta: { label: t2("Start server"), lead: "play", onClick: on2.onStart },
    };
  } else {
    const secs =
      state2?.startedAt && state2.readyAt ? Math.max(1, Math.round((state2.readyAt - state2.startedAt) / 1000)) : null;
    start = {
      key: "start",
      state: "done",
      title: t2("Server started"),
      detail: secs ? t2("Ready in {count} s", { count: secs }) : MC_SERVER_ADDRESS,
    };
  }
  const up = phase === "running" || phase === "connected";
  let join;
  if (up && players.length > 0 && state2) {
    join = { key: "join", state: "done", title: t2("You're in the world"), detail: playerLine(t2, state2) };
  } else if (up) {
    join = {
      key: "join",
      state: "next",
      title: t2("Join in Minecraft"),
      detail: t2("Waiting for you to join…"),
      // Under the text, not beside it: a labelled button squeezes the step text in the narrow column.
      sub: (
        <button type="button" className="ql-btn ql-btn-secondary ql-btn-xs" onClick={on2.onCopy}>
          {input.copied ? <QlIcon name="check" size={13} /> : <QgIcon name="copy" size={13} />}
          {input.copied ? t2("Copied!") : t2("Copy address")}
        </button>
      ),
    };
  } else {
    join = {
      key: "join",
      state: "todo",
      title: t2("Join in Minecraft"),
      detail: t2("Any Minecraft Java version works"),
    };
  }
  let gifts;
  if (phase === "connected") {
    gifts = {
      key: "gifts",
      state: "done",
      title: t2("Gifts connected"),
      detail: players[0] ? t2("Gifts land in {player}'s world", { player: players[0] }) : t2("Ready for gifts"),
    };
  } else if (up && players.length > 0) {
    gifts = { key: "gifts", state: "busy", title: t2("Gifts connected"), detail: t2("Connecting gifts…") };
  } else {
    gifts = {
      key: "gifts",
      state: "todo",
      title: t2("Gifts connected"),
      detail: up ? t2("Happens automatically when you join") : t2("Gifts will show up in your world"),
    };
  }
  return [setup, start, join, gifts];
}
function JoinHelp({ gameName }) {
  const t2 = useT();
  const listName = mcServerListName(gameName);
  return (
    <div className="mcq-join">
      <ol className="mcq-mini">
        <li>
          <i>1</i>
          <b>{t2("Open Minecraft")}</b>
          <span>{t2("Any Java version")}</span>
        </li>
        <li>
          <i>2</i>
          <b>{t2("Click Multiplayer")}</b>
          <span>{t2("On the main menu")}</span>
        </li>
        <li>
          <i>3</i>
          <b>{t2('Join "{name}"', { name: listName })}</b>
          <span>{t2("It's already in your list")}</span>
        </li>
      </ol>
      <figure className="mcq-mcwin">
        <div className="mcq-mcsrv">
          <span className="mcq-mcsrv-ic" aria-hidden="true">
            {MC_SERVER_ICON_TEXT}
          </span>
          <span className="mcq-mcsrv-tx">
            <span className="mcq-mcsrv-n">{listName}</span>
            <span className="mcq-mcsrv-m">{mcServerMotd(gameName)}</span>
          </span>
          <span className="mcq-mcsrv-r" aria-hidden="true">
            <span className="mcq-bars">
              <i />
              <i />
              <i />
              <i />
            </span>
            0/2
          </span>
        </div>
        <figcaption>{t2("How it appears in your Minecraft server list")}</figcaption>
      </figure>
    </div>
  );
}
function McReadinessView({ input, handlers, liveSteps, onFixIssue, fixPending, children }) {
  const t2 = useT();
  const steps = mcReadinessSteps(t2, input, handlers);
  const issue = input.state?.issue ?? null;
  const waiting = steps.some((s2) => s2.key === "join" && s2.state === "next");
  return (
    <ReadinessView steps={[...steps, ...liveSteps]}>
      {waiting && <JoinHelp gameName={input.game.name} />}
      {issue && (
        <McIssueCard
          issue={issue}
          gameName={input.game.name}
          ramGb={input.state?.config?.ramGb ?? 4}
          onFix={onFixIssue}
          pending={fixPending}
        />
      )}
      {children}
    </ReadinessView>
  );
}

export function MinecraftReadinessV2({ game: game2, server, liveSteps, pluginUpdate }) {
  const latest = game2.engineConfig?.serverVersion ?? null;
  return (
    <McReadinessView
      input={{
        game: game2,
        state: server.state,
        progress: server.progress,
        latestVersion: latest,
        copied: server.copied,
        starting: server.starting,
        migratePending: server.migratePending,
        pluginUpdate,
      }}
      handlers={{
        onSetup: server.openSetup,
        onControl: server.openControl,
        onStart: server.start,
        onCopy: server.copy,
        onMigrate: server.migrate,
      }}
      liveSteps={liveSteps}
      onFixIssue={server.fixIssue}
      fixPending={server.fixPending}
    >
      {server.modals}
    </McReadinessView>
  );
}
