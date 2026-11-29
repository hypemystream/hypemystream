import { useState, useRef, useMemo, useEffect, useCallback, useLayoutEffect, Fragment } from "react";

import { capabilitiesForEngine } from "../../../../shared/game-connection-types";
import { useGames, useUserGames } from "../../data/games";
import { gameCommandOpts } from "../../data/mappings";
import { matchesSection, filterCatalog } from "../../lib/catalog-discovery";
import { useLiveGame } from "./LiveGameContext";
import { QlSelect } from "./QlSelect";
import { Art, posterArt } from "./art";
import { QlIcon } from "./icons";
import { resolveStoreLinks, STORE_LINK_KEYS } from "@hms/game-manifest";
import { useT, useTCatalog } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

const SPOTLIGHT_COUNT = 5;
const SPOTLIGHT_ADVANCE_MS = 9000;
const SHELF_MIN_TILE = 196;
const SHELF_GAP = 16;
const PREVIEW_EVENTS = 16;
const SPOTLIGHT_EVENTS = 8;
const GRID_MIN_TILE = 176;
const GRID_GAP = 16;
const ALL_GAMES_ROWS = 2;
const sortOptions = (t2) => [
  { value: "featured", label: t2("New first") },
  { value: "az", label: "A–Z" },
  { value: "za", label: "Z–A" },
];
const SECTION_CHIPS = [
  { value: "all", label: "All games" },
  { value: "available", label: "Available now" },
  { value: "new", label: "New" },
  { value: "early", label: "Early access" },
  { value: "soon", label: "Coming Soon" },
];
function isLocked(game2) {
  return (game2.state ?? "play").startsWith("locked:");
}
function statusOf(game2, owned, isLive) {
  const state2 = game2.state ?? "play";
  if (state2 === "locked:coming_soon") return { label: "Coming Soon", tone: "quiet" };
  if (state2 === "locked:maintenance") return { label: "Down for Maintenance", tone: "warn" };
  if (state2.startsWith("locked:")) return { label: "Locked", tone: "quiet" };
  if (isLive) return { label: "Live game", tone: "live" };
  if (owned) return { label: "In Library", tone: "ok" };
  if (state2 === "alpha") return { label: "Alpha", tone: "quiet" };
  if (state2 === "beta") return { label: "Beta", tone: "quiet" };
  if (game2.releaseStatus === "new") return { label: "New", tone: "new" };
  return null;
}
function useAddFlow(onAddGame) {
  const t2 = useT();
  const [adding, setAdding] = useState(new Set());
  const [added, setAdded] = useState(new Set());
  const [errors, setErrors] = useState({});
  const add = async (game2) => {
    setAdding((s2) => new Set(s2).add(game2.id));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[game2.id];
      return next;
    });
    try {
      await onAddGame(game2);
      setAdded((s2) => new Set(s2).add(game2.id));
    } catch (e) {
      setErrors((prev) => ({ ...prev, [game2.id]: e instanceof Error ? e.message : t2("Failed to add game") }));
    } finally {
      setAdding((s2) => {
        const next = new Set(s2);
        next.delete(game2.id);
        return next;
      });
    }
  };
  return { adding, added, errors, add };
}

