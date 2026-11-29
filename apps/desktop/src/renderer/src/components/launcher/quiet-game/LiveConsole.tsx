import { useState, useEffect } from "react";
import { useLiveStats, platformLabel } from "../../../data/live";
import { LiveActivityPanel } from "../../game-page/LiveActivityPanel";
import { useLiveGame } from "../LiveGameContext";
import { useStatFormat, useFeedTimeFormat, LatestActivity } from "./LiveActivityColumn";
import { QgIcon } from "./QgIcons";
import { consoleKind, activeCount } from "./liveState";
import { withSlots, slotParams } from "./slots";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

function pad(n) {
  return String(n).padStart(2, "0");
}
function formatElapsed(ms2) {
  const total = Math.max(0, Math.floor(ms2 / 1000));
  const h = Math.floor(total / 3600);
  const m2 = Math.floor((total % 3600) / 60);
  const s2 = total % 60;
  return h > 0 ? `${h}:${pad(m2)}:${pad(s2)}` : `${m2}:${pad(s2)}`;
}
function Elapsed({ startedAt }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="qg-ltime ql-num">{formatElapsed(now - startedAt)}</span>;
}

export function LiveConsole({ ctl, resetKey }) {
  const t2 = useT();
  const lg = useLiveGame();
  const { live } = lg;
  const { data: stats } = useLiveStats();
  const fmt = useStatFormat();
  const timeFormat = useFeedTimeFormat();
  const { game: game2, liveGame, platform } = ctl.page;
  const handle2 = ctl.page.handle ? `@${ctl.page.handle.replace(/^@/, "")}` : null;
  const routedId = ctl.live.liveStatus?.gameId ?? null;
  const serverMessage = live.state === "disconnected" ? ctl.live.liveMessage : undefined;
  const error2 = live.error ?? serverMessage ?? null;
  const kind = consoleKind({
    state: live.state,
    isConnecting: live.isConnecting,
    isEnding: live.isEnding,
    hasError: Boolean(error2),
    handle: handle2,
    routedId,
    liveGameId: lg.liveGame?.id ?? null,
    gameId: game2.id,
  });
  const platformName = platformLabel(platform);
  const active = activeCount(ctl.data.visibleMappings);
  const otherName =
    kind === "elsewhere"
      ? (lg.libraryGames.find((g) => g.id === routedId)?.name ?? lg.liveGame?.name ?? "")
      : (lg.liveGame?.name ?? "");
  const b = (text2) => <b>{text2}</b>;
  const events = b(tCount(active, "{count} gift event", "{count} gift events"));
  const pick = (label2) =>
    lg.isSwitching
      ? { label: t2("Switching..."), tone: "primary", lead: "spin", disabled: true }
      : { label: label2, tone: "primary", lead: "ring", onClick: () => lg.setLiveGame(game2.id) };
  const endLive = live.isEnding
    ? { label: t2("Stopping..."), tone: "secondary", disabled: true }
    : { label: t2("End LIVE"), tone: "secondary", onClick: () => void live.endLive() };
  const goLive = { label: t2("Go LIVE"), tone: "primary", lead: "ring", onClick: () => void live.goLive() };
  const switchNote = lg.switchError ? <p className="qg-bs qg-er">{t2("Couldn't switch game. Try again.")}</p> : null;
  let emblem = "off";
  let title = null;
  let lines = null;
  let action = null;
  const onAir = kind === "live" || kind === "reconnecting" || kind === "ending";
  switch (kind) {
    case "off":
      title = t2("You're not live");
      lines = (
        <>
          <p className="qg-bs">
            {t2("Start your LIVE on {platform} first, then press Go LIVE here.", { platform: platformName })}
          </p>
          <p className="qg-bs">
            {withSlots(t2("Gifts to {handle} fire your {events}", slotParams({ handle: b(handle2), events })), {
              handle: b(handle2),
              events,
            })}
          </p>
        </>
      );
      action = goLive;
      break;
    case "noHandle":
      emblem = "warn";
      title =
        platform === "youtube"
          ? t2("Set your YouTube channel first")
          : t2("Set your {platform} username first", { platform: platformName });
      lines = (
        <p className="qg-bs">{t2("HypeMyStream listens to your LIVE by its username. Add it once and you're set.")}</p>
      );
      action = { label: t2("Set username"), tone: "primary", onClick: () => void live.goLive() };
      break;
    case "error":
      emblem = "bad";
      title = t2("Couldn't connect");
      lines = (
        <>
          <p className="qg-bs">
            <span className="qg-er">{error2}</span>{" "}
            {t2("Start your LIVE on {platform} first, then press Try again.", { platform: platformName })}
          </p>
          <p className="qg-bs">
            {withSlots(t2("Connects as {handle}", slotParams({ handle: b(handle2) })), { handle: b(handle2) })}
          </p>
        </>
      );
      action = { ...goLive, label: t2("Try again") };
      break;
    case "connecting":
      emblem = "warn";
      title = t2("Connecting to {platform}…", { platform: platformName });
      lines = (
        <p className="qg-bs">
          {handle2
            ? withSlots(
                t2(
                  "Joining {handle}'s LIVE. Gifts start firing the moment it connects.",
                  slotParams({ handle: b(handle2) }),
                ),
                { handle: b(handle2) },
              )
            : t2("Gifts start firing the moment it connects.")}
        </p>
      );
      action = { label: t2("Connecting..."), tone: "primary", lead: "spin", disabled: true };
      break;
    case "notPicked":
      title = t2("Not picked for LIVE");
      lines = (
        <>
          <p className="qg-bs">
            {otherName
              ? withSlots(t2("Go LIVE sends gifts to {game}.", slotParams({ game: b(otherName) })), {
                  game: b(otherName),
                })
              : t2("No live game yet")}
          </p>
          <p className="qg-bs">
            {withSlots(t2("Pick this game to fire your {events} here.", slotParams({ events })), { events })}
          </p>
          {switchNote}
        </>
      );
      action = pick(t2("Pick for LIVE"));
      break;
    case "unrouted":
      emblem = "live";
      title = t2("No game picked");
      lines = (
        <>
          <p className="qg-bs">
            {withSlots(
              t2(
                "You're LIVE, but gifts aren't firing anything. Send them to {game}?",
                slotParams({ game: b(liveGame.name) }),
              ),
              { game: b(liveGame.name) },
            )}
          </p>
          <p className="qg-bs">{withSlots(t2("Fires your {events} right away", slotParams({ events })), { events })}</p>
          {switchNote}
        </>
      );
      action = pick(t2("Send gifts here"));
      break;
    case "elsewhere":
      emblem = "live";
      title = t2("LIVE with {game}", { game: otherName });
      lines = (
        <>
          <p className="qg-bs">
            {withSlots(t2("Gifts fire {game}'s gift events right now.", slotParams({ game: b(otherName) })), {
              game: b(otherName),
            })}
          </p>
          <p className="qg-bs">
            {withSlots(t2("Pick this game to fire your {events} instead.", slotParams({ events })), { events })}
          </p>
          {switchNote}
        </>
      );
      action = pick(t2("Pick for LIVE"));
      break;
    default:
      action = endLive;
  }
  const actionButton = action && (
    <button
      type="button"
      className={`ql-btn ${action.tone === "primary" ? "ql-btn-primary qg-golive" : "ql-btn-secondary qg-endlive"}`}
      onClick={action.onClick}
      disabled={action.disabled}
      title={action.title}
    >
      {action.lead === "ring" && <span className="qg-ring" aria-hidden="true" />}
      {action.lead === "spin" && <span className="qg-spin" aria-hidden="true" />}
      {action.label}
    </button>
  );
  if (onAir) {
    const warn = kind === "reconnecting";
    return (
      <section className={`qg-bcon is-live${warn ? " is-warn" : ""}`} aria-label={t2("LIVE")}>
        <div className="qg-r1">
          <span className={`qg-emb qg-wide ${warn ? "is-warn" : "is-live"}`} aria-hidden="true">
            <QgIcon name="air" size={22} />
          </span>
          <div className="qg-bm">
            <div className="qg-lline">
              <output className={`qg-lbadge${warn ? " is-warn" : ""}`} aria-live="polite">
                <span className={`qg-ld ${warn ? "is-warn" : "is-live"}`} aria-hidden="true" />
                {warn ? t2("Reconnecting") : t2("LIVE")}
              </output>
              {stats?.startedAt != null && <Elapsed startedAt={stats.startedAt} />}
              {kind === "ending" && <span className="qg-bwait">{t2("Ending your LIVE…")}</span>}
            </div>
            <p className={warn ? "qg-bs" : "qg-bs qg-wide"}>
              {warn
                ? (ctl.live.liveStatus?.message ?? t2("Connection dropped. Retrying; your gift events stay on."))
                : handle2
                  ? withSlots(
                      t2(
                        "Gifts to {handle} fire your {events} in {game}",
                        slotParams({ handle: b(handle2), events, game: b(liveGame.name) }),
                      ),
                      { handle: b(handle2), events, game: b(liveGame.name) },
                    )
                  : withSlots(
                      t2("Gifts fire your {events} in {game}", slotParams({ events, game: b(liveGame.name) })),
                      {
                        events,
                        game: b(liveGame.name),
                      },
                    )}
            </p>
          </div>
          <div className="qg-bst qg-narrow">
            <div>
              <span>{t2("Gifts")}</span>
              <b className="ql-num">{fmt(stats?.gifts ?? 0)}</b>
            </div>
            <div>
              <span>{t2("Likes")}</span>
              <b className="ql-num">{fmt(stats?.likes ?? 0)}</b>
            </div>
            <div className="qg-bst-x">
              <span>{t2("Events fired")}</span>
              <b className="ql-num">{fmt(stats?.eventsFired ?? 0)}</b>
            </div>
          </div>
          {actionButton}
        </div>
        <div className="qg-narrow">
          <LiveActivityPanel
            timeFormat={timeFormat}
            resetKey={resetKey}
            visible={kind === "live"}
            Renderer={LatestActivity}
          />
        </div>
      </section>
    );
  }
  return (
    <section className="qg-bcon" aria-label={t2("LIVE")}>
      <div className="qg-r1">
        <span className={`qg-emb is-${emblem}`} aria-hidden="true">
          <QgIcon name="air" size={22} />
        </span>
        <div className="qg-bm">
          <h2 className="qg-bt">{title}</h2>
          {lines}
        </div>
        {actionButton}
      </div>
    </section>
  );
}
