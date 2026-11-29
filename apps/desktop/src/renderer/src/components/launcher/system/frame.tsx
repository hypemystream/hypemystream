import { useMemo } from "react";
import { QsMark, QsIcon } from "./icons";
import { useElapsed, isLiveOn, useAppVersionInfo } from "./runtime";
import { readShowcase, showcasePoster } from "./showcase";
import { useT } from "@hms/i18n/react";

function wallColumns(posters) {
  return Array.from({ length: 9 }, (_, c) => ({
    id: `col-${c}`,
    cells: Array.from({ length: 4 }, (_2, r) => ({
      id: `cell-${c}-${r}`,
      src: posters[(c * 5 + r * 3) % posters.length],
    })),
  }));
}

export function PosterWall({ games, tone = "warm" }) {
  const list = useMemo(() => games ?? readShowcase(), [games]);
  const posters = useMemo(() => list.map(showcasePoster).filter((p) => Boolean(p)), [list]);
  if (posters.length === 0) return null;
  return (
    <div className={`qsys-wall${tone === "mono" ? " qsys-wall--mono" : ""}`} aria-hidden="true">
      <div className="qsys-tilt">
        {wallColumns(posters).map((col) => (
          <div key={col.id} className="qsys-tilt-col">
            {col.cells.map((cell) => (
              <img key={cell.id} src={cell.src} alt="" draggable={false} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function QsBrand({ version }) {
  return (
    <div className="qsys-brand">
      <QsMark />
      <span>HypeMyStream</span>
      {version && <span className="qsys-ver qsys-num">{version}</span>}
    </div>
  );
}

export function LiveChip({ live }) {
  const t2 = useT();
  const elapsed = useElapsed(live.startedAt);
  if (!isLiveOn(live)) return null;
  return (
    <span className="qsys-schip qsys-schip--live">
      <span className="qsys-dot qsys-dot--live" aria-hidden="true" />
      <span className="qsys-schip-t qsys-num">
        {t2("LIVE")}
        {elapsed && ` ${elapsed}`}
      </span>
      <small>{elapsed ? t2("still running") : `· ${t2("still running")}`}</small>
    </span>
  );
}

export function LiveBand({ title, children }) {
  const t2 = useT();
  return (
    <div className="qsys-liveband">
      <span className="qsys-lpill">
        <span className="qsys-dot qsys-dot--live" aria-hidden="true" />
        {t2("LIVE")}
      </span>
      <div className="qsys-liveband-tx">
        <b>{title}</b>
        <span>{children}</span>
      </div>
    </div>
  );
}

export function SystemFrame({ chip, wall = "warm", hideVersion, className, children }) {
  const { label: label2 } = useAppVersionInfo();
  return (
    <div className={`qsys-screen${className ? ` ${className}` : ""}`}>
      {wall !== "none" && <PosterWall tone={wall === "mono" ? "mono" : "warm"} />}
      <div className={`qsys-scrim${wall === "mono" ? " qsys-scrim--cool" : ""}`} aria-hidden="true" />
      <header className="qsys-sysbar">
        <QsBrand version={hideVersion ? null : label2} />
        <span className="qsys-sp" />
        {chip}
      </header>
      <main className="qsys-stage">{children}</main>
    </div>
  );
}

export function QsGlyph({ children, progress, amber, tone }) {
  return (
    <div className="qsys-hg">
      {progress != null && (
        <span
          className={`qsys-arc${amber ? " qsys-arc--amber" : ""}`}
          style={{ "--p": Math.max(0, Math.min(100, progress)) }}
        />
      )}
      <span className={`qsys-tile${tone ? ` qsys-tile--${tone}` : ""}`}>{children}</span>
    </div>
  );
}

export function DiscordTile({ title, children, href, cta }) {
  return (
    <a className="qsys-help" href={href} target="_blank" rel="noreferrer">
      <span className="qsys-dc">
        <QsIcon name="discord" />
      </span>
      <span className="qsys-help-tx">
        <b>{title}</b>
        <span>{children}</span>
      </span>
      <span className="qsys-help-go">
        {cta}
        <QsIcon name="ext" />
      </span>
    </a>
  );
}

export function QuitFooter({ why, right }) {
  const t2 = useT();
  return (
    <footer className="qsys-cfoot">
      <button
        type="button"
        className="qsys-q"
        onClick={() => {
          try {
            window.api.quitApp();
          } catch {}
        }}
      >
        <QsIcon name="power" />
        {t2("Quit")}
      </button>
      <span className="qsys-why">{why}</span>
      {right}
    </footer>
  );
}
