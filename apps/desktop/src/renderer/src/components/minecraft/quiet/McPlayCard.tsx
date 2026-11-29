import { useFeatureFlag } from "../../../data/feature-flags";
import { useMcServerStateCached } from "../../../data/setup";
import { QlIcon } from "../../launcher/icons";
import { QgIcon, PlayGlyph } from "../../launcher/quiet-game/QgIcons";
import { useMcServerStart } from "../ServerStart";
import { issueCopy } from "./IssueCard";
import { mcPhase, setUpConfig, isLegacyServer, setupPercent, mcServerListName, isLocalMinecraft } from "./mc-model";
import { McSwitchDialog } from "./useMcLocalServer";
import { useT } from "@hms/i18n/react";

function Gear({ onClick }) {
  const t2 = useT();
  return (
    <button type="button" className="qg-iconbtn mcq-strip-gear" onClick={onClick} aria-label={t2("Server Control")}>
      <QgIcon name="gear" size={16} />
    </button>
  );
}
function Strip({ title, sub, right }) {
  return (
    <div className="mcq-strip">
      <span className="mcq-strip-ic" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="ql-i" width={16} height={16}>
          <path d="M4 5.5h16v6H4z M4 12.5h16v6H4z M7.5 8.5h.01 M7.5 15.5h.01" />
        </svg>
      </span>
      <span className="mcq-strip-tx">
        <b className="ql-ellip">{title}</b>
        {sub && <span className="mcq-strip-s">{sub}</span>}
      </span>
      {right ?? <span />}
    </div>
  );
}

export function useMcPlaySlot(model, on2) {
  const slot = useSlot(model, on2);
  return { ...slot, compactSwitch: slot.action != null };
}

function useSlot(model, on2) {
  const t2 = useT();
  const { game: game2, state: state2, progress } = model;
  const name2 = game2.name;
  const phase = mcPhase(state2, progress);
  const config = setUpConfig(state2);
  const version = config?.serverVersion ?? (config ? "1.21" : "");
  const legacy = isLegacyServer(state2);
  const meta = config?.pluginVersion ? t2("Plugin v{version}", { version: config.pluginVersion }) : null;
  const gear = <Gear onClick={on2.onControl} />;
  switch (phase) {
    case "not-set-up":
      return {
        phase,
        status: t2("Server not set up"),
        tone: "wait",
        strip: <Strip title={t2("Local server")} sub={t2("About 2 minutes, one time")} />,
        action: (
          <button type="button" className="ql-btn ql-btn-primary" onClick={on2.onSetup}>
            <QgIcon name="wand" size={16} />
            {t2("Set up server")}
          </button>
        ),
        editPrimary: false,
        meta: null,
      };
    case "installing": {
      const pct = progress ? setupPercent(progress) : 0;
      return {
        phase,
        status: t2("Setting up server…"),
        tone: "busy",
        strip: (
          <Strip
            title={t2("Setting up the server")}
            sub={
              <span className="mcq-bar is-strip" aria-hidden="true">
                <i style={{ width: `${pct}%` }} />
              </span>
            }
            right={<span className="mcq-sm mcq-num">{`${pct}%`}</span>}
          />
        ),
        action: (
          <button type="button" className="ql-btn ql-btn-secondary" onClick={on2.onSetup}>
            {t2("Show progress")}
          </button>
        ),
        editPrimary: false,
        meta: null,
      };
    }
    case "off":
      return {
        phase,
        status: t2("Server is off"),
        tone: "off",
        strip: (
          <Strip
            title={t2("Local server")}
            sub={
              legacy
                ? t2("On this PC · Minecraft {version} · update available", { version })
                : t2("On this PC · Minecraft {version}", { version })
            }
            right={gear}
          />
        ),
        action: model.starting ? (
          <button type="button" className="ql-btn ql-btn-primary" disabled>
            <span className="qg-spin" aria-hidden="true" />
            {t2("Starting…")}
          </button>
        ) : (
          <button type="button" className="ql-btn ql-btn-primary" onClick={on2.onStart}>
            <PlayGlyph size={14} />
            {t2("Start server")}
          </button>
        ),
        editPrimary: false,
        meta,
      };
    case "starting":
    case "stopping":
      return {
        phase,
        status: phase === "starting" ? t2("Starting server…") : t2("Stopping server…"),
        tone: "busy",
        strip: (
          <Strip
            title={phase === "starting" ? t2("Loading the world") : t2("Saving the world")}
            sub={
              <span className="mcq-bar is-strip is-indeterminate" aria-hidden="true">
                <i />
              </span>
            }
          />
        ),
        action: (
          <button type="button" className="ql-btn ql-btn-primary" disabled>
            <span className="qg-spin" aria-hidden="true" />
            {phase === "starting" ? t2("Starting…") : t2("Stopping…")}
          </button>
        ),
        editPrimary: false,
        meta,
      };
    case "running":
      return {
        phase,
        status: t2("Join the server in Minecraft"),
        tone: "wait",
        strip: (
          <Strip
            title={t2("Multiplayer → {name}", { name: mcServerListName(name2) })}
            sub={t2("It's already in your server list")}
            right={
              <button type="button" className="ql-btn ql-btn-secondary ql-btn-xs" onClick={on2.onCopy}>
                {model.copied ? <QlIcon name="check" size={13} /> : <QgIcon name="copy" size={13} />}
                {model.copied ? t2("Copied!") : t2("Copy")}
              </button>
            }
          />
        ),
        action: null,
        editPrimary: false,
        meta,
      };
    case "connected": {
      const player = state2?.players?.[0];
      const ram = t2("{count} GB", { count: config?.ramGb ?? 4 });
      return {
        phase,
        status: t2("In game · gifts connected"),
        tone: "ok",
        strip: (
          <Strip
            title={t2("Server running")}
            sub={player ? t2("{player} is playing · {ram}", { player, ram }) : ram}
            right={gear}
          />
        ),
        action: null,
        editPrimary: true,
        meta,
      };
    }
    case "error": {
      const issue = state2?.issue ?? null;
      const copy = issue ? issueCopy(t2, issue, { gameName: name2, ramGb: config?.ramGb ?? 4 }) : null;
      return {
        phase,
        status: copy?.title ?? t2("Server stopped with an error"),
        tone: "bad",
        strip: (
          <Strip
            title={t2("Local server")}
            sub={<span title={copy?.body}>{copy?.body ?? t2("Server Control has the log.")}</span>}
            right={gear}
          />
        ),
        action: (
          <button
            type="button"
            className="ql-btn ql-btn-primary"
            onClick={copy ? on2.onFix : on2.onStart}
            disabled={model.fixPending}
          >
            {model.fixPending ? <span className="qg-spin" aria-hidden="true" /> : <QgIcon name="wrench" size={16} />}
            {copy?.fix ?? t2("Start server")}
          </button>
        ),
        editPrimary: false,
        meta,
      };
    }
  }
}

