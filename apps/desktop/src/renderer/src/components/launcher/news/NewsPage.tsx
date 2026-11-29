import { useMemo, useState, useRef, useCallback, useEffect } from "react";
import { notify } from "../../../lib/toast";
import { searchResults, LaneA, Board, NewGamesLane } from "./NewsBoard";
import { NIcon } from "./NewsIcons";
import { useFitted, Sk, NewsEnvProvider, Img } from "./NewsParts";
import { useSince, ReaderIndex, Reader, ReaderContext } from "./NewsReader";
import { fitMonths, fitCards, fitLaneA, fitNewGames } from "./news-fit";
import { fmtMonth } from "./news-format";
import {
  buildReleases,
  buildPosts,
  buildEverything,
  pickNewGames,
  hasArt,
  parseDay,
  normalizeQuery,
  monthsWithCounts,
  groupMonths,
  monthKey,
} from "./news-model";
import { tCount } from "@hms/i18n";
import { useT, useLocale } from "@hms/i18n/react";

const PAGE_WIDE = 5;
const PAGE_NARROW = 3;
const NARROW_BOARD = 760;
function lockLabel(state) {
  if (state === "locked:coming_soon") return { kind: "locked", label: "Coming Soon" };
  if (state === "locked:maintenance") return { kind: "locked", label: "Down for Maintenance" };
  return { kind: "locked", label: "Locked" };
}

