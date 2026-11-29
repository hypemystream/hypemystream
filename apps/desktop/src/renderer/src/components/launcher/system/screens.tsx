import { useState, useEffect, useRef, useCallback, Fragment } from "react";
import { SystemFrame, LiveChip, QsGlyph, LiveBand, DiscordTile, QuitFooter } from "./frame";
import { QsIcon, DISCORD_URL, DISCORD_HOST, WEBSITE_URL, WEBSITE_HOST, QsMark } from "./icons";
import { rich } from "./rich";
import {
  copyText,
  platformLabel,
  useLiveSnapshot,
  useAppVersionInfo,
  errorFacts,
  isLiveOn,
  showcaseName,
  errorLine,
  whenLabel,
  probeServers,
} from "./runtime";
import { useT, useLocale } from "@hms/i18n/react";

export function CopyDetailsButton({ text: text2, variant = "ghost" }) {
  const t2 = useT();
  const [copied, setCopied] = useState(null);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(null), 2200);
    return () => window.clearTimeout(id);
  }, [copied]);
  return (
    <button
      type="button"
      className={`qsys-btn qsys-btn--sm qsys-btn--${variant}`}
      onClick={() => {
        void copyText(text2).then((ok) => setCopied(ok ? "ok" : "fail"));
      }}
    >
      <QsIcon name={copied === "ok" ? "check" : "copy"} />
      <span aria-live="polite">
        {copied === "ok" ? t2("Copied") : copied === "fail" ? t2("Couldn’t copy") : t2("Copy details")}
      </span>
    </button>
  );
}

export function detailsText(rows) {
  return ["HypeMyStream", ...rows.map((r) => `${r.label}: ${r.value}`)].join("\n");
}

export function TechDetails({ rows, note, actions, defaultOpen }) {
  const t2 = useT();
  return (
    <details className="qsys-tech" open={defaultOpen}>
      <summary>
        {t2("Technical details")}
        <QsIcon name="down" />
      </summary>
      <div className="qsys-tbody">
        <dl className="qsys-kv">
          {rows.map((row) => (
            <Fragment key={row.label}>
              <dt>{row.label}</dt>
              <dd className={row.mono ? "qsys-num" : "qsys-kv-s qsys-num"}>{row.value}</dd>
            </Fragment>
          ))}
        </dl>
        <div className="qsys-tfoot">
          <span className="qsys-tfoot-note">{note}</span>
          <span className="qsys-sp" />
          {actions}
        </div>
      </div>
    </details>
  );
}

