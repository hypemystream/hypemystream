import { QsIcon, DISCORD_URL } from "./icons";
import { errorFacts, errorLine, clockTime } from "./runtime";
import { CopyDetailsButton } from "./screens";
import { useT, useLocale } from "@hms/i18n/react";

export function QsPanelLoading({ rows = 3, label: label2 }) {
  const t2 = useT();
  const items2 = Array.from({ length: Math.max(1, Math.min(8, rows)) }, (_, i) => `sk-${i}`);
  return (
    <div className="qsys-pstate" aria-busy="true">
      <div className="qsys-sk" aria-hidden="true">
        {items2.map((id) => (
          <div key={id} className="qsys-skr">
            <i className="qsys-sk-c" />
            <i className="qsys-sk-a" />
            <i className="qsys-sk-b" />
          </div>
        ))}
      </div>
      <output className="qsys-skwait">
        <span className="qsys-spin" aria-hidden="true" />
        {label2 ?? t2("Loading…")}
      </output>
    </div>
  );
}

export function QsPanelError({ title, body, error: error2, onRetry, retrying }) {
  const t2 = useT();
  const facts = error2 === undefined ? null : errorFacts(error2);
  return (
    <div className="qsys-pstate" role="alert">
      <div className="qsys-ps">
        <span className="qsys-ps-gi">
          <QsIcon name="cloudAlert" />
        </span>
        <p className="qsys-ps-t">{title}</p>
        <p className="qsys-ps-p">{body ?? t2("Check your connection and try again. Nothing was changed.")}</p>
        <div className="qsys-ps-row">
          <button type="button" className="qsys-btn qsys-btn--sm qsys-btn--pri" onClick={onRetry} disabled={retrying}>
            {retrying ? <span className="qsys-spin" aria-hidden="true" /> : <QsIcon name="refresh" />}
            {t2("Try again")}
          </button>
          {facts && (
            <CopyDetailsButton
              text={[
                `${t2("Error")}: ${errorLine(facts)}`,
                ...(facts.requestId ? [`${t2("Request")}: ${facts.requestId}`] : []),
              ].join("\n")}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function QsInlineAlert({ tone, icon, title, children, actions, onDismiss }) {
  const t2 = useT();
  return (
    <div className={`qsys-alert qsys-alert--${tone}`} role={tone === "bad" ? "alert" : "status"}>
      <span className="qsys-alert-ai">
        <QsIcon name={icon ?? (tone === "bad" ? "alert" : "info")} />
      </span>
      <div className="qsys-alert-tx">
        <b>{title}</b>
        {children && <span>{children}</span>}
        {actions && <div className="qsys-alert-row">{actions}</div>}
      </div>
      {onDismiss && (
        <button type="button" className="qsys-alert-x" aria-label={t2("Dismiss")} onClick={onDismiss}>
          <QsIcon name="x" />
        </button>
      )}
    </div>
  );
}

export function QsConnectionNotice({ cause, since, until, onRetry, retrying }) {
  const t2 = useT();
  const locale = useLocale();
  const tag =
    cause === "net" ? t2("Connection lost") : cause === "server" ? t2("Servers not responding") : t2("Maintenance");
  const when2 =
    cause === "maintenance"
      ? until
        ? t2("Until {time}", { time: clockTime(until, locale) })
        : null
      : since
        ? t2("Since {time}", { time: clockTime(since, locale) })
        : null;
  return (
    <section className="qsys-notice" aria-label={tag}>
      <span className="qsys-notice-tile">
        <QsIcon name={cause === "net" ? "wifiOff" : cause === "server" ? "server" : "wrench"} />
      </span>
      <div className="qsys-notice-copy">
        <div className="qsys-notice-eb">
          <span className="qsys-notice-tag">{tag}</span>
          {when2 && (
            <>
              <span className="qsys-notice-sep" aria-hidden="true" />
              <span className="qsys-num">{when2}</span>
            </>
          )}
        </div>
        <div className="qsys-notice-hl">
          {cause === "net"
            ? t2("You’re offline.")
            : cause === "server"
              ? t2("It’s not you, it’s us.")
              : t2("We’re upgrading our servers.")}{" "}
          <span>
            {cause === "maintenance"
              ? t2("Gifts pick up again by themselves when we’re done.")
              : cause === "net"
                ? t2("Gifts pick up again by themselves once you’re back.")
                : t2("Gifts pick up again by themselves once we’re back.")}
          </span>
        </div>
      </div>
      <div className="qsys-notice-act">
        {cause === "maintenance" ? (
          <a className="qsys-btn qsys-btn--sm qsys-btn--glass" href={DISCORD_URL} target="_blank" rel="noreferrer">
            <QsIcon name="discord" />
            {t2("Open Discord")}
          </a>
        ) : (
          onRetry && (
            <button
              type="button"
              className="qsys-btn qsys-btn--sm qsys-btn--glass"
              onClick={onRetry}
              disabled={retrying}
            >
              {retrying ? <span className="qsys-spin" aria-hidden="true" /> : <QsIcon name="refresh" />}
              {t2("Try now")}
            </button>
          )
        )}
      </div>
    </section>
  );
}

export function QsGameMaintenance({
  gameName,
  posterUrl,
  artUrl,
  liveGameName,
  onBackToLibrary,
  onPickAnother,
  compact: compact2,
}) {
  const t2 = useT();
  const art = artUrl ?? posterUrl;
  return (
    <div className={`qsys-gm${compact2 ? " qsys-gm--compact" : ""}`}>
      {art && <img className="qsys-gm-art" src={art} alt="" draggable={false} />}
      <section className="qsys-gm-card" aria-labelledby="qsys-gm-t">
        <div className="qsys-gm-top">
          <span className="qsys-gm-cap">
            {posterUrl && <img src={posterUrl} alt="" draggable={false} />}
            <span className="qsys-gm-wr">
              <QsIcon name="wrench" />
            </span>
          </span>
          <div className="qsys-gm-nm">
            <b>{gameName}</b>
            <span className="qsys-chip qsys-chip--warn">
              <span className="qsys-dot qsys-dot--warn" aria-hidden="true" />
              {t2("Down for Maintenance")}
            </span>
          </div>
        </div>
        <h2 id="qsys-gm-t">{t2("This game is getting an update")}</h2>
        <p className="qsys-lede">
          {t2(
            "We’re updating this game’s mod, so it can’t take gifts for now. Your gift events for it are saved, and it’s back soon.",
          )}
        </p>
        {liveGameName && (
          <div className="qsys-rows">
            <div className="qsys-rw">
              <span className="qsys-rw-ic">
                <QsIcon name="gift" />
              </span>
              <div className="qsys-rw-tx">
                <b>{t2("Your LIVE")}</b>
              </div>
              <span className="qsys-vd">
                {t2("Gifts still go to")}
                <b>{liveGameName}</b>
              </span>
            </div>
          </div>
        )}
        <div className="qsys-acts">
          <button type="button" className="qsys-btn qsys-btn--lg qsys-btn--sec" onClick={onBackToLibrary}>
            <QsIcon name="lib" />
            {t2("Back to Library")}
          </button>
          {onPickAnother && (
            <button type="button" className="qsys-btn qsys-btn--lg qsys-btn--ghost" onClick={onPickAnother}>
              <QsIcon name="swap" />
              {t2("Pick another game")}
            </button>
          )}
        </div>
        <a className="qsys-gm-dl" href={DISCORD_URL} target="_blank" rel="noreferrer">
          <QsIcon name="discord" />
          {t2("Updates on Discord")}
        </a>
      </section>
    </div>
  );
}

export function QsSaveError({ onRetry, label: label2 }) {
  const t2 = useT();
  return (
    <span className="qsys-fstat" role="alert">
      <QsIcon name="alert" />
      {label2 ?? t2("Couldn’t save")}
      {onRetry && (
        <>
          {" · "}
          <button type="button" onClick={onRetry}>
            {t2("Retry")}
          </button>
        </>
      )}
    </span>
  );
}

export function QsCopyFailed() {
  const t2 = useT();
  return (
    <output className="qsys-fstat qsys-fstat--quiet">
      <QsIcon name="copy" />
      {t2("Couldn’t copy · select it and press Ctrl+C")}
    </output>
  );
}