export function NewsPage(props) {
  const t = useT();
  const locale = useLocale();
  const { news, changelogs, games, ownedIds, allowedGameIds, now, baseline, online, initial } = props;
  const releases = useMemo(() => buildReleases(changelogs.data ?? [], games), [changelogs.data, games]);
  const gameReleases = useMemo(() => releases.filter((r) => r.scope === "game"), [releases]);
  const appReleases = useMemo(() => releases.filter((r) => r.scope === "app"), [releases]);
  const posts = useMemo(() => buildPosts(news.data ?? []), [news.data]);
  const everything = useMemo(() => buildEverything(posts, releases), [posts, releases]);
  const newGames = useMemo(() => pickNewGames(games, now), [games, now]);
  const gamesByNewest = useMemo(
    () => games.filter(hasArt).sort((a, b) => parseDay(b.createdAt) - parseDay(a.createdAt)),
    [games],
  );
  const posters = useMemo(() => {
    const withPoster = games.filter((g) => g.posterUrl);
    const mine2 = withPoster.filter((g) => ownedIds.has(g.id));
    const rest = withPoster
      .filter((g) => !ownedIds.has(g.id))
      .sort((a, b) => parseDay(b.createdAt) - parseDay(a.createdAt));
    return [...mine2, ...rest].slice(0, 9).map((g) => g.posterUrl);
  }, [games, ownedIds]);
  const feedState = (q2) => {
    if (q2.data !== undefined) return "ready";
    if (!online) return "offline";
    if (q2.isError) return "error";
    return q2.isPending ? "loading" : "ready";
  };
  const postsState = feedState(news);
  const releasesState = feedState(changelogs);
  const initialItem = initial?.itemKey;
  const [mode, setMode] = useState(initialItem ? { kind: "read", key: initialItem } : { kind: "board" });
  const [query, setQuery] = useState(initial?.query ?? "");
  const q = normalizeQuery(query);
  const [mine, setMine] = useState(initial?.mine ?? false);
  const [boardStart, setBoardStart] = useState(0);
  const [anchorMonth, setAnchorMonth] = useState(initial?.month ?? null);
  const [searchTab, setSearchTab] = useState(null);
  const [searchStart, setSearchStart] = useState(0);
  const [side, setSide] = useState(initial?.side ?? "team");
  const [indexStart, setIndexStart] = useState(0);
  const [pageSize, setPageSize] = useState(PAGE_WIDE);
  const [folded, setFolded] = useState([]);
  const [addingId, setAddingId] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const access = useCallback(
    (game) => {
      if (ownedIds.has(game.id)) return { kind: "owned" };
      if (game.state?.startsWith("locked")) return lockLabel(game.state);
      if (game.source !== "local-manifest" && allowedGameIds && !allowedGameIds.includes(game.id)) {
        return { kind: "locked", label: "Locked" };
      }
      return { kind: "add" };
    },
    [ownedIds, allowedGameIds],
  );
  const isMine = useCallback((r) => Boolean(r.game && ownedIds.has(r.game.id)), [ownedIds]);
  const { onAddGame, onOpenGame } = props;
  const add = useCallback(
    (game) => {
      setAddingId(game.id);
      onAddGame(game)
        .catch((err) =>
          notify.error(t("Couldn't add {name}", { name: game.name }), {
            description: err instanceof Error ? err.message : undefined,
          }),
        )
        .finally(() => setAddingId(null));
    },
    [onAddGame, t],
  );
  const env = useMemo(
    () => ({
      q,
      now,
      locale,
      baseline,
      liveGameId: props.liveGameId,
      posters,
      access,
      addingId,
      add,
      onOpenGame,
    }),
    [q, now, locale, baseline, props.liveGameId, posters, access, addingId, add, onOpenGame],
  );
  const boardList = useMemo(() => (mine ? gameReleases.filter(isMine) : gameReleases), [mine, gameReleases, isMine]);
  const months = useMemo(
    () => (mine ? monthsWithCounts(gameReleases, boardList) : groupMonths(boardList)),
    [mine, gameReleases, boardList],
  );
  const anchorAt = anchorMonth ? boardList.findIndex((r) => monthKey(r.time) === anchorMonth) : -1;
  const emptyMonth = anchorMonth && anchorAt < 0 && boardList.length > 0 ? anchorMonth : null;
  const start = anchorAt >= 0 ? anchorAt : Math.min(boardStart, Math.max(0, boardList.length - 1));
  const activeMonth = emptyMonth ?? (boardList[start] ? monthKey(boardList[start].time) : null);
  const pickMonth = (key) => setAnchorMonth(key);
  const setMineKeepingMonth = (on) => {
    setAnchorMonth(activeMonth);
    setMine(on);
    setIndexStart(0);
  };
  const pageBoard = (dir) => {
    setAnchorMonth(null);
    setBoardStart(Math.max(0, Math.min(boardList.length - 1, start + dir * pageSize)));
  };
  const appName = t("HypeMyStream app");
  const results = useMemo(
    () => (q ? searchResults(q, gameReleases, posts, appReleases, appName) : null),
    [q, gameReleases, posts, appReleases, appName],
  );
  const tab = results ? (searchTab ?? ["game", "post", "app"].find((id) => results[id].length > 0) ?? "game") : "game";
  const searching = Boolean(results) && mode.kind === "board";
  const clearSearch = () => {
    setQuery("");
    setSearchTab(null);
    setSearchStart(0);
    setSearchOpen(false);
  };
  const searchFor = (text) => {
    setQuery(text);
    setSearchTab(null);
    setSearchStart(0);
    setMode({ kind: "board" });
  };
  const readList = useMemo(
    () => (mine ? everything.filter((i) => i.kind === "post" || i.scope === "app" || isMine(i)) : everything),
    [mine, everything, isMine],
  );
  const current = mode.kind === "read" ? (everything.find((i) => i.key === mode.key) ?? null) : null;
  const at = current ? readList.findIndex((i) => i.key === current.key) : -1;
  const newer = at > 0 ? readList[at - 1] : null;
  const older = at >= 0 && at < readList.length - 1 ? readList[at + 1] : null;
  const since = useSince(current, gamesByNewest, gameReleases, appReleases);
  const open = useCallback(
    (key) => {
      setMode({ kind: "read", key });
      const i = readList.findIndex((item) => item.key === key);
      setIndexStart(Math.max(0, i - 1));
    },
    [readList],
  );
  const backToBoard = () => setMode({ kind: "board" });
  const unseen =
    posts.filter((p) => p.published > baseline).length +
    releases.filter((r) => r.published > baseline).length +
    newGames.list.filter((g) => parseDay(g.createdAt) > baseline).length;
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMode({ kind: "board" });
        setSearchOpen(true);
        requestAnimationFrame(() => searchRef.current?.focus());
        return;
      }
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, [role='menu'], [role='dialog']")) return;
      if (mode.kind === "read") setMode({ kind: "board" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode.kind]);
  const wsRef = useRef(null);
  const foldedRef = useRef([]);
  const labels = useMemo(
    () => ({
      more: (n) => t("+{count} more", { count: n }),
      moreChanges: (n) => tCount(n, "+{count} more change", "+{count} more changes"),
      older: (n) => tCount(n, "{count} older release", "{count} older releases"),
      allShown: (n) => t("All {count} shown", { count: n }),
    }),
    [t],
  );
  const fit = useCallback(() => {
    const ws = wsRef.current;
    if (!ws) return;
    const board = ws.querySelector(".qn-board");
    if (board) {
      const cs = getComputedStyle(board);
      const inner = board.clientWidth - Number.parseFloat(cs.paddingLeft) - Number.parseFloat(cs.paddingRight);
      if (inner > 0) setPageSize(inner <= NARROW_BOARD ? PAGE_NARROW : PAGE_WIDE);
    }
    const nav = ws.querySelector(".qn-months");
    const f = nav && !nav.getAttribute("role") ? fitMonths(nav) : [];
    if (f.join() !== foldedRef.current.join()) {
      foldedRef.current = f;
      setFolded(f);
    }
    const grid = ws.querySelector(".qn-grid");
    if (grid) fitCards(grid, labels.more);
    const laneA = ws.querySelector(".qn-laneA");
    if (laneA) fitLaneA(laneA, labels);
    const ng = ws.querySelector(".qn-ng");
    if (ng) fitNewGames(ng);
  }, [labels]);
  useFitted(wsRef, fit);
  const fitRef = useRef(fit);
  fitRef.current = fit;
  useEffect(() => {
    let alive = true;
    void document.fonts?.ready.then(() => alive && fitRef.current());
    return () => {
      alive = false;
    };
  }, []);
  const boardHeader = (() => {
    if (results) {
      const items = results[tab];
      return {
        kind: "search",
        query: query.trim(),
        tabs: [
          { id: "game", label: t("Game updates"), count: results.game.length },
          { id: "post", label: t("News"), count: results.post.length },
          { id: "app", label: t("App releases"), count: results.app.length },
        ],
        tab,
        onTab: (id) => {
          setSearchTab(id);
          setSearchStart(0);
        },
        onClear: clearSearch,
        pager:
          items.length > pageSize
            ? { from: searchStart + 1, to: Math.min(items.length, searchStart + pageSize), total: items.length }
            : null,
        onPage: (dir) => setSearchStart((s) => Math.max(0, Math.min(items.length - 1, s + dir * pageSize))),
      };
    }
    if (releasesState === "loading") return { kind: "loading" };
    if (releasesState !== "ready" || gameReleases.length === 0) return { kind: "hidden" };
    return {
      kind: "months",
      total: boardList.length,
      months,
      onMonth: activeMonth,
      folded,
      onPickMonth: pickMonth,
      mine,
      onMine: setMineKeepingMonth,
      pager:
        !emptyMonth && boardList.length > 0
          ? { from: start + 1, to: Math.min(boardList.length, start + pageSize), total: boardList.length }
          : null,
      onPage: pageBoard,
    };
  })();
  const retry = { label: t("Try again"), icon: "refresh", onClick: props.onRetry };
  const showAll = { label: t("Show all games"), onClick: () => setMineKeepingMonth(false) };
  const boardBody = (() => {
    if (results) {
      const items = results[tab];
      if (!items.length) {
        return {
          kind: "state",
          variant: "no-results",
          title: t("Nothing matches “{query}”", { query: query.trim() }),
          text: t("Try another word, or clear the search."),
          actions: [{ label: t("Clear search"), onClick: clearSearch }],
        };
      }
      return { kind: "cards", items: items.slice(searchStart, searchStart + pageSize) };
    }
    if (releasesState === "loading") return { kind: "loading", count: pageSize };
    if (releasesState === "error") {
      return {
        kind: "state",
        variant: "error",
        title: t("Couldn't load game updates"),
        text: t("Something went wrong on our side. Your games, gifts and LIVE still work."),
        actions: [retry],
      };
    }
    if (releasesState === "offline") {
      return {
        kind: "state",
        variant: "offline",
        title: t("You're offline"),
        text: t("Game updates load as soon as you're back online. Your games and gifts still work."),
        actions: [retry],
      };
    }
    if (!gameReleases.length) {
      return {
        kind: "state",
        variant: "empty",
        title: t("No changelog entries yet."),
        text: t("When a game on HypeMyStream gets an update, it shows up here with what changed."),
        actions: props.onBrowseGames ? [{ label: t("Browse all games"), onClick: props.onBrowseGames }] : [],
      };
    }
    if (!boardList.length) {
      return {
        kind: "state",
        variant: "mine-none",
        title: t("None of your games have updates yet"),
        text: t("You're seeing only the games in your library."),
        actions: [showAll],
      };
    }
    if (emptyMonth) {
      return {
        kind: "state",
        variant: "mine-month",
        title: t("None of your games updated in {month}", { month: fmtMonth(emptyMonth, locale, now) }),
        text: t("You're seeing only the games in your library."),
        actions: [showAll],
        jump: { months: months.filter((m) => m.count > 0), onPick: pickMonth },
      };
    }
    return { kind: "cards", items: boardList.slice(start, start + pageSize) };
  })();
  const pageGames = boardBody.kind === "cards" ? boardBody.items : [];
  const onBoard = useMemo(() => {
    const ids = new Set(newGames.list.map((g) => g.id));
    const seen = new Set();
    const out = [];
    for (const item of pageGames) {
      const g = item.kind === "release" ? item.game : null;
      if (g && ids.has(g.id) && !seen.has(g.id)) {
        seen.add(g.id);
        out.push(g);
      }
    }
    return out;
  }, [pageGames, newGames.list]);
  const laneGames = useMemo(
    () => newGames.list.filter((g) => !onBoard.some((b) => b.id === g.id)),
    [newGames.list, onBoard],
  );
  const leadGame = pageGames.find((i) => i.kind === "release" && Boolean(i.game))?.game ?? null;
  const ambientGame =
    (current?.kind === "release" ? current.game : null) ??
    (mode.kind === "board" ? leadGame : null) ??
    laneGames[0] ??
    null;
  const ambient = ambientGame ? (ambientGame.bannerUrl ?? ambientGame.posterUrl) : null;
  const sideTabs = (
    <div className="qn-sidetabs" role="tablist" aria-label={t("Side panel")}>
      <button type="button" role="tab" aria-selected={side === "team"} onClick={() => setSide("team")}>
        {t("Team & app")}
      </button>
      <button type="button" role="tab" aria-selected={side === "games"} onClick={() => setSide("games")}>
        {laneGames.some((g) => parseDay(g.createdAt) > baseline) && <span className="qn-newdot" />}
        {t("New games")}
        {newGames.recentCount > 0 && <span className="qn-num">{newGames.recentCount}</span>}
      </button>
    </div>
  );
  let sub;
  const anyError = postsState === "error" || releasesState === "error";
  const anyOffline = postsState === "offline" || releasesState === "offline";
  if (postsState === "loading" && releasesState === "loading") sub = <Sk w={230} h={14} />;
  else if (anyOffline) {
    sub = (
      <>
        <span className="qn-dot" />
        <b>{t("You're offline")}</b>
        <span>{t("news loads when you're back")}</span>
        <span className="qn-sep" />
        <button type="button" className="qn-lnk" onClick={props.onRetry}>
          {t("Try again")}
        </button>
      </>
    );
  } else if (anyError) {
    sub = (
      <>
        <span className="qn-dot is-warn" />
        <b>{t("Couldn't load news and updates")}</b>
        <span className="qn-sep" />
        <button type="button" className="qn-lnk" onClick={props.onRetry}>
          {t("Try again")}
        </button>
      </>
    );
  } else if (!posts.length && !releases.length && postsState === "ready" && releasesState === "ready") {
    sub = (
      <>
        <span className="qn-dot is-ok" />
        <b>{t("You're all caught up")}</b>
        <span>{t("nothing posted yet")}</span>
      </>
    );
  } else if (unseen > 0) {
    sub = (
      <>
        <span className="qn-newdot" />
        <b>{tCount(unseen, "{count} new", "{count} new")}</b>
        <span>{t("since your last visit")}</span>
        <span className="qn-sep" />
        <button type="button" className="qn-lnk" onClick={props.onMarkAllRead}>
          {t("Mark all read")}
        </button>
      </>
    );
  } else {
    sub = (
      <>
        <span className="qn-dot is-ok" />
        <b>{t("You're all caught up")}</b>
        <span>{t("nothing new since your last visit")}</span>
      </>
    );
  }
  const search = (
    <label className={`qn-search${searchOpen ? " is-open" : ""}`} title={t("Search news and updates")}>
      <NIcon name="search" size={18} />
      <input
        ref={searchRef}
        value={query}
        placeholder={t("Search news and updates")}
        aria-label={t("Search news and updates")}
        onChange={(e) => {
          setQuery(e.target.value);
          setSearchTab(null);
          setSearchStart(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            clearSearch();
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          if (!query) setSearchOpen(false);
        }}
      />
      <kbd>{t("Ctrl K")}</kbd>
      <button type="button" className="qn-clr" aria-label={t("Clear search")} onClick={clearSearch}>
        <NIcon name="x" size={15} />
      </button>
      <button
        type="button"
        className="qn-sbtn"
        aria-label={t("Search news and updates")}
        onClick={() => {
          setSearchOpen(true);
          requestAnimationFrame(() => searchRef.current?.focus());
        }}
      >
        <NIcon name="search" size={18} />
      </button>
    </label>
  );
  const newCount = unseen > 0 && (
    <>
      <span className="qn-newdot" />
      <span className="qn-nn">{tCount(unseen, "{count} new", "{count} new")}</span>
    </>
  );
  const app = props.app;
  return (
    <NewsEnvProvider value={env}>
      <div className="qn">
        {ambient && (
          <div className="qn-amb" aria-hidden="true">
            <Img key={`a1-${ambient}`} className="is-a1" src={ambient} />
            <Img key={`a2-${ambient}`} className="is-a2" src={ambient} />
          </div>
        )}
        <main
          ref={wsRef}
          className={`qn-ws${searching ? " is-searching" : ""}${mode.kind === "read" ? " is-reading" : ""}${side === "games" ? " is-side-games" : ""}`}
          aria-label={t("News & updates")}
        >
          {mode.kind === "read" && current ? (
            <>
              <div className="qn-head">
                <button
                  type="button"
                  className="qn-back qn-onart"
                  onClick={backToBoard}
                  title={t("Back to News & updates")}
                >
                  <NIcon name="left" size={17} />
                  {t("News & updates")}
                  {newCount}
                </button>
                <nav className="qn-crumb" aria-label={t("You are here")}>
                  <span>
                    {current.kind === "post"
                      ? t("From the team")
                      : current.scope === "game"
                        ? t("Game updates")
                        : t("HypeMyStream app")}
                  </span>
                  <NIcon name="right" size={15} />
                  <b>
                    {current.kind === "post" ? current.title : `${current.game?.name ?? appName} v${current.version}`}
                  </b>
                </nav>
                <span className="qn-sp" />
                <NavButton dir="newer" item={newer} onOpen={open} />
                <NavButton dir="older" item={older} onOpen={open} />
              </div>
              <ReaderIndex
                items={readList}
                total={readList.length}
                start={Math.min(indexStart, Math.max(0, readList.length - 1))}
                current={current.key}
                mine={mine}
                onMine={setMineKeepingMonth}
                onStart={setIndexStart}
                onOpen={open}
              />
              <Reader
                item={current}
                since={since}
                onSeeNew={backToBoard}
                onSeeNewGames={() => {
                  setSide("games");
                  backToBoard();
                }}
                onReportBug={props.onReportBug}
              />
              <ReaderContext
                item={current}
                history={
                  current.kind === "release" && current.game
                    ? gameReleases.filter((r) => r.game?.id === current.game?.id)
                    : appReleases
                }
                next={current.kind === "post" ? (gameReleases[0] ?? null) : older}
                nextLabel={current.kind === "post" ? t("Latest") : t("Older")}
                app={app}
                onOpen={open}
                onAllUpdates={
                  current.kind === "release" && current.game
                    ? () => searchFor(current.game?.name ?? "")
                    : () => searchFor(appName)
                }
              />
            </>
          ) : (
            <>
              <div className="qn-head">
                {props.onBack && (
                  <button type="button" className="qn-back qn-onart" onClick={props.onBack}>
                    <NIcon name="left" size={17} />
                    {t("Play")}
                  </button>
                )}
                <h1>{t("News & updates")}</h1>
                <p className="qn-sub" aria-live="polite">
                  {sub}
                </p>
                <span className="qn-sp" />
                {search}
              </div>
              <LaneA
                postsState={postsState}
                posts={posts}
                releasesState={releasesState}
                appReleases={appReleases}
                app={app}
                sideTabs={sideTabs}
                onRead={open}
              />
              <Board header={boardHeader} body={boardBody} onRead={open} />
              <NewGamesLane
                state={online || games.length ? "ready" : "offline"}
                games={laneGames}
                recentCount={newGames.recentCount}
                onBoard={onBoard}
                sideTabs={sideTabs}
                onBrowseGames={props.onBrowseGames}
              />
            </>
          )}
        </main>
      </div>
    </NewsEnvProvider>
  );
}

function NavButton({ dir, item, onOpen }) {
  const t = useT();
  const label = dir === "newer" ? t("Newer") : t("Older");
  const name = item?.kind === "post" ? item.title : item ? (item.game?.name ?? t("HypeMyStream app")) : null;
  const version = item?.kind === "release" ? `v${item.version}` : null;
  return (
    <button
      type="button"
      className="qn-nav2"
      disabled={!item}
      title={name ? `${label}: ${name}${version ? ` ${version}` : ""}` : undefined}
      onClick={() => item && onOpen(item.key)}
    >
      {dir === "newer" && <NIcon name="left" size={16} />}
      {label}
      {name ? (
        <>
          <span className="qn-nm">{name}</span>
          {version && <span className="qn-vv">{version}</span>}
        </>
      ) : (
        <span className="qn-nm">{dir === "newer" ? t("Nothing newer") : t("The first post")}</span>
      )}
      {dir === "older" && <NIcon name="right" size={16} />}
    </button>
  );
}
