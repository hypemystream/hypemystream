import { useRef, useState, useEffect, useLayoutEffect, useMemo } from "react";
import { isModUpdateAvailable } from "../../../../../shared/update-check";
import { gameCommandOpts } from "../../../data/mappings";
import { setupOpts } from "../../../data/setup";
import { Markdown } from "../../Markdown";
import { posterArt, Art } from "../art";
import { Toggle } from "../settings/AccountPanel";
import { NIcon } from "./NewsIcons";
import {
  useNewsEnv,
  useDates,
  useTargetName,
  useFitted,
  GameIcon,
  GameArt,
  OwnStatus,
  GameAction,
  Img,
  Fan,
  BrandMark,
  Entries,
} from "./NewsParts";
import { fitIndex, fitPosters, fitHistory } from "./news-fit";
import { shortName } from "./news-format";
import { monthKey, splitNotes, keyed, parseDay } from "./news-model";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

const DISCORD_URL = "https://discord.hypemystream.com";

export function ReaderIndex({ items, total, start, current, mine, onMine, onStart, onOpen }) {
  const t = useT();
  const env = useNewsEnv();
  const { day, month } = useDates();
  const name = useTargetName();
  const listRef = useRef(null);
  const [shown, setShown] = useState(0);
  const slice = items.slice(start, start + 40);
  useFitted(listRef, () => {
    if (listRef.current) setShown(fitIndex(listRef.current));
  });
  const currentAt = items.findIndex((i) => i.key === current);
  const fill = useRef({ key: "", growing: false, done: false });
  useEffect(() => {
    const list = listRef.current;
    if (!list || shown <= 0 || currentAt < 0) return;
    const visibleRows = Array.from(list.querySelectorAll(".qn-it")).filter((b) => !b.closest("li")?.hidden).length;
    const key = `${current}:${items.length}:${list.clientHeight}`;
    if (fill.current.key !== key) fill.current = { key, growing: false, done: false };
    const f = fill.current;
    const outOfWindow = currentAt < start || currentAt >= start + visibleRows;
    const endCut = start + visibleRows < items.length;
    if (f.growing && (outOfWindow || endCut)) {
      f.growing = false;
      f.done = true;
      onStart(start + 1);
      return;
    }
    if (outOfWindow) {
      onStart(Math.max(0, currentAt - 1));
      return;
    }
    if (f.done || start === 0 || endCut) return;
    const rows2 = Array.from(list.children).filter((c) => !c.hidden);
    const last = rows2[rows2.length - 1];
    const rowH = list.querySelector("li:not(.qn-gh)")?.offsetHeight ?? 52;
    const free = last ? list.clientHeight - (last.offsetTop + last.offsetHeight) : 0;
    if (free >= rowH + 2) {
      f.growing = true;
      onStart(start - 1);
    } else f.done = true;
  }, [shown, start, currentAt, current, items.length, onStart]);
  const rows = [];
  let lastMonth = "";
  for (const item of slice) {
    const m = monthKey(item.time);
    if (m !== lastMonth) {
      rows.push(
        <li key={`h:${m}`} className={`qn-gh${rows.length === 0 ? " is-top" : ""}`}>
          {month(m)}
        </li>,
      );
      lastMonth = m;
    }
    const isPost = item.kind === "post";
    const game = item.kind === "release" ? item.game : null;
    rows.push(
      <li key={item.key}>
        <button
          type="button"
          className="qn-it"
          aria-current={item.key === current ? "true" : undefined}
          onClick={() => onOpen(item.key)}
        >
          {isPost ? (
            <span className="qn-th is-news">
              <NIcon name="mega" size={18} />
            </span>
          ) : (
            <GameIcon game={game} className="qn-th" />
          )}
          <span style={{ minWidth: 0 }}>
            <b>{isPost ? item.title : name(game)}</b>
            <span className="qn-m">
              <em>{isPost ? t("News") : t("Update v{version}", { version: item.version })}</em>·
              <span>{day(item.time)}</span>
              {item.published > env.baseline && <span className="qn-newdot" title={t("New since your last visit")} />}
            </span>
          </span>
        </button>
      </li>,
    );
  }
  const from = total ? start + 1 : 0;
  const to = Math.min(total, start + Math.max(shown, 1));
  return (
    <nav className="qn-glass qn-idx" aria-label={t("All news and updates")}>
      <div className="qn-lhd">
        <h2>{t("Everything")}</h2>
        <span className="qn-count">{total}</span>
        <span className="qn-sp" />
        <Toggle
          on={mine}
          onChange={onMine}
          label={t("Only my games")}
          title={t("Only show updates for games in your library")}
        />
      </div>
      <ul ref={listRef} className="qn-il">
        {rows}
      </ul>
      <div className="qn-ifoot">
        <div className="qn-pager">
          <b className="qn-num">
            {from}–{to}
          </b>
          <span>{t("of {total}", { total })}</span>
        </div>
        <div className="qn-pager">
          <button
            type="button"
            className="qn-pg"
            disabled={start <= 0}
            aria-label={t("Newer")}
            onClick={() => onStart(Math.max(0, start - Math.max(shown, 1)))}
          >
            <NIcon name="left" size={16} />
          </button>
          <button
            type="button"
            className="qn-pg"
            disabled={to >= total}
            aria-label={t("Older")}
            onClick={() => onStart(start + Math.max(shown, 1))}
          >
            <NIcon name="right" size={16} />
          </button>
        </div>
      </div>
    </nav>
  );
}