export function QuietLibrary({ onSelectGame, onAddGame }) {
  const t2 = useT();
  const { data: games } = useGames();
  const { data: userGames } = useUserGames();
  const { liveGame } = useLiveGame();
  const flow = useAddFlow(onAddGame);
  const [chip, setChip] = useState("featured");
  const [search, setSearch] = useState("");
  const [provider, setProvider] = useState("");
  const [sort, setSort] = useState("featured");
  const [hideLibrary, setHideLibrary] = useState(false);
  const [previewId, setPreviewId] = useState(null);
  const [spotIndex, setSpotIndex] = useState(0);
  const pageRef = useRef(null);
  const searchRef = useRef(null);
  const owned = useMemo(() => {
    const ids = new Set(userGames.map((g) => g.gameId));
    for (const id of flow.added) ids.add(id);
    return ids;
  }, [userGames, flow.added]);
  const collections = useMemo(
    () =>
      [...new Map(games.flatMap((g) => (g.collections ?? []).map((c) => [c.slug, c]))).values()].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
      ),
    [games],
  );
  const providers = useMemo(() => [...new Set(games.flatMap((g) => g.providers ?? []))].sort(), [games]);
  const sectionCount = (section2) => games.filter((g) => matchesSection(g, section2)).length;
  const spotlight = useMemo(
    () =>
      games
        .filter((g) => g.bannerUrl && !isLocked(g))
        .sort(
          (a, b) =>
            Number(b.releaseStatus === "new") - Number(a.releaseStatus === "new") ||
            b.createdAt.localeCompare(a.createdAt),
        )
        .slice(0, SPOTLIGHT_COUNT),
    [games],
  );
  const spot = spotlight[spotIndex % Math.max(1, spotlight.length)] ?? null;
  const activeProvider = providers.includes(provider) ? provider : "";
  const chipSlug = chip.startsWith("collection:") ? chip.slice("collection:".length) : "";
  const collectionSlug = collections.some((c) => c.slug === chipSlug) ? chipSlug : "";
  const activeChip =
    chip.startsWith("collection:") && !collectionSlug
      ? "featured"
      : !chip.startsWith("collection:") && chip !== "featured" && sectionCount(chip) === 0
        ? "featured"
        : chip;
  const browsing = activeChip === "featured" && !search.trim() && !activeProvider;
  const section = activeChip === "featured" || collectionSlug ? "all" : activeChip;
  const results = useMemo(
    () =>
      filterCatalog(games, {
        section,
        search,
        provider: activeProvider,
        collection: collectionSlug,
        sort,
        hideLibrary,
        libraryIds: owned,
      }),
    [games, section, search, activeProvider, collectionSlug, sort, hideLibrary, owned],
  );
  const shelves = useMemo(() => {
    const newest = games.filter((g) => matchesSection(g, "new")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const yours = games.filter((g) => owned.has(g.id));
    if (liveGame) yours.sort((a, b) => Number(b.id === liveGame.id) - Number(a.id === liveGame.id));
    const list = [
      { key: "new", title: t2("New on HypeMyStream"), games: newest, chip: "new" },
      { key: "yours", title: t2("Your games"), games: yours, chip: null },
      {
        key: "originals",
        title: t2("HypeMyStream originals"),
        games: games.filter((g) => !isLocked(g) && g.providers?.includes("HypeMyStream")),
        chip: null,
      },
      ...collections.map((c) => ({
        key: `c-${c.slug}`,
        title: c.name,
        games: games.filter((g) => g.collections?.some((gc) => gc.slug === c.slug)),
        chip: `collection:${c.slug}`,
      })),
      {
        key: "early",
        title: t2("Early access"),
        games: games.filter((g) => matchesSection(g, "early")),
        chip: "early",
      },
      { key: "soon", title: t2("Coming Soon"), games: games.filter((g) => matchesSection(g, "soon")), chip: "soon" },
    ];
    return list.filter((s2) => s2.games.length > 0);
  }, [games, owned, liveGame, collections, t2]);
  const [spotPaused, setSpotPaused] = useState(false);
  useEffect(() => {
    if (!browsing) setSpotPaused(false);
  }, [browsing]);
  useEffect(() => {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!browsing || spotPaused || reduceMotion || spotlight.length < 2) return;
    const id = setInterval(() => setSpotIndex((i) => (i + 1) % spotlight.length), SPOTLIGHT_ADVANCE_MS);
    return () => clearInterval(id);
  }, [browsing, spotPaused, spotlight.length]);
  const [allExpanded, setAllExpanded] = useState(false);
  const [jumpToAll, setJumpToAll] = useState(0);
  const allGamesRef = useRef(null);
  const pickChip = (next) => {
    if (next === "all") {
      setChip("featured");
      setSearch("");
      setProvider("");
      setAllExpanded(true);
      setJumpToAll((n) => n + 1);
      return;
    }
    setChip(next);
    pageRef.current?.closest(".main-content")?.scrollTo({ top: 0, behavior: "smooth" });
  };
  useEffect(() => {
    if (!jumpToAll) return;
    const section2 = allGamesRef.current;
    const scroller = pageRef.current?.closest(".main-content");
    const bar = pageRef.current?.querySelector(".lb-bar");
    if (!section2 || !scroller) return;
    const offset = section2.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTo({
      top: scroller.scrollTop + offset - (bar?.getBoundingClientRect().height ?? 0) - 12,
      behavior: "smooth",
    });
  }, [jumpToAll]);
  const closePreview = useCallback(() => setPreviewId(null), []);
  const clearFilters = () => {
    setChip("featured");
    setSearch("");
    setProvider("");
    setHideLibrary(false);
  };
  const allGamesAfter = shelves.some((s2) => s2.key === "yours") ? "yours" : (shelves[0]?.key ?? null);
  const preview = previewId ? (games.find((g) => g.id === previewId) ?? null) : null;
  useEffect(() => {
    if (previewId && !preview) setPreviewId(null);
  }, [previewId, preview]);
  const card = {
    owned,
    liveGameId: liveGame?.id ?? null,
    adding: flow.adding,
    errors: flow.errors,
    onPreview: (game2) => setPreviewId(game2.id),
    onAdd: (game2) => void flow.add(game2),
    onOpen: onSelectGame,
  };
  const chipLabel =
    activeChip === "featured"
      ? t2("Search results")
      : collectionSlug
        ? (collections.find((c) => c.slug === collectionSlug)?.name ?? "")
        : t2(SECTION_CHIPS.find((s2) => s2.value === activeChip)?.label ?? "All games");
  return (
    <div ref={pageRef} className="lb">
      {spot && (
        <div className="lb-ambient" aria-hidden="true">
          <img key={spot.id} src={spot.bannerUrl ?? ""} alt="" draggable={false} />
        </div>
      )}
      <div className="lb-bar">
        <label className="lb-search">
          <QlIcon name="search" size={18} />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t2("Search games and collections")}
            aria-label={t2("Search games and collections")}
          />
          {search && (
            <button
              type="button"
              className="lb-search-clear"
              aria-label={t2("Clear search")}
              onClick={() => {
                setSearch("");
                searchRef.current?.focus();
              }}
            >
              <QlIcon name="close" size={14} />
            </button>
          )}
        </label>
        <div className="lb-chips" role="toolbar" aria-label={t2("Collections")}>
          <button
            type="button"
            className={`lb-chip${activeChip === "featured" ? " is-on" : ""}`}
            aria-pressed={activeChip === "featured"}
            onClick={() => pickChip("featured")}
          >
            <QlIcon name="star" size={15} />
            {t2("Featured")}
          </button>
          {SECTION_CHIPS.filter((s2) => s2.value === "all" || sectionCount(s2.value) > 0).map((s2) => (
            <button
              key={s2.value}
              type="button"
              className={`lb-chip${activeChip === s2.value ? " is-on" : ""}`}
              aria-pressed={activeChip === s2.value}
              onClick={() => pickChip(s2.value)}
            >
              {t2(s2.label)}
              <span className="lb-chip-n">{sectionCount(s2.value)}</span>
            </button>
          ))}
          <span className="lb-chip-sep" aria-hidden="true" />
          {collections.map((c) => {
            const value = `collection:${c.slug}`;
            return (
              <button
                key={c.slug}
                type="button"
                className={`lb-chip${activeChip === value ? " is-on" : ""}`}
                aria-pressed={activeChip === value}
                onClick={() => pickChip(value)}
              >
                {c.name}
              </button>
            );
          })}
        </div>
        <div className="lb-bar-end">
          {providers.length > 0 && (
            <QlSelect
              className="lb-select"
              label={t2("Game provider")}
              align="right"
              value={activeProvider}
              onChange={setProvider}
              options={[{ value: "", label: t2("All providers") }, ...providers.map((p) => ({ value: p, label: p }))]}
            />
          )}
        </div>
      </div>
      {browsing ? (
        <>
          {spot && (
            <Spotlight
              game={spot}
              slideIds={spotlight.map((g) => g.id)}
              index={spotIndex % spotlight.length}
              onIndex={setSpotIndex}
              onPause={setSpotPaused}
              owned={owned.has(spot.id)}
              adding={flow.adding.has(spot.id)}
              error={flow.errors[spot.id] ?? null}
              onAdd={() => void flow.add(spot)}
              onPreview={() => setPreviewId(spot.id)}
              onOpen={() => onSelectGame(spot)}
            />
          )}
          {shelves.map((shelf) => (
            <Fragment key={shelf.key}>
              <Shelf
                title={shelf.title}
                games={shelf.games}
                card={card}
                onSeeAll={shelf.chip ? () => pickChip(shelf.chip) : undefined}
              />
              {shelf.key === allGamesAfter && (
                <AllGames
                  sectionRef={allGamesRef}
                  games={games}
                  owned={owned}
                  card={card}
                  expanded={allExpanded}
                  onExpanded={setAllExpanded}
                />
              )}
            </Fragment>
          ))}
        </>
      ) : (
        <section className="lb-results" aria-labelledby="lb-results-title">
          <div className="lb-results-head">
            <h1 id="lb-results-title" className="lb-h1">
              {chipLabel}
            </h1>
            <span className="lb-count ql-num">
              {t2("{count} of {total} games", { count: results.length, total: games.length })}
            </span>
            <span className="qh-sp" />
            <QlSelect
              className="lb-select is-sort"
              label={t2("Sort")}
              align="right"
              value={sort}
              onChange={setSort}
              options={sortOptions(t2)}
            />
            <button
              type="button"
              className="lb-toggle"
              role="switch"
              aria-checked={hideLibrary}
              onClick={() => setHideLibrary((v) => !v)}
            >
              <span className={`lb-tg${hideLibrary ? " is-on" : ""}`} aria-hidden="true" />
              {t2("Hide games in library")}
            </button>
            <button type="button" className="ql-linkbtn" onClick={clearFilters}>
              {t2("Clear filters")}
            </button>
          </div>
          {results.length > 0 ? (
            <div className="lb-grid">
              {results.map((game2) => (
                <LibraryCard key={game2.id} game={game2} card={card} />
              ))}
            </div>
          ) : (
            <div className="lb-empty">
              <p>{t2("No games match your filters")}</p>
              <button type="button" className="ql-btn ql-btn-secondary" onClick={clearFilters}>
                {t2("Clear filters")}
              </button>
            </div>
          )}
        </section>
      )}
      {preview && (
        <PreviewPanel
          game={preview}
          owned={owned.has(preview.id)}
          isLive={liveGame?.id === preview.id}
          adding={flow.adding.has(preview.id)}
          error={flow.errors[preview.id] ?? null}
          onAdd={() => void flow.add(preview)}
          onOpen={() => onSelectGame(preview)}
          onClose={closePreview}
        />
      )}
    </div>
  );
}