function useEnterKey(action) {
  const ref = useRef(action);
  ref.current = action;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Enter" || e.defaultPrevented || e.repeat || !ref.current) return;
      const el = document.activeElement;
      if (el && el !== document.body && el.matches("button, a, input, textarea, select, summary, [role=button]"))
        return;
      e.preventDefault();
      ref.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
function useFocusTitle() {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}
function EnterCap() {
  const t2 = useT();
  return (
    <span className="qsys-kc" title={t2("Enter")}>
      <QsIcon name="enter" />
    </span>
  );
}
function reload() {
  window.location.reload();
}
function appRow(version, label2) {
  return { label: label2, value: [version, platformLabel()].filter(Boolean).join(" · ") };
}

export function QuietAppErrorScreen({
  error: error2,
  onRetry,
  kind = "bug",
  where,
  at: at2,
  live: liveOverride,
  liveGameName,
  detailsOpen,
}) {
  const t2 = useT();
  const locale = useLocale();
  const ipcLive = useLiveSnapshot();
  const live = liveOverride ?? ipcLive;
  const { label: version } = useAppVersionInfo();
  const [when2] = useState(() => at2 ?? new Date());
  const title = useFocusTitle();
  useEnterKey(reload);
  const facts = errorFacts(error2);
  const isLive = isLiveOn(live);
  const game2 = liveGameName ?? showcaseName(live.gameId);
  const rows = [
    { label: t2("Error"), value: errorLine(facts), mono: true },
    ...(facts.requestId ? [{ label: t2("Request"), value: facts.requestId, mono: true }] : []),
    ...(where ? [{ label: t2("Where"), value: where }] : []),
    { label: t2("When"), value: whenLabel(when2, locale) },
    appRow(version, t2("App")),
  ];
  return (
    <SystemFrame chip={<LiveChip live={live} />}>
      <section className="qsys-card qsys-card--w640" role="alert" aria-labelledby="qsys-app-err-t">
        <div className="qsys-ctop">
          <QsGlyph>
            <QsIcon name="reload" />
          </QsGlyph>
          <span className="qsys-chip qsys-chip--acc">
            <QsIcon name="refresh" />
            {t2("Usually fixed by a reload")}
          </span>
        </div>
        <h1 id="qsys-app-err-t" ref={title} tabIndex={-1}>
          {kind === "crash" ? t2("The window stopped working") : t2("Something went wrong")}
        </h1>
        <p className="qsys-lede">
          {kind === "crash" ? (
            t2("Part of HypeMyStream crashed and had to close. Reloading opens it again in a few seconds.")
          ) : (
            <>
              {t2("HypeMyStream hit a problem it couldn’t fix on its own.")}
              <span className="qsys-x">
                {" "}
                {t2("Reloading the window clears it almost every time and takes a few seconds.")}
              </span>
            </>
          )}
        </p>
        {isLive && (
          <div className="qsys-blk">
            <LiveBand title={t2("Your stream is untouched")}>
              {game2
                ? rich(t2("Gifts keep firing in {game}. Reloading won’t interrupt them."), { game: <b>{game2}</b> })
                : t2("Gifts keep firing. Reloading won’t interrupt them.")}
            </LiveBand>
          </div>
        )}
        <div className="qsys-keep qsys-mt-s">
          <span>
            <QsIcon name="check" />
            {t2("Your sounds, gift events and settings are saved")}
          </span>
        </div>
        <div className="qsys-acts qsys-mt-act">
          <button type="button" className="qsys-btn qsys-btn--lg qsys-btn--pri" onClick={reload}>
            <QsIcon name="reload" />
            {t2("Reload app")}
            <EnterCap />
          </button>
          {onRetry && kind !== "crash" && (
            <button type="button" className="qsys-btn qsys-btn--lg qsys-btn--sec" onClick={onRetry}>
              <QsIcon name="refresh" />
              {t2("Try again")}
            </button>
          )}
        </div>
        {onRetry && kind !== "crash" && (
          <p className="qsys-hint">
            {rich(t2("{reload} restarts this window. {retry} redraws it without restarting."), {
              reload: <b>{t2("Reload app")}</b>,
              retry: <b>{t2("Try again")}</b>,
            })}
          </p>
        )}
        <div className="qsys-mt-xs">
          <TechDetails
            rows={rows}
            defaultOpen={detailsOpen}
            note={t2("Saved to your session log.")}
            actions={<CopyDetailsButton text={detailsText(rows)} />}
          />
        </div>
        <div className="qsys-mt-s">
          <DiscordTile title={t2("Keeps happening?")} href={DISCORD_URL} cta={t2("Open Discord")}>
            {t2("Copy the technical details above and paste them on Discord. A real person answers.")}
          </DiscordTile>
        </div>
        <QuitFooter
          why={
            isLive
              ? t2("Quitting ends your LIVE connection and stops gifts.")
              : t2("It’s fine to close the app. Your setup is saved.")
          }
        />
      </section>
    </SystemFrame>
  );
}

const RETRY_DELAYS_S = [5, 10, 20, 30];
let retryAttempt = 0;
function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}