export function Reader({ item, since, onSeeNew, onSeeNewGames, onReportBug }) {
  const t = useT();
  const env = useNewsEnv();
  const { day, ago } = useDates();
  const name = useTargetName();
  const game = item.kind === "release" ? item.game : null;
  const notes = item.kind === "release" && item.body ? splitNotes(item.body) : null;
  const rest = notes?.rest ?? "";
  const shortRest = rest.length < 400 && rest.split(/\r?\n/).length <= 6;
  const entriesOnly = item.kind === "release" && !item.body && item.entries.length > 0;
  const columns = item.kind === "release" && (rest ? !shortRest : entriesOnly && item.entries.length > 8);
  const showSince = !columns;
  const mdRef = useRef(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [step, setStep] = useState(0);
  const pageRef = useRef(0);
  pageRef.current = page;
  const itemKey = item.key;
  const [pagedKey, setPagedKey] = useState(itemKey);
  if (pagedKey !== itemKey) {
    setPagedKey(itemKey);
    setPage(0);
  }
  const measurePages = () => {
    const md = mdRef.current;
    if (!md) {
      setPages(1);
      return;
    }
    for (const list of Array.from(md.querySelectorAll("ul,ol"))) {
      list.classList.toggle("is-long", list.children.length > 8);
    }
    const prev = md.style.transform;
    md.style.transform = "";
    const w = md.clientWidth;
    const gap = Number.parseFloat(getComputedStyle(md).columnGap) || 0;
    const n = w > 0 ? Math.max(1, Math.ceil((md.scrollWidth + gap - 2) / (w + gap))) : 1;
    md.style.transform = prev;
    setPages(n);
    setStep(w + gap);
    if (pageRef.current > n - 1) setPage(n - 1);
  };
  useFitted(mdRef, measurePages, itemKey);
  const measureRef = useRef(measurePages);
  measureRef.current = measurePages;
  useLayoutEffect(() => {
    const md = mdRef.current;
    if (!md) return;
    const mo = new window.MutationObserver(() => measureRef.current());
    mo.observe(md, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [itemKey]);
  useEffect(() => {
    if (pages < 2) return;
    const onKey = (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, [contenteditable], [role='menu']")) return;
      if (e.key === "ArrowRight") setPage((p) => Math.min(pages - 1, p + 1));
      if (e.key === "ArrowLeft") setPage((p) => Math.max(0, p - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pages]);
  const kind =
    item.kind === "post" ? (
      <span className="qn-kind">
        <NIcon name="mega" size={13} />
        {t("News")}
      </span>
    ) : (
      <span className="qn-kind">
        <NIcon name={game ? "game" : "bolt"} size={13} />
        {game ? t("Game update") : t("App update")}
      </span>
    );
  return (
    <article className="qn-glass qn-reader" aria-labelledby="qn-reader-title">
      {game ? (
        <div className="qn-art">
          <GameArt game={game} />
          <div className="qn-scrim" />
          <div className="qn-hact">
            {env.access(game).kind === "owned" ? <OwnStatus game={game} long /> : <GameAction game={game} size="sm" />}
            <button type="button" className="qn-btn is-sec qn-onart" onClick={() => env.onOpenGame(game)}>
              {t("Open game page")}
            </button>
          </div>
        </div>
      ) : (
        <div className="qn-art is-house">
          <div className="qn-pband">
            {item.kind === "post" && item.imageUrl ? (
              <Img className="qn-nimg" src={item.imageUrl} />
            ) : (
              <div className="qn-fanw">
                <Fan count={9} />
              </div>
            )}
          </div>
        </div>
      )}
      <div className="qn-rhead">
        {game ? <GameIcon game={game} className="qn-big" /> : <BrandMark size={32} className="qn-big" />}
        <div className="qn-t">
          <div className="qn-k">
            {kind}
            <span>
              {item.kind === "post"
                ? t("{date} · {ago} · From the HypeMyStream team", { date: day(item.time), ago: ago(item.time) })
                : t("{date} · {ago}", { date: day(item.time), ago: ago(item.time) })}
            </span>
          </div>
          <h1 id="qn-reader-title">
            {item.kind === "post" ? (
              item.title
            ) : (
              <>
                {name(game)} <em>v{item.version}</em>
              </>
            )}
          </h1>
        </div>
      </div>
      {item.kind === "release" && item.entries.length > 0 && item.body && (
        <div className="qn-inthis">
          <span className="qn-cap">{t("In this update")}</span>
          <Entries entries={item.entries} />
        </div>
      )}
      {notes && (notes.heading || notes.intro) && (
        <div className="qn-mdintro">
          {notes.heading && <h2>{notes.heading}</h2>}
          {notes.intro && (
            <div className="qn-mdi">
              <Markdown>{notes.intro}</Markdown>
            </div>
          )}
        </div>
      )}
      {item.kind === "release" && columns && (
        <div className="qn-mdwrap is-rel">
          <div
            ref={mdRef}
            className="qn-md"
            style={page && step ? { transform: `translateX(${-page * step}px)` } : undefined}
          >
            {rest ? <Markdown>{rest}</Markdown> : <Entries entries={item.entries} />}
          </div>
        </div>
      )}
      {item.kind === "release" && !columns && (rest || entriesOnly) && (
        <div className="qn-mdintro qn-mdshort">
          <div className="qn-md is-post">{rest ? <Markdown>{rest}</Markdown> : <Entries entries={item.entries} />}</div>
        </div>
      )}
      {item.kind === "release" && !item.body && item.entries.length === 0 && (
        <p className="qn-mdintro" style={{ color: "var(--qn-text-3)" }}>
          {t("No notes for this release.")}
        </p>
      )}
      {item.kind === "post" && (
        <PostBody item={item} since={since} onSeeNewGames={onSeeNewGames} onReportBug={onReportBug} />
      )}
      {showSince && <SinceStrip item={item} since={since} onSeeNew={onSeeNew} />}
      <div className="qn-rfoot">
        <span className="qn-src">
          <BrandMark size={12} />
          <span>
            {item.kind === "post"
              ? t("Posted by the HypeMyStream team · {date}", { date: day(item.time) })
              : t("Release notes from the HypeMyStream team · published {date}", { date: day(item.published) })}
          </span>
        </span>
        <span className="qn-sp" />
        {pages > 1 && (
          <div className="qn-mdp">
            {page > 0 && (
              <button
                type="button"
                className="qn-pg"
                aria-label={t("Previous page")}
                title={t("Previous page (←)")}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <NIcon name="left" size={16} />
              </button>
            )}
            <span className="qn-pl">
              {page + 1}
              {" / "}
              {pages}
            </span>
            <button
              type="button"
              className="qn-btn is-sm is-sec"
              title={t("Next page (→)")}
              onClick={() => setPage((p) => (p < pages - 1 ? p + 1 : 0))}
            >
              {page < pages - 1 ? t("Next page") : t("Back to page 1")}
              <NIcon name="arrow" size={16} />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function PostBody({ item, since, onSeeNewGames, onReportBug }) {
  const t = useT();
  return (
    <div className="qn-pbody">
      <div className="qn-mdwrap">
        <div className="qn-md is-post">
          {keyed(item.paragraphs, (p) => p).map(({ key, item: p }) => (
            <p key={key}>{p}</p>
          ))}
        </div>
      </div>
      <div className="qn-acts3">
        {onReportBug && (
          <button type="button" className="qn-act" onClick={onReportBug}>
            <span className="qn-aic is-bug">
              <NIcon name="bug" size={21} />
            </span>
            <span style={{ minWidth: 0 }}>
              <b>{t("Report a bug")}</b>
              <span className="qn-as">{t("Tell us what went wrong")}</span>
            </span>
            <NIcon name="right" size={18} />
          </button>
        )}
        <button type="button" className="qn-act" onClick={() => void window.api.openUrl(DISCORD_URL)}>
          <span className="qn-aic is-dc">
            <NIcon name="discord" size={23} />
          </span>
          <span style={{ minWidth: 0 }}>
            <b>{t("Join our Discord")}</b>
            <span className="qn-as">{new URL(DISCORD_URL).host}</span>
          </span>
          <NIcon name="ext" size={18} />
        </button>
        <button type="button" className="qn-act" onClick={onSeeNewGames}>
          <span className="qn-aic is-gm">
            <NIcon name="game" size={21} />
          </span>
          <span style={{ minWidth: 0 }}>
            <b>{t("See new games")}</b>
            <span className="qn-as">
              {tCount(since.newGames.length, "{count} added since this post", "{count} added since this post")}
            </span>
          </span>
          <NIcon name="right" size={18} />
        </button>
      </div>
    </div>
  );
}
function SinceStrip({ item, since, onSeeNew }) {
  const t = useT();
  const env = useNewsEnv();
  const rowRef = useRef(null);
  const moreRef = useRef(null);
  const posters = since.newGames.filter((g) => posterArt(g));
  useFitted(
    rowRef,
    () => {
      if (rowRef.current) fitPosters(rowRef.current, moreRef.current, since.newGames.length - posters.length);
    },
    item.key,
  );
  if (!since.newGames.length && !since.gameUpdates && !since.appReleases) return null;
  return (
    <section className="qn-since" aria-label={item.kind === "post" ? t("Since this post") : t("Since this update")}>
      <div className="qn-sh">
        <span className="qn-cap">{item.kind === "post" ? t("Since this post") : t("Since this update")}</span>
        <span className="qn-chip">{tCount(since.newGames.length, "{count} new game", "{count} new games")}</span>
        <span className="qn-chip">{tCount(since.gameUpdates, "{count} game update", "{count} game updates")}</span>
        <span className="qn-chip">{tCount(since.appReleases, "{count} app release", "{count} app releases")}</span>
        <span className="qn-sp" />
        <button type="button" className="qn-lnk" onClick={onSeeNew}>
          {t("See everything new")}
          <NIcon name="right" size={15} />
        </button>
      </div>
      {posters.length > 0 && (
        <div ref={rowRef} className="qn-prow">
          {posters.map((g) => (
            <button key={g.id} type="button" className="qn-pt" onClick={() => env.onOpenGame(g)}>
              <span className="qn-poster">
                <Art src={posterArt(g)} name={g.name} />
                {parseDay(g.createdAt) > env.baseline && (
                  <span className="qn-newdot" title={t("New since your last visit")} />
                )}
              </span>
              <b>{shortName(g.name)}</b>
            </button>
          ))}
          <button ref={moreRef} type="button" className="qn-pt is-more" onClick={onSeeNew} hidden>
            <span className="qn-poster">
              <b data-fit="n" />
              <span>{t("more new games")}</span>
            </span>
            <b>{" "}</b>
          </button>
        </div>
      )}
    </section>
  );
}

export function ReaderContext({ item, history, next, nextLabel, app, onOpen, onAllUpdates }) {
  const t = useT();
  const game = item.kind === "release" ? item.game : null;
  const ctxRef = useRef(null);
  const histRef = useRef(null);
  const nextRef = useRef(null);
  const [hidden, setHidden] = useState(0);
  useFitted(histRef, () => {
    const list = histRef.current;
    const ctx = ctxRef.current;
    if (!list || !ctx) return;
    const nx = nextRef.current;
    if (nx) nx.style.display = "";
    let left = fitHistory(list, ctx);
    const shownCount = list.children.length - left;
    const art = nx?.querySelector(".qn-art");
    if (nx && (shownCount < Math.min(3, list.children.length) || (art && art.clientHeight < 70))) {
      nx.style.display = "none";
      left = fitHistory(list, ctx);
    }
    setHidden(left);
  });
  const histTitle = game ? t("{name} updates", { name: game.name }) : t("HypeMyStream app");
  const added = game ? parseDay(game.createdAt) : 0;
  return (
    <aside ref={ctxRef} className="qn-ctx" aria-label={t("About this item")}>
      {game ? (
        <GameFacts game={game} />
      ) : item.kind === "post" ? (
        <section className="qn-glass qn-gcard">
          <div className="qn-gtop">
            <BrandMark size={26} className="qn-pst" />
            <div style={{ minWidth: 0 }}>
              <h3>{t("From the team")}</h3>
              <div className="qn-s2">{t("Launches and big news")}</div>
            </div>
          </div>
          <div className="qn-modrow">
            <span className="qn-newdot" />
            <span>{t("New posts show in News & updates")}</span>
          </div>
        </section>
      ) : (
        <section className="qn-glass qn-gcard">
          <div className="qn-gtop">
            <BrandMark size={26} className="qn-pst" />
            <div style={{ minWidth: 0 }}>
              <h3>{t("HypeMyStream app")}</h3>
              {app.line && (
                <div className="qn-s2">
                  <span className={`qn-dot${app.tone === "ok" ? " is-ok" : ""}`} />
                  {app.line}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
      <section className="qn-glass qn-hist" aria-label={histTitle}>
        <div className="qn-lhd">
          <h2>{histTitle}</h2>
          <span className="qn-count">{history.length}</span>
        </div>
        {!game && item.kind === "post" && app.line && (
          <div className="qn-lsub">
            <span className={`qn-dot${app.tone === "ok" ? " is-ok" : ""}`} />
            {app.line}
          </div>
        )}
        <HistoryList listRef={histRef} history={history} current={item.key} added={added} onOpen={onOpen} />
        <div className="qn-hfoot">
          <span>
            {hidden ? t("+{count} more", { count: hidden }) : t("All {count} shown", { count: history.length })}
          </span>
          {onAllUpdates && (
            <button type="button" className="qn-lnk" onClick={onAllUpdates}>
              <span className="qn-ell">
                {game ? t("All {name} updates", { name: game.name }) : t("All app releases")}
              </span>
              <NIcon name="right" size={15} />
            </button>
          )}
        </div>
      </section>
      {next && <NextCard refEl={nextRef} item={next} label={nextLabel} onOpen={onOpen} />}
    </aside>
  );
}

function HistoryList({ listRef, history, current, added, onOpen }) {
  const t = useT();
  const env = useNewsEnv();
  const { day } = useDates();
  const hasCur = history.some((r) => r.key === current);
  return (
    <ol ref={listRef} className={`qn-tl${hasCur ? " has-cur" : ""}`}>
      {history.map((r) => {
        const cur = r.key === current;
        return (
          <li key={r.key} className={cur ? "is-cur" : undefined} aria-current={cur ? "true" : undefined}>
            <button type="button" className="qn-vr" onClick={() => onOpen(r.key)}>
              <b>v{r.version}</b>
              {day(r.time)}
              {cur && <span className="qn-rdg">{t("Reading")}</span>}
              {!cur && r.published > env.baseline && (
                <span className="qn-newdot" title={t("New since your last visit")} />
              )}
            </button>
            {r.entries.length > 0 && <Entries entries={r.entries} />}
          </li>
        );
      })}
      {added > 0 && (
        <li className="is-first">
          <div className="qn-vr">
            <b>{t("Added")}</b>
            <span className="qn-ell">{t("{date} · joined HypeMyStream", { date: day(added) })}</span>
          </div>
        </li>
      )}
    </ol>
  );
}
function NextCard({ refEl, item, label, onOpen }) {
  const t = useT();
  const env = useNewsEnv();
  const { day } = useDates();
  const name = useTargetName();
  const game = item.kind === "release" ? item.game : null;
  const title = item.kind === "post" ? item.title : `${name(game)} v${item.version}`;
  const owned = game && env.access(game).kind === "owned";
  return (
    <button ref={refEl} type="button" className="qn-glass qn-next" onClick={() => onOpen(item.key)}>
      <div className="qn-art">
        {game ? (
          <GameArt game={game} />
        ) : (
          <div className="qn-pband">
            <div className="qn-fanw">
              <Fan count={6} />
            </div>
          </div>
        )}
      </div>
      <div className="qn-nb">
        <div style={{ minWidth: 0 }}>
          <span className="qn-cap">{label}</span>
          <b>{title}</b>
          <span className="qn-m">
            {game && env.liveGameId === game.id ? (
              <>
                <span className="qn-dot is-ok" style={{ width: 7, height: 7 }} />
                {t("Live game")}
                {" · "}
                {day(item.time)}
              </>
            ) : owned ? (
              <>
                {t("In your library")}
                {" · "}
                {day(item.time)}
              </>
            ) : (
              day(item.time)
            )}
          </span>
        </div>
        <span className="qn-sp" />
        <span className="qn-pg" aria-hidden="true">
          <NIcon name="right" size={16} />
        </span>
      </div>
    </button>
  );
}
function GameFacts({ game }) {
  const t = useT();
  const env = useNewsEnv();
  const access = env.access(game);
  const owned = access.kind === "owned";
  const { data: commands } = useQuery({ ...gameCommandOpts.list(game.id), retry: false });
  const hasLocalMod = Boolean(game.modFileUrl);
  const setup = useQuery({ ...setupOpts.gameSetup(game.id), enabled: owned && hasLocalMod });
  const status = owned && hasLocalMod ? setup.data : undefined;
  const commandCount = commands?.filter((c) => c.enabled).length ?? null;
  const sub = [
    commandCount !== null ? tCount(commandCount, "{count} command", "{count} commands") : null,
    (game.providers ?? []).join(" · ") || null,
  ]
    .filter(Boolean)
    .join(" · ");
  const outdated = status
    ? isModUpdateAvailable(status.modSourceHash, null, status.modVersion, game.modVersion)
    : false;
  let todo = null;
  if (access.kind === "add") {
    todo = {
      tone: "act",
      answer: t("Add it to use this update"),
      text: t("Add {name} to your library and every command in it is ready to put on a gift.", { name: game.name }),
      action: <GameAction game={game} size="sm" />,
    };
  } else if (access.kind === "locked") {
    todo = {
      tone: "act",
      answer: t("Not included in your access yet"),
      text: t("Open the game page to see how to get it."),
      action: (
        <button type="button" className="qn-btn is-sm is-sec" onClick={() => env.onOpenGame(game)}>
          {t("Open game page")}
        </button>
      ),
    };
  } else if (!hasLocalMod || (status?.hasMod && !outdated)) {
    todo = {
      tone: "ok",
      answer: t("No, you're all set"),
      text: hasLocalMod
        ? t("This update is already in your mod — you're on the latest.")
        : t("Nothing to install for this game."),
      detail: t("Every command in it is ready to put on a gift."),
      action: (
        <button type="button" className="qn-btn is-sm is-pri" onClick={() => env.onOpenGame(game)}>
          <NIcon name="gift" size={16} />
          {t("Put commands on gifts")}
        </button>
      ),
    };
  } else if (status) {
    todo = {
      tone: "act",
      answer: status.hasMod ? t("Yes: update the mod") : t("Yes: install the mod"),
      text: status.hasMod
        ? t("Mod v{installed} is installed and v{latest} is out. Update it from the game page.", {
            installed: status.modVersion ?? "?",
            latest: game.modVersion,
          })
        : t("Install the mod from the game page, then put commands on gifts."),
      action: (
        <button type="button" className="qn-btn is-sm is-pri" onClick={() => env.onOpenGame(game)}>
          {t("Open game page")}
        </button>
      ),
    };
  }
  return (
    <>
      <section className="qn-glass qn-gcard">
        <div className="qn-gtop">
          <span className="qn-pst">
            <Art src={posterArt(game)} name={game.name} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h3>{game.name}</h3>
            <div className="qn-s2">
              {env.liveGameId === game.id ? (
                <>
                  <span className="qn-dot is-ok" />
                  {t("Live game")}
                </>
              ) : owned ? (
                <>
                  <span className="qn-dot is-ok" />
                  {t("In your library")}
                </>
              ) : (
                <>
                  <span className="qn-dot" />
                  {t("Not in your library")}
                </>
              )}
            </div>
            {sub && <div className="qn-s2">{sub}</div>}
          </div>
        </div>
        {hasLocalMod && (
          <div className="qn-modrow">
            {owned && status ? (
              <>
                <span className={`qn-dot${status.hasMod && !outdated ? " is-ok" : " is-warn"}`} />
                <span>
                  {!status.hasMod
                    ? t("Mod not installed yet")
                    : outdated
                      ? t("Mod v{installed} installed · v{latest} is out", {
                          installed: status.modVersion ?? "?",
                          latest: game.modVersion,
                        })
                      : t("Mod v{version} installed · latest", { version: status.modVersion ?? game.modVersion })}
                </span>
              </>
            ) : (
              <>
                <span className="qn-dot" />
                <span>{t("Latest mod v{version}", { version: game.modVersion })}</span>
              </>
            )}
          </div>
        )}
      </section>
      {todo && (
        <section className={`qn-glass qn-todo${todo.tone === "act" ? " is-act" : ""}`}>
          <div className="qn-q">
            <span className="qn-ok">
              <NIcon name={todo.tone === "ok" ? "check" : "arrow"} size={18} />
            </span>
            <div>
              <b>{t("Do I need to do anything?")}</b>
              <span>{todo.answer}</span>
            </div>
          </div>
          <p>
            {todo.text}
            {todo.detail && <span className="qn-p2"> {todo.detail}</span>}
          </p>
          {todo.action}
        </section>
      )}
    </>
  );
}

export function useSince(item, newGamesNewestFirst, gameReleases, appReleases) {
  return useMemo(() => {
    if (!item) return { newGames: [], gameUpdates: 0, appReleases: 0 };
    const at = item.published;
    return {
      newGames: newGamesNewestFirst.filter((g) => parseDay(g.createdAt) > at),
      gameUpdates: gameReleases.filter((r) => r.published > at).length,
      appReleases: appReleases.filter((r) => r.published > at).length,
    };
  }, [item, newGamesNewestFirst, gameReleases, appReleases]);
}