function Spotlight({
  game: game2,
  slideIds,
  index,
  onIndex,
  onPause,
  owned,
  adding,
  error: error2,
  onAdd,
  onPreview,
  onOpen,
}) {
  const t2 = useT();
  const count = slideIds.length;
  const hovered = useRef(false);
  const focused = useRef(false);
  const sync = () => onPause(hovered.current || focused.current);
  useEffect(() => () => onPause(false), [onPause]);
  return (
    <section
      className="lb-spot"
      aria-roledescription={t2("Featured games")}
      aria-label={game2.name}
      onMouseEnter={() => {
        hovered.current = true;
        sync();
      }}
      onMouseLeave={() => {
        hovered.current = false;
        sync();
      }}
      onFocus={() => {
        focused.current = true;
        sync();
      }}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        focused.current = false;
        sync();
      }}
    >
      <button type="button" className="lb-spot-art" onClick={onPreview} aria-label={game2.name}>
        <img key={`bg-${game2.id}`} className="lb-spot-art-bg" src={game2.bannerUrl ?? ""} alt="" draggable={false} />
        <img key={game2.id} className="lb-spot-art-img" src={game2.bannerUrl ?? ""} alt="" draggable={false} />
      </button>
      <div className="lb-spot-info">
        <span className="lb-spot-kicker">
          {game2.releaseStatus === "new" ? t2("New on HypeMyStream") : t2("Featured")}
        </span>
        <h2 className="lb-spot-title">{game2.name}</h2>
        <StoreLine game={game2} />
        {game2.description && <p className="lb-spot-desc">{game2.description}</p>}
        <EventChips game={game2} limit={SPOTLIGHT_EVENTS} />
        <div key={game2.id} className="lb-spot-actions">
          {owned ? (
            <>
              <button type="button" className="ql-btn ql-btn-primary" onClick={onOpen}>
                <QlIcon name="gift" size={18} />
                {t2("Open game page")}
              </button>
              <span className="ql-state ql-t2">
                <span className="ql-dot ql-dot-ok" />
                {t2("In Library")}
              </span>
            </>
          ) : (
            <>
              <button type="button" className="ql-btn ql-btn-primary" disabled={adding} onClick={onAdd}>
                <QlIcon name="plus" size={18} />
                {adding ? t2("Adding...") : t2("Add to Library")}
              </button>
              <button type="button" className="ql-btn ql-btn-secondary" onClick={onPreview}>
                {t2("Preview")}
              </button>
            </>
          )}
        </div>
        {error2 && (
          <p className="lb-error" role="alert">
            {error2}
          </p>
        )}
        {count > 1 && (
          <div className="lb-spot-nav">
            <button
              type="button"
              className="qh-arrow"
              aria-label={t2("Previous game")}
              onClick={() => onIndex((index - 1 + count) % count)}
            >
              <QlIcon name="chevleft" size={16} />
            </button>
            <div className="lb-dots">
              {slideIds.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  className={`lb-dot${i === index ? " is-on" : ""}`}
                  aria-label={t2("Show game {n}", { n: i + 1 })}
                  aria-current={i === index}
                  onClick={() => onIndex(i)}
                />
              ))}
            </div>
            <button
              type="button"
              className="qh-arrow"
              aria-label={t2("Next game")}
              onClick={() => onIndex((index + 1) % count)}
            >
              <QlIcon name="chevright" size={16} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
