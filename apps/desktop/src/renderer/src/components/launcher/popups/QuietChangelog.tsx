import { useId, useRef, useMemo, useState } from "react";
import { Markdown } from "../../Markdown";
import { Art, squareArt } from "../art";
import { QuietSheet, CloseButton, SheetFooter, QueueStatus } from "./QuietSheet";
import { releaseDate, targetOf, notesPreview } from "./changelog-seen";
import { useFold, FoldButton } from "./fold";
import { PopIcon } from "./icons";
import { welcomeQueueText } from "./welcome-text";
import { tCount } from "@hms/i18n";
import { useT, useLocale } from "@hms/i18n/react";

const BADGE = {
  feature: "New",
  improvement: "Improved",
  fix: "Fixed",
};

export function QuietChangelog({
  releases,
  gamesById,
  mode,
  title,
  since,
  queue,
  onClose,
  onSeeAll,
  onOpenGame,
  onReadNotes,
}) {
  const t2 = useT();
  const locale = useLocale();
  const titleId = useId();
  const ledeId = useId();
  const listRef = useRef(null);
  const fold = useFold(listRef, releases.length, 52);
  const dayFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" }),
    [locale],
  );
  const formatDay = (value) => {
    const date = releaseDate(value);
    return date ? dayFormat.format(date) : value;
  };
  const gameTargets = [...new Set(releases.map(targetOf).filter((target) => target !== "desktop"))];
  const hasApp = releases.some((r) => targetOf(r) === "desktop");
  const art = gameTargets
    .map((id) => gamesById.get(id))
    .map((game2) => game2?.bannerUrl ?? game2?.posterUrl ?? null)
    .filter((src) => Boolean(src))
    .slice(0, 3);
  const lede =
    mode === "history"
      ? undefined
      : mode === "all"
        ? t2("Every update to the app and your games, newest first.")
        : hasApp && gameTargets.length > 0
          ? tCount(
              gameTargets.length,
              "The app updated itself and {count} of your games got new events and fixes.",
              "The app updated itself and {count} of your games got new events and fixes.",
            )
          : hasApp
            ? t2("The app updated itself with new features and fixes.")
            : tCount(
                gameTargets.length,
                "{count} of your games got new events and fixes.",
                "{count} of your games got new events and fixes.",
              );
  return (
    <QuietSheet
      size="l"
      labelledBy={titleId}
      describedBy={lede ? ledeId : undefined}
      onEscape={onClose}
      className="qp-cl"
    >
      <header className="qp-art">
        <div className="qp-art-bg" aria-hidden="true">
          {art.map((src) => (
            <img key={src} src={src} alt="" />
          ))}
        </div>
        <div className="qp-art-in">
          <span className="qp-mk" aria-hidden="true">
            <PopIcon name="bolt" />
          </span>
          <div className="qp-sh-tx">
            {mode === "welcome" && since && (
              <div className="qp-k">{t2("Since {date}", { date: formatDay(since) })}</div>
            )}
            <h2 id={titleId}>{mode === "history" && title ? title : t2("What's new")}</h2>
            {lede && <p id={ledeId}>{lede}</p>}
          </div>
        </div>
        <CloseButton onClick={onClose} />
      </header>
      <div className="qp-sb qp-cl-body">
        <div ref={listRef} className={`qp-cl-list ${fold.className}`} onScroll={fold.onScroll}>
          {releases.slice(0, fold.shown).map((release) => (
            <ReleaseCard
              key={`${targetOf(release)}-${release.version}-${release.id ?? ""}`}
              release={release}
              game={gamesById.get(targetOf(release))}
              day={formatDay(release.date)}
              onOpenGame={onOpenGame}
              onReadNotes={onReadNotes}
              onResize={fold.remeasure}
            />
          ))}
          {fold.folds && (
            <FoldButton
              className="qp-more--dash"
              open={fold.open}
              hiddenCount={fold.hiddenCount}
              onToggle={fold.toggle}
              moreLabel={t2("+{count} more updates", { count: fold.hiddenCount })}
            />
          )}
        </div>
      </div>
      <SheetFooter>
        {queue && queue.total > 1 && <QueueStatus {...welcomeQueueText(queue, t2)} />}
        <span className="qp-sp" />
        {onSeeAll && (
          <button type="button" className="qp-btn qp-ghost" onClick={onSeeAll}>
            {t2("See all in News & updates")}
            <PopIcon name="arrow" />
          </button>
        )}
        <button type="button" className="qp-btn qp-pri" onClick={onClose}>
          {t2("Got it")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}

function ReleaseCard({ release, game: game2, day, onOpenGame, onReadNotes, onResize }) {
  const t2 = useT();
  const [moreOpen, setMoreOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const isApp = targetOf(release) === "desktop";
  const entries = release.entries;
  const cut = entries.length > 3 ? 2 : entries.length;
  const shown = moreOpen ? entries : entries.slice(0, cut);
  const body = release.body?.trim() || null;
  const name2 = isApp ? t2("HypeMyStream app") : (game2?.name ?? "");
  return (
    <article className={`qp-rel${isApp ? " qp-rel--app" : ""}`} data-fold-item="">
      {isApp || !game2 ? (
        <span className="qp-rel-ic qp-rel-ic--app" aria-hidden="true">
          <PopIcon name="bolt" />
        </span>
      ) : (
        <Art src={squareArt(game2)} name={game2.name} className="qp-rel-ic" />
      )}
      <div className="qp-rel-main">
        <div className="qp-rel-hd">
          <b>{name2}</b>
          <span className="qp-ver">
            <PopIcon name="refresh" />v{release.version}
          </span>
          <span className="qp-dt">{day}</span>
        </div>
        {entries.length > 0 && (
          <ul className="qp-ent">
            {shown.map((entry, index) => (
              <li key={`${entry.type}-${index}`}>
                <span className={`qp-bdg qp-bdg--${entry.type}`}>{t2(BADGE[entry.type])}</span>
                <span>{entry.text}</span>
              </li>
            ))}
            {entries.length > cut && (
              <li className="qp-mrw">
                <button
                  type="button"
                  className="qp-mr"
                  aria-expanded={moreOpen}
                  onClick={() => {
                    setMoreOpen((o) => !o);
                    onResize();
                  }}
                >
                  {moreOpen ? t2("Show fewer") : t2("+{count} more changes", { count: entries.length - cut })}
                </button>
              </li>
            )}
          </ul>
        )}
        {body && entries.length === 0 && !notesOpen && <p className="qp-notes">{notesPreview(body)}</p>}
        {body && notesOpen && (
          <div className="qp-notes-full">
            <Markdown>{body}</Markdown>
          </div>
        )}
        {body && (
          <button
            type="button"
            className="qp-rn"
            aria-expanded={onReadNotes ? undefined : notesOpen}
            onClick={() => {
              if (onReadNotes) onReadNotes(release);
              else {
                setNotesOpen((o) => !o);
                onResize();
              }
            }}
          >
            {notesOpen ? t2("Hide notes") : t2("Read notes")}
            <PopIcon name={onReadNotes ? "arrow" : notesOpen ? "down" : "arrow"} />
          </button>
        )}
      </div>
      {!isApp && game2 && onOpenGame ? (
        <button type="button" className="qp-btn qp-sec qp-sm qp-rel-act" onClick={() => onOpenGame(game2.id)}>
          {t2("Open")}
        </button>
      ) : (
        <span />
      )}
    </article>
  );
}