export function useMcGoLiveNudge(game2, isLive) {
  const t2 = useT();
  const v2 = useFeatureFlag("minecraft.local-server-v2");
  const applies = v2 && !!game2 && isLocalMinecraft(game2);
  const { data: state } = useMcServerStateCached(game2?.id ?? "", applies);
  const serverStart = useMcServerStart();
  if (!applies || !game2 || isLive || !state || !setUpConfig(state)) return null;
  if (state.status !== "stopped" && state.status !== "error") return null;
  return {
    text: t2("Your server is off. Start it?"),
    action: (
      <button
        type="button"
        className="ql-btn ql-btn-secondary"
        onClick={() => void serverStart.requestStart({ id: game2.id, name: game2.name })}
        disabled={serverStart.isPending}
        title={t2("Your server is off. Start it?")}
      >
        {serverStart.isPending ? <span className="qg-spin" aria-hidden="true" /> : <PlayGlyph size={13} />}
        {t2("Start server")}
      </button>
    ),
    modal: (
      <McSwitchDialog
        conflict={serverStart.conflict}
        pending={serverStart.isPending}
        onConfirm={() => void serverStart.confirmSwitch()}
        onCancel={serverStart.cancelConflict}
      />
    ),
  };
}

function McServerBadgeView({ state: state2 }) {
  const t2 = useT();
  return (
    <span className={`mcq-badge is-${state2}`}>
      <i />
      {state2 === "on" ? t2("Server on") : state2 === "off" ? t2("Server off") : t2("Not set up")}
    </span>
  );
}

export function McServerBadge({ gameId }) {
  const { data: state, isPending } = useMcServerStateCached(gameId);
  if (isPending || !state) return null;
  const badge = !setUpConfig(state) ? "none" : state.status === "running" || state.status === "starting" ? "on" : "off";
  return <McServerBadgeView state={badge} />;
}