function EventChips({ game: game2, limit }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const { data: commands } = useQuery(gameCommandOpts.list(game2.id));
  const events = (commands ?? []).filter((c) => c.enabled);
  if (events.length === 0) return null;
  return (
    <div className="lb-preview-sec">
      <span className="lb-preview-h">
        {t2("What viewers can trigger")} <span className="qh-count">{events.length}</span>
      </span>
      <div className="lb-events">
        {events.slice(0, limit).map((c) => (
          <span key={c.id} className="lb-event">
            {c.name ? tCatalog(c.name) : c.code}
          </span>
        ))}
        {events.length > limit && (
          <span className="lb-event is-more">{t2("+{count} more", { count: events.length - limit })}</span>
        )}
      </div>
    </div>
  );
}
function StoreLine({ game: game2 }) {
  const providers = game2.providers ?? [];
  if (providers.length === 0) return null;
  return <span className="lb-stores">{providers.join(" · ")}</span>;
}
function AllGames({ sectionRef, games, owned, card, expanded, onExpanded }) {
  const t2 = useT();
  const [sort, setSort] = useState("featured");
  const [hideLibrary, setHideLibrary] = useState(false);
  const gridRef = useRef(null);
  const [cols, setCols] = useState(6);
  const results = useMemo(
    () =>
      filterCatalog(games, {
        section: "all",
        search: "",
        provider: "",
        collection: "",
        sort,
        hideLibrary,
        libraryIds: owned,
      }),
    [games, sort, hideLibrary, owned],
  );
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => {
      const width = grid.clientWidth;
      if (width > 0) setCols(Math.max(1, Math.floor((width + GRID_GAP) / (GRID_MIN_TILE + GRID_GAP))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);
  const collapsedCount = cols * ALL_GAMES_ROWS;
  const visible = expanded ? results : results.slice(0, collapsedCount);
  const canExpand = results.length > collapsedCount;
  return (
    <section ref={sectionRef} className="lb-all" aria-labelledby="lb-all-title">
      <div className="lb-shelf-head">
        <h2 id="lb-all-title" className="lb-h2 lb-all-title">
          {t2("All games")}
        </h2>
        <span className="qh-count">{results.length}</span>
        <span className="qh-sp" />
        <QlSelect
          className="lb-select is-sort"
          label={t2("Sort")}
          align="right"
          value={sort}
          onChange={setSort}
          options={sortOptions(t2)}
        />
        <button
          type="button"
          className="lb-toggle"
          role="switch"
          aria-checked={hideLibrary}
          onClick={() => setHideLibrary((v) => !v)}
        >
          <span className={`lb-tg${hideLibrary ? " is-on" : ""}`} aria-hidden="true" />
          {t2("Hide games in library")}
        </button>
      </div>
      <div ref={gridRef} className="lb-grid">
        {visible.map((game2) => (
          <LibraryCard key={game2.id} game={game2} card={card} />
        ))}
      </div>
      {canExpand && (
        <div className="lb-all-more">
          <button
            type="button"
            className="lb-all-btn"
            aria-expanded={expanded}
            onClick={() => {
              if (expanded) sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              onExpanded(!expanded);
            }}
          >
            {expanded ? t2("Show fewer games") : t2("Show all {count} games", { count: results.length })}
            <QlIcon name={expanded ? "chevup" : "chevdown"} size={18} />
          </button>
        </div>
      )}
    </section>
  );
}
function Shelf({ title, games, card, onSeeAll }) {
  const t2 = useT();
  const trackRef = useRef(null);
  const [per, setPer] = useState(6);
  const [page, setPage] = useState(0);
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const width = track.clientWidth;
      if (width <= 0) return;
      setPer(Math.max(2, Math.floor((width + SHELF_GAP) / (SHELF_MIN_TILE + SHELF_GAP))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, []);
  const pages = Math.max(1, Math.ceil(games.length / per));
  const current2 = Math.min(page, pages - 1);
  const visible = games.slice(current2 * per, current2 * per + per);
  return (
    <section className="lb-shelf" aria-label={title}>
      <div className="lb-shelf-head">
        <h2 className="lb-h2">{title}</h2>
        <span className="qh-count">{games.length}</span>
        {onSeeAll && games.length > per && (
          <button type="button" className="qh-link" onClick={onSeeAll}>
            {t2("See all")}
            <QlIcon name="chevright" size={15} />
          </button>
        )}
        <span className="qh-sp" />
        {pages > 1 && (
          <div className="qh-pager">
            <span className="qh-pg ql-num">
              {current2 + 1}
              {" / "}
              {pages}
            </span>
            <button
              type="button"
              className="qh-arrow"
              aria-label={t2("Previous games")}
              disabled={current2 === 0}
              onClick={() => setPage(current2 - 1)}
            >
              <QlIcon name="chevleft" size={16} />
            </button>
            <button
              type="button"
              className="qh-arrow"
              aria-label={t2("Next games")}
              disabled={current2 >= pages - 1}
              onClick={() => setPage(current2 + 1)}
            >
              <QlIcon name="chevright" size={16} />
            </button>
          </div>
        )}
      </div>
      <div ref={trackRef} className="lb-track" style={{ "--per": per }}>
        {visible.map((game2) => (
          <LibraryCard key={game2.id} game={game2} card={card} />
        ))}
      </div>
    </section>
  );
}
function LibraryCard({ game: game2, card }) {
  const t2 = useT();
  const owned = card.owned.has(game2.id);
  const isLive = card.liveGameId === game2.id;
  const locked = isLocked(game2);
  const status = statusOf(game2, owned, isLive);
  const adding = card.adding.has(game2.id);
  return (
    <article className={`lb-card${locked ? " is-locked" : ""}${isLive ? " is-live" : ""}`}>
      <div className="lb-poster">
        <button type="button" className="lb-poster-hit" onClick={() => card.onPreview(game2)} aria-label={game2.name}>
          <Art src={posterArt(game2)} name={game2.name} />
        </button>
        <div className="lb-card-actions">
          {!locked && !owned && (
            <button type="button" className="lb-act is-primary" disabled={adding} onClick={() => card.onAdd(game2)}>
              <QlIcon name="plus" size={14} />
              {adding ? t2("Adding...") : t2("Add")}
            </button>
          )}
          {!locked && (
            <button type="button" className="lb-act" onClick={() => card.onOpen(game2)}>
              {t2("View")}
            </button>
          )}
        </div>
      </div>
      <button type="button" className="lb-name" onClick={() => card.onPreview(game2)}>
        {game2.name}
      </button>
      <div className="lb-meta">
        {status && (
          <span className={`lb-status is-${status.tone}`}>
            {status.tone !== "new" && status.tone !== "quiet" && <span className="ql-dot" />}
            {t2(status.label)}
          </span>
        )}
        {(game2.providers?.length ?? 0) > 0 && <span className="lb-meta-stores">{game2.providers?.join(" · ")}</span>}
      </div>
      {card.errors[game2.id] && (
        <p className="lb-error" role="alert">
          {card.errors[game2.id]}
        </p>
      )}
    </article>
  );
}
function PreviewPanel({ game: game2, owned, isLive, adding, error: error2, onAdd, onOpen, onClose }) {
  const t2 = useT();
  const { setLiveGame, isConnected, isRouted, isSwitching, switchError } = useLiveGame();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const locked = isLocked(game2);
  const status = statusOf(game2, owned, isLive);
  const links = resolveStoreLinks(game2);
  const [top, setTop] = useState(64);
  const stores = STORE_LINK_KEYS.filter((key) => links[key]);
  const storeLabels = {
    steam: "Steam",
    epic: "Epic Games",
    xbox: "Xbox",
    website: t2("Official website"),
  };
  useLayoutEffect(() => {
    const dialog = panelRef.current;
    if (!dialog) return;
    const opener = document.activeElement;
    const area = document.querySelector(".ql-shell .main-content") ?? document.querySelector(".ql-topbar");
    if (area) {
      const rect = area.getBoundingClientRect();
      setTop(Math.round(area.classList.contains("main-content") ? rect.top : rect.bottom));
    }
    if (!dialog.open) dialog.showModal();
    const onBackdrop = (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onCloseRef.current();
    };
    dialog.addEventListener("click", onBackdrop);
    return () => {
      dialog.removeEventListener("click", onBackdrop);
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  const canMakeLive = !isLive || (isConnected && !isRouted);
  return (
    <dialog
      ref={panelRef}
      className="lb-preview"
      aria-label={game2.name}
      style={{ top: top + 16 }}
      onCancel={(e) => {
        e.preventDefault();
        onCloseRef.current();
      }}
    >
      <div className="lb-preview-art">
        <Art src={game2.bannerUrl ?? posterArt(game2)} name={game2.name} />
        <button type="button" className="lb-preview-close" aria-label={t2("Close")} onClick={onClose}>
          <QlIcon name="close" size={18} />
        </button>
      </div>
      <div className="lb-preview-body">
        <h2 className="lb-preview-title">{game2.name}</h2>
        <div className="lb-meta">
          {status && (
            <span className={`lb-status is-${status.tone}`}>
              {status.tone !== "new" && status.tone !== "quiet" && <span className="ql-dot" />}
              {t2(status.label)}
            </span>
          )}
          {game2.modVersion && (
            <span className="lb-meta-stores">{t2("Mod v{version}", { version: game2.modVersion })}</span>
          )}
        </div>
        {game2.description && <p className="lb-preview-desc">{game2.description}</p>}
        <EventChips game={game2} limit={PREVIEW_EVENTS} />
        {stores.length > 0 && (
          <div className="lb-preview-sec">
            <span className="lb-preview-h">
              {capabilitiesForEngine(game2.engine)?.steamOnly ? t2("Steam version only") : t2("Where to buy")}
            </span>
            <div className="lb-events">
              {stores.map((store) => (
                <a key={store} className="lb-store" href={links[store]} target="_blank" rel="noopener noreferrer">
                  {storeLabels[store]}
                  <QlIcon name="external" size={13} />
                </a>
              ))}
            </div>
          </div>
        )}
        <div className="lb-preview-actions">
          {locked ? (
            <span className="ql-state ql-t2">
              <span className="ql-dot ql-dot-off" />
              {t2("Not available to add yet")}
            </span>
          ) : owned ? (
            <>
              <button type="button" className="ql-btn ql-btn-primary" onClick={onOpen}>
                <QlIcon name="gift" size={18} />
                {t2("Open game page")}
              </button>
              {canMakeLive && (
                <button
                  type="button"
                  className="ql-btn ql-btn-secondary"
                  disabled={isSwitching}
                  onClick={() => setLiveGame(game2.id)}
                >
                  <QlIcon name="swap" size={18} />
                  {t2("Make live")}
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" className="ql-btn ql-btn-primary" disabled={adding} onClick={onAdd}>
                <QlIcon name="plus" size={18} />
                {adding ? t2("Adding...") : t2("Add to Library")}
              </button>
              <button type="button" className="ql-btn ql-btn-secondary" onClick={onOpen}>
                {t2("View Game")}
              </button>
            </>
          )}
        </div>
        {error2 && (
          <p className="lb-error" role="alert">
            {error2}
          </p>
        )}
        {switchError && owned && (
          <p className="lb-error" role="alert">
            {t2("Couldn't switch game. Try again.")}
          </p>
        )}
      </div>
    </dialog>
  );
}
