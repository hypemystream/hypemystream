import { jsxs, jsx } from "react/jsx-runtime";
import { useState, useRef, useEffect } from "react";
import { QsIcon, DISCORD_URL } from "./icons";
import { rich } from "./rich";
import {
  useLiveSnapshot,
  useAppVersionInfo,
  classifyError,
  isLiveOn,
  showcaseName,
  probeServers,
  errorFacts,
  errorLine,
  whenLabel,
  platformLabel,
  reportCaughtError,
} from "./runtime";
import { TechDetails, CopyDetailsButton, detailsText } from "./screens";
import { useT, useLocale } from "@hms/i18n/react";
import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { ErrorBoundary } from "react-error-boundary";

function CrackedPageArt() {
  return (
    <svg viewBox="0 0 150 116" aria-hidden="true">
      <defs>
        {jsxs("linearGradient", {
          id: "qsys-pgf",
          x1: "0",
          y1: "0",
          x2: ".3",
          y2: "1",
          children: [<stop offset="0" stopColor="#3A3C44" />, <stop offset="1" stopColor="#22242A" />],
        })}
        {jsxs("linearGradient", {
          id: "qsys-pgb",
          x1: "0",
          y1: "0",
          x2: "0",
          y2: "1",
          children: [<stop offset="0" stopColor="#2A2C32" />, <stop offset="1" stopColor="#18191D" />],
        })}
        {jsxs("radialGradient", {
          id: "qsys-glw",
          children: [
            <stop offset="0" stopColor="#F08A24" stopOpacity=".55" />,
            <stop offset="1" stopColor="#F08A24" stopOpacity="0" />,
          ],
        })}
        {jsx("clipPath", { id: "qsys-cl", children: <path d="M0-20H78L74 6 82 26 72 44 81 62 74 80 78 140H0z" /> })}
        {jsx("clipPath", { id: "qsys-cr", children: <path d="M78-20H170V140H78L74 80 81 62 72 44 82 26 74 6z" /> })}
        <g id="qsys-pg">
          <rect x="38" y="6" width="80" height="98" rx="13" fill="url(#qsys-pgf)" stroke="rgba(255,255,255,.2)" />
          <path d="M38.5 26h79" stroke="rgba(255,255,255,.1)" />
          <circle cx="49" cy="16" r="2.6" fill="rgba(255,255,255,.28)" />
          <circle cx="57" cy="16" r="2.6" fill="rgba(255,255,255,.2)" />
          <circle cx="65" cy="16" r="2.6" fill="rgba(255,255,255,.14)" />
          <rect x="48" y="35" width="28" height="22" rx="5" fill="rgba(240,138,36,.32)" />
          <rect x="82" y="37" width="26" height="6" rx="3" fill="rgba(255,255,255,.22)" />
          <rect x="82" y="48" width="18" height="6" rx="3" fill="rgba(255,255,255,.13)" />
          <rect x="48" y="66" width="60" height="6" rx="3" fill="rgba(255,255,255,.15)" />
          <rect x="48" y="78" width="44" height="6" rx="3" fill="rgba(255,255,255,.11)" />
          <rect x="48" y="90" width="22" height="7" rx="3.5" fill="#F08A24" />
        </g>
      </defs>
      <ellipse cx="78" cy="56" rx="54" ry="50" fill="url(#qsys-glw)" />
      <rect
        x="44"
        y="12"
        width="78"
        height="96"
        rx="13"
        fill="url(#qsys-pgb)"
        stroke="rgba(255,255,255,.09)"
        transform="rotate(9 83 60)"
      />
      <path
        d="M78 -2 74 6 82 26 72 44 81 62 74 80 77 106"
        fill="none"
        stroke="#F5A55A"
        strokeWidth="2"
        strokeLinejoin="round"
        opacity=".85"
      />
      <g clipPath="url(#qsys-cl)" transform="rotate(-4 38 104)">
        <use href="#qsys-pg" />
      </g>
      <g transform="rotate(7 118 104) translate(5 -1)">
        <g clipPath="url(#qsys-cr)">
          <use href="#qsys-pg" />
        </g>
      </g>
    </svg>
  );
}
function CutCloudArt() {
  return (
    <svg viewBox="0 0 150 116" aria-hidden="true">
      <defs>
        {jsxs("linearGradient", {
          id: "qsys-cdf",
          x1: "0",
          y1: "0",
          x2: ".3",
          y2: "1",
          children: [<stop offset="0" stopColor="#3A3C44" />, <stop offset="1" stopColor="#22242A" />],
        })}
        {jsxs("radialGradient", {
          id: "qsys-cglw",
          children: [
            <stop offset="0" stopColor="#F08A24" stopOpacity=".42" />,
            <stop offset="1" stopColor="#F08A24" stopOpacity="0" />,
          ],
        })}
      </defs>
      <ellipse cx="75" cy="58" rx="56" ry="48" fill="url(#qsys-cglw)" />
      <g transform="translate(77 58) scale(1.22) translate(-77 -58)">
        <path
          d="M44 88h62a20 20 0 0 0 2.6-39.8A30 30 0 0 0 51 54.6 17 17 0 0 0 44 88z"
          fill="url(#qsys-cdf)"
          stroke="rgba(255,255,255,.2)"
        />
        <path
          d="M58 46a20 20 0 0 1 16-6"
          fill="none"
          stroke="rgba(255,255,255,.16)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <path d="M24 12l104 92" stroke="#141518" strokeWidth="9" strokeLinecap="round" />
      <path d="M24 12l104 92" stroke="#F5A55A" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
const PAGE_RETRY_S = 10;
function QuietPageError({
  pageTitle,
  error: error2,
  onRetry,
  onBack,
  backLabel,
  onReport,
  live: liveOverride,
  liveGameName,
  at: at2,
  detailsOpen,
}) {
  const t2 = useT();
  const locale = useLocale();
  const ipcLive = useLiveSnapshot();
  const live = liveOverride ?? ipcLive;
  const { label: version } = useAppVersionInfo();
  const [when2] = useState(() => at2 ?? new Date());
  const titleRef = useRef(null);
  const retry = useRef(onRetry);
  retry.current = onRetry;
  const conn = classifyError(error2) !== "bug";
  const isLive = isLiveOn(live);
  const game2 = liveGameName ?? showcaseName(live.gameId);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!conn || liveOverride) return;
    let alive = true;
    let timer = 0;
    const tick = async () => {
      if (await probeServers()) {
        if (alive) retry.current();
      } else if (alive) {
        timer = window.setTimeout(tick, PAGE_RETRY_S * 1000);
      }
    };
    timer = window.setTimeout(tick, PAGE_RETRY_S * 1000);
    const onUp = () => {
      window.clearTimeout(timer);
      void tick();
    };
    window.addEventListener("online", onUp);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.removeEventListener("online", onUp);
    };
  }, [conn, liveOverride]);
  const facts = errorFacts(error2);
  const rows = [
    { label: t2("Error"), value: errorLine(facts), mono: true },
    ...(facts.requestId ? [{ label: t2("Request"), value: facts.requestId, mono: true }] : []),
    { label: t2("Page"), value: pageTitle },
    { label: t2("When"), value: whenLabel(when2, locale) },
    { label: t2("App"), value: [version, platformLabel()].filter(Boolean).join(" · ") },
  ];
  const page = <b>{pageTitle}</b>;
  return (
    <div className="qsys-pageerr" data-kind={conn ? "conn" : "bug"}>
      <div className="qsys-head">
        {onBack && (
          <button type="button" className="qsys-back" onClick={onBack}>
            <QsIcon name="left" />
            {backLabel ?? t2("Back")}
          </button>
        )}
        <h1>{pageTitle}</h1>
        <span className="qsys-head-sub">{conn ? t2("Waiting for a connection") : t2("This page couldn’t open")}</span>
      </div>
      <section className="qsys-pnl" role="alert" aria-labelledby="qsys-page-err-t">
        <div className="qsys-state">
          <div className="qsys-art">{conn ? <CutCloudArt /> : <CrackedPageArt />}</div>
          <h2 id="qsys-page-err-t" ref={titleRef} tabIndex={-1}>
            {conn ? t2("{page} needs a connection", { page: pageTitle }) : t2("Something went wrong")}
          </h2>
          <p className="qsys-lede">
            {conn
              ? t2(
                  "This page loads from HypeMyStream, and we can’t reach it right now. It opens by itself the moment the connection is back.",
                )
              : rich(
                  t2(
                    "{page} ran into a problem and couldn’t open. Everything else still works — try again, or pick another tab above.",
                  ),
                  {
                    page,
                  },
                )}
          </p>
          <div className="qsys-acts">
            <button type="button" className="qsys-btn qsys-btn--lg qsys-btn--pri" onClick={onRetry}>
              <QsIcon name="refresh" />
              {t2("Try again")}
            </button>
            {!conn && (
              <button
                type="button"
                className="qsys-btn qsys-btn--lg qsys-btn--sec"
                onClick={() => window.location.reload()}
              >
                <QsIcon name="reload" />
                {t2("Reload app")}
              </button>
            )}
          </div>
          <p className="qsys-hint">
            {conn
              ? rich(t2("No need to reload: we keep checking, and {retry} checks right now."), {
                  retry: <b>{t2("Try again")}</b>,
                })
              : rich(t2("{retry} reopens this page. {reload} restarts the window."), {
                  retry: <b>{t2("Try again")}</b>,
                  reload: <b>{t2("Reload app")}</b>,
                })}
            {!conn && isLive && ` ${t2("Your LIVE keeps running either way.")}`}
          </p>
          <TechDetails
            rows={rows}
            defaultOpen={detailsOpen}
            note={t2("Saved to your session log, so a bug report includes it.")}
            actions={
              <>
                <CopyDetailsButton text={detailsText(rows)} />
                {onReport && (
                  <button type="button" className="qsys-btn qsys-btn--sm qsys-btn--sec" onClick={onReport}>
                    <QsIcon name="bug" />
                    {t2("Report this")}
                  </button>
                )}
              </>
            }
          />
          <div className={`qsys-assure${isLive ? "" : " qsys-assure--two"}`}>
            {isLive && (
              <div className="qsys-at qsys-at--live">
                <span className="qsys-lpill">
                  <span className="qsys-dot qsys-dot--live" aria-hidden="true" />
                  {t2("LIVE")}
                </span>
                <div className="qsys-at-tx">
                  {conn ? (
                    <>
                      <b>{t2("Your LIVE stays on")}</b>
                      <span>{t2("Gifts pick up again by themselves once you’re back.")}</span>
                    </>
                  ) : (
                    <>
                      <b>{t2("You’re still LIVE")}</b>
                      <span>
                        {game2
                          ? t2("Gifts keep firing in {game} while this page is down.", { game: game2 })
                          : t2("Gifts keep firing while this page is down.")}
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}
            <div className="qsys-at qsys-at--ok">
              <span className="qsys-at-ic">
                <QsIcon name="cloudOk" />
              </span>
              <div className="qsys-at-tx">
                <b>{t2("Nothing you set up is lost")}</b>
                <span>{t2("Sounds, gift events and settings are saved to your account.")}</span>
              </div>
            </div>
            <a className="qsys-at qsys-at--help" href={DISCORD_URL} target="_blank" rel="noreferrer">
              <span className="qsys-at-ic">
                <QsIcon name="discord" />
              </span>
              <div className="qsys-at-tx">
                {conn ? (
                  <>
                    <b>{t2("Is it just you?")}</b>
                    <span>{t2("We post outages on Discord first. Check it on your phone.")}</span>
                  </>
                ) : (
                  <>
                    <b>{t2("Keeps happening?")}</b>
                    <span>{t2("Ask us on Discord — a real person answers.")}</span>
                  </>
                )}
              </div>
              <QsIcon name="ext" className="qsys-at-ext" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

export function QuietPageBoundary({ children, pageTitle, onBack, backLabel, onReport, resetKey }) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          resetKeys={[resetKey]}
          onError={(error2) => reportCaughtError(error2, `page: ${pageTitle}`)}
          fallbackRender={({ error: error2, resetErrorBoundary }) => (
            <QuietPageError
              pageTitle={pageTitle}
              error={error2}
              onRetry={resetErrorBoundary}
              onBack={onBack}
              backLabel={backLabel}
              onReport={onReport}
            />
          )}
        >
          {children}
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