export function QuietOfflineScreen({ cause, error: error2, onRecovered, forceOnline, frozenSeconds }) {
  const t2 = useT();
  const locale = useLocale();
  const { label: version } = useAppVersionInfo();
  const browserOnline = useOnline();
  const online = forceOnline ?? browserOnline;
  const delay = RETRY_DELAYS_S[Math.min(retryAttempt, RETRY_DELAYS_S.length - 1)];
  const [left, setLeft] = useState(frozenSeconds ?? delay);
  const [checking, setChecking] = useState(false);
  const [lastTry, setLastTry] = useState(() => new Date());
  const [attempt, setAttempt] = useState(retryAttempt + 1);
  const title = useFocusTitle();
  const recovered = useRef(onRecovered);
  recovered.current = onRecovered;
  const check = useCallback(async () => {
    if (frozenSeconds != null) return;
    setChecking(true);
    const up = await probeServers();
    setChecking(false);
    setLastTry(new Date());
    if (up) {
      retryAttempt = 0;
      recovered.current();
      return;
    }
    retryAttempt += 1;
    setAttempt(retryAttempt + 1);
    setLeft(RETRY_DELAYS_S[Math.min(retryAttempt, RETRY_DELAYS_S.length - 1)]);
  }, [frozenSeconds]);
  useEffect(() => {
    if (frozenSeconds != null || checking) return;
    if (left <= 0) {
      void check();
      return;
    }
    const id = window.setTimeout(() => setLeft((s2) => s2 - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, checking, check, frozenSeconds]);
  useEffect(() => {
    if (frozenSeconds != null) return;
    const onUp = () => void check();
    window.addEventListener("online", onUp);
    return () => window.removeEventListener("online", onUp);
  }, [check, frozenSeconds]);
  useEnterKey(() => void check());
  const net = cause === "net";
  const offline = net && !online;
  const facts = errorFacts(error2);
  const current2 = RETRY_DELAYS_S[Math.min(attempt - 1, RETRY_DELAYS_S.length - 1)];
  const progress = checking ? 100 : Math.round(((current2 - left) / current2) * 100);
  const rows = [
    { label: t2("Error"), value: errorLine(facts), mono: true },
    ...(facts.requestId ? [{ label: t2("Request"), value: facts.requestId, mono: true }] : []),
    {
      label: t2("Last try"),
      value: `${whenLabel(lastTry, locale)} · ${t2("attempt {n}", { n: attempt })}`,
    },
    appRow(version, t2("App")),
  ];
  return (
    <SystemFrame
      wall={offline ? "mono" : "warm"}
      chip={
        <output className="qsys-schip qsys-schip--warn">
          <span className="qsys-dot qsys-dot--warn" aria-hidden="true" />
          {offline ? t2("Offline") : t2("Servers not responding")}
        </output>
      }
    >
      <section className="qsys-card" role="alert" aria-labelledby="qsys-off-t">
        <div className="qsys-ctop">
          <QsGlyph progress={progress} amber tone="warn">
            <QsIcon name={net ? "wifiOff" : "server"} />
          </QsGlyph>
        </div>
        <h1 id="qsys-off-t" ref={title} tabIndex={-1}>
          {net ? t2("Can’t reach HypeMyStream") : t2("It’s not you, it’s us")}
        </h1>
        <p className="qsys-lede">
          {!net ? (
            <>
              {t2("Our servers aren’t answering, usually because of a quick update on our side.")}{" "}
              {t2("The app opens by itself as soon as we’re back.")}
            </>
          ) : offline ? (
            <>
              {t2("Check your Wi-Fi or cable.")}{" "}
              {t2("We’ll keep trying, and the app opens by itself the moment you’re back.")}
            </>
          ) : (
            <>
              {t2("Your internet is working, but HypeMyStream isn’t answering.")}{" "}
              {t2("We’ll keep trying, and the app opens by itself the moment it’s back.")}
            </>
          )}
        </p>
        <div className="qsys-rows qsys-blk">
          <div className="qsys-rw">
            <span className="qsys-rw-ic">
              <QsIcon name="wifi" />
            </span>
            <div className="qsys-rw-tx">
              <b>{t2("Your internet")}</b>
            </div>
            {online ? (
              <span className="qsys-vd qsys-vd--ok">
                <span className="qsys-dot qsys-dot--ok" aria-hidden="true" />
                {t2("Connected")}
              </span>
            ) : (
              <span className="qsys-vd qsys-vd--warn">
                <span className="qsys-dot qsys-dot--warn" aria-hidden="true" />
                {t2("Not connected")}
              </span>
            )}
          </div>
          <div className="qsys-rw">
            <span className="qsys-rw-ic">
              <QsIcon name="server" />
            </span>
            <div className="qsys-rw-tx">
              <b>{t2("HypeMyStream servers")}</b>
            </div>
            {offline ? (
              <span className="qsys-vd">
                <span className="qsys-dot qsys-dot--ring" aria-hidden="true" />
                {t2("Checked once you’re online")}
              </span>
            ) : (
              <span className="qsys-vd qsys-vd--warn">
                <span className="qsys-dot qsys-dot--warn" aria-hidden="true" />
                {t2("Not responding")}
              </span>
            )}
          </div>
        </div>
        <div className="qsys-acts qsys-mt-act">
          <button
            type="button"
            className="qsys-btn qsys-btn--lg qsys-btn--pri"
            onClick={() => void check()}
            disabled={checking}
          >
            <QsIcon name="refresh" />
            {t2("Try now")}
            <EnterCap />
          </button>
          <span className="qsys-cnt" aria-live="polite">
            {checking ? (
              <>
                <span className="qsys-spin" aria-hidden="true" />
                {t2("Checking…")}
              </>
            ) : (
              rich(t2("Trying again in {seconds}"), {
                seconds: <b className="qsys-num">{t2("{n} s", { n: Math.max(0, left) })}</b>,
              })
            )}
          </span>
        </div>
        <div className="qsys-keep qsys-mt-s">
          <span>
            <QsIcon name="check" />
            {t2("Nothing is lost: your games and gift events are saved to your account")}
          </span>
        </div>
        <div className="qsys-mt-xs">
          <TechDetails
            rows={rows}
            note={t2("Paste these into a Discord ticket so we can find it fast.")}
            actions={<CopyDetailsButton text={detailsText(rows)} variant="sec" />}
          />
        </div>
        <div className="qsys-mt-s">
          {offline ? (
            <div className="qsys-help qsys-help--addr">
              <span className="qsys-dc">
                <QsIcon name="discord" />
              </span>
              <span className="qsys-help-tx">
                <b>{t2("Is it just you?")}</b>
                <span>{t2("Check Discord on your phone. We post outages there first.")}</span>
              </span>
              <span className="qsys-help-go">
                <QsIcon name="discord" />
                {DISCORD_HOST}
              </span>
            </div>
          ) : (
            <DiscordTile title={t2("Live updates on Discord")} href={DISCORD_URL} cta={t2("Open Discord")}>
              {t2("We post what’s happening and when we’ll be back.")}
            </DiscordTile>
          )}
        </div>
        <QuitFooter why={t2("No need to restart: the app reconnects by itself.")} />
      </section>
    </SystemFrame>
  );
}

const MAINTENANCE_CHECK_S = 60;

export function QuietMaintenanceScreen({ startedAt, until, message, probe, onRecovered, frozenSeconds, now }) {
  const t2 = useT();
  const locale = useLocale();
  const [left, setLeft] = useState(frozenSeconds ?? MAINTENANCE_CHECK_S);
  const [checking, setChecking] = useState(false);
  const title = useFocusTitle();
  const recovered = useRef(onRecovered);
  recovered.current = onRecovered;
  const probeRef = useRef(probe ?? probeServers);
  probeRef.current = probe ?? probeServers;
  const check = useCallback(async () => {
    if (frozenSeconds != null) return;
    setChecking(true);
    const up = await probeRef.current().catch(() => false);
    setChecking(false);
    if (up) recovered.current();
    else setLeft(MAINTENANCE_CHECK_S);
  }, [frozenSeconds]);
  useEffect(() => {
    if (frozenSeconds != null || checking) return;
    if (left <= 0) {
      void check();
      return;
    }
    const id = window.setTimeout(() => setLeft((s2) => s2 - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, checking, check, frozenSeconds]);
  const fmt = (d) => new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(d);
  const nowMs = (now ?? new Date()).getTime();
  const span = startedAt && until ? until.getTime() - startedAt.getTime() : 0;
  const pct = span > 0 && startedAt ? Math.max(2, Math.min(98, ((nowMs - startedAt.getTime()) / span) * 100)) : 0;
  const minsLeft = until ? Math.max(1, Math.round((until.getTime() - nowMs) / 60000)) : 0;
  return (
    <SystemFrame
      chip={
        <output className="qsys-schip qsys-schip--warn">
          <QsIcon name="wrench" />
          {until ? t2("Maintenance until {time}", { time: fmt(until) }) : t2("Maintenance")}
        </output>
      }
    >
      <section className="qsys-card qsys-card--w620" aria-labelledby="qsys-mnt-t">
        <div className="qsys-ctop">
          <QsGlyph tone="acc">
            <QsIcon name="wrench" />
          </QsGlyph>
          {until && (
            <span className="qsys-chip qsys-chip--acc">
              <QsIcon name="cal" />
              {t2("Planned")}
            </span>
          )}
        </div>
        <h1 id="qsys-mnt-t" ref={title} tabIndex={-1}>
          {t2("Down for maintenance")}
        </h1>
        <p className="qsys-lede">
          {message?.trim() || t2("We’re upgrading our servers so gifts reach your games faster.")}{" "}
          {t2("The app opens by itself the moment we’re done.")}
        </p>
        {until && startedAt && (
          <div className="qsys-when qsys-blk">
            <div className="qsys-when-top">
              <b>{t2("Back around {time}", { time: fmt(until) })}</b>
              <span>{t2("your time")}</span>
              <span className="qsys-when-left qsys-num">{t2("About {n} min left", { n: minsLeft })}</span>
            </div>
            <div className="qsys-track" style={{ "--p": `${pct}%` }}>
              <i />
              <em />
            </div>
            <div className="qsys-ends" style={{ "--p": `${pct}%` }}>
              <span>{rich(t2("Started {time}"), { time: <b className="qsys-num">{fmt(startedAt)}</b> })}</span>
              <span className="qsys-now">{t2("Now")}</span>
            </div>
          </div>
        )}
        <div className={`qsys-rows ${until ? "qsys-mt-s" : "qsys-blk"}`}>
          <div className="qsys-rw">
            <span className="qsys-rw-ic">
              <QsIcon name="gift" />
            </span>
            <div className="qsys-rw-tx">
              <b>{t2("Gift events")}</b>
              <small>{t2("Gifts can’t reach your games until we’re back")}</small>
            </div>
            <span className="qsys-vd qsys-vd--warn">
              <span className="qsys-dot qsys-dot--warn" aria-hidden="true" />
              {t2("Paused")}
            </span>
          </div>
          <div className="qsys-rw">
            <span className="qsys-rw-ic">
              <QsIcon name="cloud" />
            </span>
            <div className="qsys-rw-tx">
              <b>{t2("Your setup")}</b>
              <small>{t2("Games, sounds, gift events and settings")}</small>
            </div>
            <span className="qsys-vd qsys-vd--ok">
              <span className="qsys-dot qsys-dot--ok" aria-hidden="true" />
              {t2("Saved, nothing is lost")}
            </span>
          </div>
        </div>
        <div className="qsys-acts qsys-blk">
          <button
            type="button"
            className="qsys-btn qsys-btn--lg qsys-btn--sec"
            onClick={() => void check()}
            disabled={checking}
          >
            <QsIcon name="refresh" />
            {t2("Check now")}
          </button>
          <span className="qsys-cnt" aria-live="polite">
            {checking
              ? t2("Checking…")
              : rich(t2("Checking again in {seconds}"), {
                  seconds: <b className="qsys-num">{t2("{n} s", { n: Math.max(0, left) })}</b>,
                })}
          </span>
        </div>
        <div className="qsys-mt-s">
          <DiscordTile title={t2("Live updates on Discord")} href={DISCORD_URL} cta={t2("Open Discord")}>
            {t2("We post progress there, and when we’re back.")}
          </DiscordTile>
        </div>
        <QuitFooter why={t2("It’s fine to close the app. Your setup is saved.")} />
      </section>
    </SystemFrame>
  );
}

export function QuietUpdateRequiredScreen({ update, lastPercent, onRestart }) {
  const t2 = useT();
  const { label: version } = useAppVersionInfo();
  const title = useFocusTitle();
  const phase = update?.state === "downloaded" ? "ready" : update?.state === "error" ? "failed" : "downloading";
  const latest =
    update && (update.state === "available" || update.state === "downloaded")
      ? update.info.version
      : update?.state === "downloading"
        ? update.info.version
        : null;
  const percent2 =
    update?.state === "downloading" ? Math.max(0, Math.min(100, Math.round(update.info.percent))) : (lastPercent ?? 0);
  useEnterKey(phase === "ready" ? onRestart : phase === "failed" ? () => window.open(WEBSITE_URL, "_blank") : null);
  return (
    <SystemFrame
      chip={
        <span className="qsys-schip qsys-schip--acc">
          <QsIcon name="spark" />
          {t2("Update required")}
        </span>
      }
    >
      <section className="qsys-card" role="alert" aria-labelledby="qsys-upd-t">
        <div className="qsys-ctop">
          <QsGlyph tone={phase === "failed" ? "warn" : "acc"}>
            <QsIcon name={phase === "ready" ? "spark" : "dl"} />
          </QsGlyph>
          <span className="qsys-chip qsys-chip--acc">
            <QsIcon name="spark" />
            {t2("New version")}
          </span>
        </div>
        <h1 id="qsys-upd-t" ref={title} tabIndex={-1}>
          {t2("Time for an update")}
        </h1>
        <p className="qsys-lede">
          {phase === "downloading"
            ? t2(
                "This version is too old to connect to HypeMyStream. The new one is downloading now and keeps all your games, sounds and settings.",
              )
            : phase === "ready"
              ? t2(
                  "This version is too old to connect to HypeMyStream. The new one is ready: restart to install it. Your games, sounds and settings stay as they are.",
                )
              : t2(
                  "This version is too old to connect, and the update didn’t finish downloading. Get the new version from our website instead. Your games, sounds and settings stay as they are.",
                )}
        </p>
        <div className="qsys-vers qsys-blk">
          <div className="qsys-vrow">
            <div className="qsys-vbox qsys-vbox--old">
              <small>{t2("On this PC")}</small>
              <b className="qsys-num">{version ?? "—"}</b>
            </div>
            <span className="qsys-varr">
              <QsIcon name="arrow" />
            </span>
            <div className="qsys-vbox qsys-vbox--new">
              <small>{t2("Latest")}</small>
              <b className="qsys-num">{latest ? `v${latest}` : "—"}</b>
            </div>
          </div>
          <div className="qsys-prog">
            {phase === "downloading" && (
              <div className="qsys-prog-t">
                <span className="qsys-spin" aria-hidden="true" />
                <span>
                  {rich(t2("{percent} downloaded"), { percent: <b className="qsys-num">{`${percent2}%`}</b> })}
                </span>
              </div>
            )}
            {phase === "ready" && (
              <div className="qsys-prog-t">
                <QsIcon name="check" />
                <span>{rich(t2("{downloaded}, ready to install"), { downloaded: <b>{t2("Downloaded")}</b> })}</span>
              </div>
            )}
            {phase === "failed" && (
              <div className="qsys-prog-t qsys-prog-t--f">
                <QsIcon name="alert" />
                <span>
                  {lastPercent ? (
                    rich(t2("{stopped} at {percent}"), {
                      stopped: <b>{t2("Download stopped")}</b>,
                      percent: <span className="qsys-num">{`${lastPercent}%`}</span>,
                    })
                  ) : (
                    <b>{t2("Download stopped")}</b>
                  )}
                </span>
                {update?.state === "error" && update.message && (
                  <span className="qsys-prog-r" title={update.message}>
                    {update.message.length > 40 ? `${update.message.slice(0, 40)}…` : update.message}
                  </span>
                )}
              </div>
            )}
            <div
              className={`qsys-bar2${phase === "ready" ? " qsys-bar2--done" : phase === "failed" ? " qsys-bar2--failed" : ""}`}
              style={{ "--p": `${phase === "ready" ? 100 : percent2}%` }}
            >
              <i />
            </div>
          </div>
        </div>
        <div className="qsys-acts qsys-blk">
          {phase === "failed" ? (
            <a className="qsys-btn qsys-btn--lg qsys-btn--pri" href={WEBSITE_URL} target="_blank" rel="noreferrer">
              <QsIcon name="dl" />
              {t2("Get it from HypeMyStream.com")}
              <EnterCap />
            </a>
          ) : (
            <button
              type="button"
              className="qsys-btn qsys-btn--lg qsys-btn--pri"
              onClick={onRestart}
              disabled={phase !== "ready"}
            >
              <QsIcon name="refresh" />
              {t2("Restart and update")}
              {phase === "ready" && <EnterCap />}
            </button>
          )}
          {phase !== "failed" && (
            <span className="qsys-cnt">
              {phase === "ready" ? t2("Takes about a minute") : t2("Ready in a few seconds")}
            </span>
          )}
        </div>
        {phase === "ready" && (
          <a className="qsys-help qsys-help--site qsys-mt-s" href={WEBSITE_URL} target="_blank" rel="noreferrer">
            <span className="qsys-dc">
              <QsIcon name="dl" />
            </span>
            <span className="qsys-help-tx">
              <b>{t2("Update won’t install?")}</b>
              <span>{t2("Download the latest version from our website instead.")}</span>
            </span>
            <span className="qsys-help-go">
              {WEBSITE_HOST}
              <QsIcon name="ext" />
            </span>
          </a>
        )}
        <QuitFooter
          why={t2("The app can’t connect until it’s updated.")}
          right={
            <a className="qsys-cfoot-link" href={DISCORD_URL} target="_blank" rel="noreferrer">
              <QsIcon name="discord" />
              {t2("Help on Discord")}
            </a>
          }
        />
      </section>
    </SystemFrame>
  );
}

const SLOW_MS = 12000;

export function QuietBootScreen({ phase, slow: forceSlow }) {
  const t2 = useT();
  const [slow, setSlow] = useState(Boolean(forceSlow));
  useEffect(() => {
    if (forceSlow) return;
    const id = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(id);
  }, [forceSlow]);
  const steps = [
    { id: "start", label: t2("Starting up"), state: "done" },
    { id: "account", label: t2("Account"), state: phase === "account" ? "now" : "done" },
    { id: "games", label: t2("Your games"), state: phase === "games" ? "now" : "todo" },
  ];
  return (
    <SystemFrame wall="none" hideVersion>
      <div className="qsys-boot">
        <div className="qsys-logo" aria-hidden="true">
          <span className="qsys-logo-track" />
          <span className="qsys-logo-orb" />
          <QsMark />
        </div>
        <div className="qsys-wmk">HypeMyStream</div>
        <output className="qsys-sr">
          {phase === "account" ? t2("Checking your account…") : t2("Loading your games…")}
        </output>
        <div className="qsys-steps" aria-hidden="true">
          {steps.map((step, i) => (
            <Fragment key={step.id}>
              {i > 0 && <span className="qsys-st-ln" />}
              <span className={`qsys-st${step.state === "now" ? " qsys-st--now" : ""}`}>
                {step.state === "done" && <QsIcon name="check" />}
                {step.state === "now" && <span className="qsys-st-nd" />}
                {step.state === "todo" && <span className="qsys-st-o" />}
                {step.label}
              </span>
            </Fragment>
          ))}
        </div>
        {slow && (
          <div className="qsys-slow">
            <QsIcon name="clock" />
            <div className="qsys-slow-tx">
              <b>{t2("Taking longer than usual")}</b>
              <span>{t2("Still connecting to HypeMyStream. We’ll keep trying.")}</span>
            </div>
            <button
              type="button"
              className="qsys-btn qsys-btn--sm qsys-btn--ghost"
              onClick={() => {
                try {
                  window.api.quitApp();
                } catch {}
              }}
            >
              <QsIcon name="power" />
              {t2("Quit")}
            </button>
          </div>
        )}
      </div>
    </SystemFrame>
  );
}
