import { useMemo, useState, useRef, useLayoutEffect, useEffect, Fragment } from "react";
import { createPortal, flushSync } from "react-dom";
import { useGameCommands } from "../../data/mappings";
import { useChangelogs } from "../../data/media";
import { retryImageOnce } from "../../lib/asset-resilience";
import { ChangelogModal } from "../ChangelogModal";
import { GamePoster } from "../GamePoster";
import { GameStoreLinks } from "../GameStoreLinks";
import { shouldRenderGenericStatusStrip } from "../setup/StatusStrip";
import { QlIcon } from "./icons";
import { useT, useTCatalog, useLocale } from "@hms/i18n/react";

const FALLBACK_PAGE_SIZE = 12;
const MIN_POSTER_HEIGHT = 120;
const TWO_COLUMN_CATEGORIES = 8;
const THREE_COLUMN_CATEGORIES = 18;
const HOUSE_BANNER_RATIO = 1536 / 600;
function stageCandidates(game2) {
  const out = [];
  if (game2.bannerUrl) out.push({ src: game2.bannerUrl, ratio: HOUSE_BANNER_RATIO });
  if (game2.posterUrl) out.push({ src: game2.posterUrl, ratio: 4 / 5 });
  return out;
}
function naturalRatio(img) {
  return img.complete && img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : null;
}
const UPDATE_LABELS = { feature: "New", fix: "Fix", improvement: "Improved" };
function lockedStatus(state) {
  if (state === "locked:coming_soon") return { label: "Coming Soon", tone: "off" };
  if (state === "locked:maintenance") return { label: "Down for Maintenance", tone: "warn" };
  return { label: "Locked", tone: "off" };
}

export function QuietDiscoveryPage({ game: game2, onBack, onAdd }) {
  const { data: allCommands } = useGameCommands(game2.id);
  const commands = useMemo(() => allCommands.filter((c) => c.enabled), [allCommands]);
  const [failedArt, setFailedArt] = useState(() => new Set());
  const [measured, setMeasured] = useState(null);
  const frameRef = useRef(null);
  const stage = stageCandidates(game2).find((art) => !failedArt.has(art.src)) ?? null;
  const ratio = stage && measured?.src === stage.src ? measured.ratio : null;
  const shownRatio = ratio ?? stage?.ratio ?? HOUSE_BANNER_RATIO;
  const whole = Math.abs(shownRatio - HOUSE_BANNER_RATIO) > 0.05;
  const measure = (img, src) => {
    const next = naturalRatio(img);
    if (next) setMeasured((prev) => (prev?.src === src && prev.ratio === next ? prev : { src, ratio: next }));
  };
  const stageSrc = stage?.src;
  useLayoutEffect(() => {
    const next = frameRef.current ? naturalRatio(frameRef.current) : null;
    if (stageSrc && next) setMeasured({ src: stageSrc, ratio: next });
  }, [stageSrc]);
  const retryCopy = (e) => retryImageOnce(e.currentTarget);
  return (
    <div className="qd">
      <div
        className={`qd-root${whole ? " is-whole" : ""}`}
        data-stage={ratio === null ? "loading" : "ready"}
        style={{ "--qd-ar": shownRatio }}
      >
        {stage && (
          <Fragment key={stage.src}>
            <div className="qd-ambient" aria-hidden="true">
              <img src={stage.src} alt="" draggable={false} onError={retryCopy} />
            </div>
            <section className="qd-stage" aria-hidden="true">
              <div className="qd-bleed">
                <img className="qd-wl" src={stage.src} alt="" draggable={false} onError={retryCopy} />
                <img src={stage.src} alt="" draggable={false} onError={retryCopy} />
                <img className="qd-wr" src={stage.src} alt="" draggable={false} onError={retryCopy} />
              </div>
              <div className="qd-frame">
                <img
                  ref={frameRef}
                  src={stage.src}
                  alt=""
                  draggable={false}
                  onLoad={(e) => measure(e.currentTarget, stage.src)}
                  onError={(e) => {
                    if (e.currentTarget.dataset.cbRetried === "1") {
                      setFailedArt((prev) => new Set(prev).add(stage.src));
                    } else retryImageOnce(e.currentTarget);
                  }}
                />
              </div>
              <div className="qd-scrim" />
            </section>
          </Fragment>
        )}
        <main className="qd-bench">
          <GameCard game={game2} eventCount={commands.length} onBack={onBack} onAdd={onAdd} />
          <EventsPanel commands={commands} />
        </main>
      </div>
    </div>
  );
}

function GameCard({ game: game2, eventCount, onBack, onAdd }) {
  const t2 = useT();
  const tc = useTCatalog();
  const [adding, setAdding] = useState(false);
  const [error2, setError] = useState(null);
  const cardRef = useRef(null);
  const posterRef = useRef(null);
  const state2 = game2.state ?? "play";
  const locked = state2.startsWith("locked:");
  const status = locked ? lockedStatus(state2) : null;
  const installs = shouldRenderGenericStatusStrip(game2.engine);
  useLayoutEffect(() => {
    const card = cardRef.current;
    const poster = posterRef.current;
    if (!card || !poster || typeof ResizeObserver === "undefined") return;
    const fit = () => {
      delete card.dataset.noposter;
      if (poster.getBoundingClientRect().height < MIN_POSTER_HEIGHT) card.dataset.noposter = "1";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(card);
    for (const child of Array.from(card.children)) if (child !== poster) observer.observe(child);
    return () => observer.disconnect();
  }, []);
  const add = async () => {
    setAdding(true);
    setError(null);
    try {
      await onAdd(game2);
    } catch (e) {
      setError(e instanceof Error ? e.message : t2("Failed to add game"));
    } finally {
      setAdding(false);
    }
  };
  const steps = [
    { title: t2("Add to your library"), detail: t2("Joins your games on Play and Library") },
    ...(installs
      ? [
          {
            title: t2("Install the mod"),
            detail: t2("The setup wizard finds your copy of the game"),
            version: game2.modVersion ?? undefined,
          },
        ]
      : []),
    { title: t2("Map gifts to events"), detail: t2("Pick which gift fires which event") },
    { title: t2("Go LIVE"), detail: t2("Viewers' gifts fire your events") },
  ];
  return (
    <aside className="qd-colL" aria-label={game2.name}>
      <div className="qd-toprow">
        <button type="button" className="qd-back" onClick={onBack}>
          <QlIcon name="chevleft" size={17} />
          {t2("Back")}
        </button>
      </div>
      <section ref={cardRef} className="qd-glass qd-card">
        <div ref={posterRef} className="qd-poster">
          <GamePoster game={game2} />
        </div>
        <div className="qd-upd">
          <LatestUpdate game={game2} />
        </div>
        <div>
          <h1 className="qd-name">{game2.name}</h1>
          <div className="qd-meta">
            {game2.providers?.map((p) => (
              <span key={p} className="qd-chip">
                {p}
              </span>
            ))}
            {(state2 === "alpha" || state2 === "beta") && (
              <span className="qd-chip">{t2(state2 === "alpha" ? "Alpha" : "Beta")}</span>
            )}
            <span>
              {eventCount > 0 ? t2("{count} interactive events", { count: eventCount }) : t2("No events yet")}
            </span>
          </div>
        </div>
        {game2.description && (
          <p className="qd-desc" title={tc(game2.description)}>
            {tc(game2.description)}
          </p>
        )}
        <div className="qd-buy">
          <GameStoreLinks game={game2} />
        </div>
        {status ? (
          <div className="qd-locked">
            <span className="ql-state ql-t1">
              <span className={`ql-dot ${status.tone === "warn" ? "ql-dot-warn" : "ql-dot-off"}`} />
              {t2(status.label)}
            </span>
            <p className="qd-note">{t2("Not available to add yet")}</p>
          </div>
        ) : (
          <>
            <div className="qd-ready">
              <div className="qd-rhd">
                <span>{t2("Get it on stream")}</span>
                <span className="qd-rk ql-num">{t2("{done} of {total}", { done: 0, total: steps.length })}</span>
              </div>
              <ol className="qd-steps">
                {steps.map((step, index) => (
                  <li
                    key={step.title}
                    className={index === 0 ? "is-next" : undefined}
                    aria-current={index === 0 ? "step" : undefined}
                  >
                    <span className="qd-node" />
                    <div>
                      <b>
                        {step.title}
                        {step.version && (
                          <em>
                            {" v"}
                            {step.version}
                          </em>
                        )}
                      </b>
                      <span className="qd-step-d">{step.detail}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="qd-act">
              <button type="button" className="ql-btn ql-btn-primary qd-cta" disabled={adding} onClick={add}>
                {adding ? <span className="qd-spin" aria-hidden="true" /> : <QlIcon name="plus" size={18} />}
                {adding ? t2("Adding...") : t2("Add to Library")}
              </button>
              {error2 && (
                <p className="qd-err" role="alert">
                  {error2}
                </p>
              )}
              <p className="qd-note qd-note-fold">
                {t2("Configure your game and gift mappings after adding it to your library.")}
              </p>
            </div>
          </>
        )}
      </section>
    </aside>
  );
}
function LatestUpdate({ game: game2 }) {
  const t2 = useT();
  const locale = useLocale();
  const { data: changelogs } = useChangelogs();
  const [showHistory, setShowHistory] = useState(false);
  const releases = (changelogs ?? [])
    .filter((release) => release.target === game2.id)
    .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
  const latest = releases[0];
  if (!latest) return null;
  const date = new Date(latest.date);
  const entries = latest.entries.filter((entry) => entry.text.trim()).slice(0, 3);
  const bodyPreview = latest.body
    ?.trim()
    .split(/\n\s*\n/)[0]
    .replace(/^#+\s*/, "")
    .slice(0, 200);
  return (
    <section className="game-updates" aria-label={t2("Latest update")}>
      <div className="game-updates-heading">
        <h2>{t2("Latest update")}</h2>
        <div className="game-updates-meta">
          <span className="game-updates-version">v{latest.version}</span>
          {Number.isFinite(date.getTime()) && (
            <time dateTime={date.toISOString()}>
              {new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(date)}
            </time>
          )}
        </div>
      </div>
      {entries.length > 0 ? (
        <ul className="game-updates-entries">
          {entries.map((entry, index) => (
            <li key={`${entry.type}-${index}`}>
              <span className={`changelog-badge changelog-badge--${entry.type}`}>{t2(UPDATE_LABELS[entry.type])}</span>
              <span>{entry.text}</span>
            </li>
          ))}
        </ul>
      ) : bodyPreview ? (
        <p className="game-updates-body">
          {bodyPreview}
          {latest.body && latest.body.length > 200 ? "…" : ""}
        </p>
      ) : null}
      <button type="button" className="discovery-link game-updates-history" onClick={() => setShowHistory(true)}>
        {t2("View update history")} <span aria-hidden="true">→</span>
      </button>
      {showHistory &&
        createPortal(
          <ChangelogModal title={t2("Update history")} releases={releases} onClose={() => setShowHistory(false)} />,
          document.body,
        )}
    </section>
  );
}
function roundRobin(list, categories) {
  const groups = categories.map((cat) => list.filter((c) => (c.category ?? "") === cat));
  const out = [];
  for (let round = 0; groups.some((g) => g[round]); round++) {
    for (const group of groups) if (group[round]) out.push(group[round]);
  }
  return out;
}
function useWholeRowPages() {
  const boxRef = useRef(null);
  const measureRef = useRef(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [, setFontsLoaded] = useState(false);
  const [pages, setPages] = useState(null);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const read = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setBox((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    read();
    const observer = new ResizeObserver(() => flushSync(read));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let alive = true;
    void document.fonts?.ready.then(() => {
      if (alive) flushSync(() => setFontsLoaded(true));
    });
    return () => {
      alive = false;
    };
  }, []);
  const measurable = box.w > 0 && box.h > 0;
  useLayoutEffect(() => {
    const layer = measureRef.current;
    if (!measurable || !layer) {
      setPages(null);
      return;
    }
    const cards = Array.from(layer.children);
    const rows = [];
    cards.forEach((card, index) => {
      const last = rows[rows.length - 1];
      if (last && Math.abs(card.offsetTop - last.top) <= 1) last.h = Math.max(last.h, card.offsetHeight);
      else rows.push({ start: index, h: card.offsetHeight, top: card.offsetTop });
    });
    const gap = Number.parseFloat(getComputedStyle(layer).rowGap) || 0;
    const next = [];
    let current2 = { start: 0, rows: 0, used: 0 };
    for (const row of rows) {
      const need = current2.rows === 0 ? row.h : current2.used + gap + row.h;
      if (current2.rows > 0 && need > box.h + 1) {
        next.push({ start: current2.start, end: row.start, rows: current2.rows });
        current2 = { start: row.start, end: 0, rows: 1, used: row.h };
      } else {
        current2.rows++;
        current2.used = need;
      }
    }
    if (current2.rows > 0) next.push({ start: current2.start, end: cards.length, rows: current2.rows });
    setPages((prev) =>
      prev &&
      prev.length === next.length &&
      prev.every((p, i) => p.start === next[i].start && p.end === next[i].end && p.rows === next[i].rows)
        ? prev
        : next,
    );
  });
  return { boxRef, measureRef, measurable, pages };
}
function EventsPanel({ commands }) {
  const t2 = useT();
  const tc = useTCatalog();
  const [sort, setSort] = useState("highlights");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState({ all: true });
  const [page, setPage] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const selRef = useRef(null);
  const popRef = useRef(null);
  const categories = useMemo(() => [...new Set(commands.map((c) => c.category ?? ""))], [commands]);
  const categoryLabel = (cat) => (cat ? tc(cat) : t2("General"));
  const query = search.trim().toLocaleLowerCase();
  const rows = useMemo(() => {
    const description = (c) => {
      const text2 = tc(c.description ?? "").trim();
      return text2.toLocaleLowerCase() === tc(c.name).trim().toLocaleLowerCase() ? "" : text2;
    };
    const filtered = commands.filter(
      (c) =>
        (category.all || (c.category ?? "") === category.value) &&
        (!query ||
          [tc(c.name), tc(c.description ?? ""), c.category ? tc(c.category) : ""].some((v) =>
            v.toLocaleLowerCase().includes(query),
          )),
    );
    const ordered =
      sort === "az"
        ? [...filtered].sort((a, b) => tc(a.name).localeCompare(tc(b.name)))
        : [
            ...roundRobin(
              filtered.filter((c) => description(c)),
              categories,
            ),
            ...roundRobin(
              filtered.filter((c) => !description(c)),
              categories,
            ),
          ];
    return ordered.map((command2) => ({ command: command2, description: description(command2) }));
  }, [commands, categories, category, query, sort, tc]);
  const { boxRef, measureRef, measurable, pages: measured } = useWholeRowPages();
  const pages = useMemo(() => {
    if (measured && measured.length > 0) return measured;
    const out = [];
    for (let start = 0; start < rows.length; start += FALLBACK_PAGE_SIZE) {
      out.push({ start, end: Math.min(rows.length, start + FALLBACK_PAGE_SIZE), rows: 0 });
    }
    return out;
  }, [measured, rows.length]);
  const pageCount = pages.length;
  const current2 = Math.min(page, Math.max(0, pageCount - 1));
  const visible = pageCount > 0 ? rows.slice(pages[current2].start, pages[current2].end) : [];
  const fitRows = measured && pageCount > 1 ? Math.max(pages[0].rows, pages[current2].rows) : 0;
  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e) => {
      if (!menuRef.current?.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      const inside = menuRef.current?.contains(document.activeElement) ?? false;
      setMenuOpen(false);
      if (inside) selRef.current?.focus();
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);
  useEffect(() => {
    if (!menuOpen) return;
    const pop = popRef.current;
    (pop?.querySelector('[aria-checked="true"]') ?? pop?.querySelector("button"))?.focus();
  }, [menuOpen]);
  const onMenuKey = (e) => {
    const items2 = Array.from(e.currentTarget.querySelectorAll('[role="menuitemradio"]'));
    const at = items2.indexOf(document.activeElement);
    const moves = {
      ArrowDown: at + 1,
      ArrowUp: at - 1 + items2.length,
      Home: 0,
      End: items2.length - 1,
    };
    const to2 = moves[e.key];
    if (to2 === undefined || items2.length === 0) return;
    e.preventDefault();
    items2[to2 % items2.length].focus();
  };
  const choose = (next) => {
    setCategory(next);
    setPage(0);
    setMenuOpen(false);
    selRef.current?.focus();
  };
  const changeSort = (next) => {
    setSort(next);
    setPage(0);
  };
  const noEvents = commands.length === 0;
  return (
    <section className="qd-glass qd-ev" aria-labelledby="qd-ev-title">
      <header className="qd-phd">
        <h2 id="qd-ev-title">{t2("Events")}</h2>
        <span className="qd-count ql-num">{commands.length}</span>
        <div className="qd-sorts" role="toolbar" aria-label={t2("Sort")}>
          <button
            type="button"
            aria-pressed={sort === "highlights"}
            className={sort === "highlights" ? "is-on" : undefined}
            title={t2("One from each category first")}
            onClick={() => changeSort("highlights")}
          >
            {t2("Highlights")}
          </button>
          <button
            type="button"
            aria-pressed={sort === "az"}
            className={sort === "az" ? "is-on" : undefined}
            onClick={() => changeSort("az")}
          >
            {t2("A–Z")}
          </button>
        </div>
        <span className="qd-sp" />
        <label className="qd-search">
          <QlIcon name="search" size={17} />
          <input
            type="search"
            aria-label={t2("Search events")}
            placeholder={t2("Search events")}
            value={search}
            disabled={noEvents}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        {categories.length > 1 && (
          <div
            ref={menuRef}
            className="qd-cat"
            onBlur={(e) => {
              if (menuOpen && !menuRef.current?.contains(e.relatedTarget)) setMenuOpen(false);
            }}
          >
            <button
              ref={selRef}
              type="button"
              className="qd-sel"
              title={t2("Category")}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="ql-ellip">{category.all ? t2("All categories") : categoryLabel(category.value)}</span>
              <QlIcon name="chevdown" size={15} />
            </button>
            {menuOpen && (
              <div
                ref={popRef}
                className={`qd-pop${categories.length > TWO_COLUMN_CATEGORIES ? " is-two" : ""}${categories.length > THREE_COLUMN_CATEGORIES ? " is-three" : ""}`}
                role="menu"
                aria-label={t2("Category")}
                onKeyDown={onMenuKey}
              >
                <button
                  type="button"
                  role="menuitemradio"
                  tabIndex={-1}
                  aria-checked={category.all}
                  className={category.all ? "is-on" : undefined}
                  onClick={() => choose({ all: true })}
                >
                  <span className="ql-ellip">{t2("All categories")}</span>
                  <em className="ql-num">{commands.length}</em>
                </button>
                <hr />
                {categories.map((cat) => {
                  const on2 = !category.all && category.value === cat;
                  return (
                    <button
                      key={cat || "__general"}
                      type="button"
                      role="menuitemradio"
                      tabIndex={-1}
                      aria-checked={on2}
                      className={on2 ? "is-on" : undefined}
                      onClick={() => choose({ all: false, value: cat })}
                    >
                      <span className="ql-ellip">{categoryLabel(cat)}</span>
                      <em className="ql-num">{commands.filter((c) => (c.category ?? "") === cat).length}</em>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
        <div className="qd-pgr">
          <span className="ql-num">
            {pageCount > 0 ? current2 + 1 : 0}
            {" / "}
            {pageCount}
          </span>
          <button
            type="button"
            className="qd-pb"
            aria-label={t2("Previous")}
            disabled={current2 === 0 || pageCount === 0}
            onClick={() => setPage(current2 - 1)}
          >
            <QlIcon name="chevleft" size={16} />
          </button>
          <button
            type="button"
            className="qd-pb"
            aria-label={t2("Next")}
            disabled={current2 + 1 >= pageCount}
            onClick={() => setPage(current2 + 1)}
          >
            <QlIcon name="chevright" size={16} />
          </button>
        </div>
      </header>
      <div ref={boxRef} className="qd-gridbox">
        {noEvents ? (
          <div className="qd-none">
            <b>{t2("No events available yet")}</b>
          </div>
        ) : rows.length === 0 ? (
          <div className="qd-none">
            <b>{t2("No events match your filters")}</b>
            {t2("Try another word, or show all categories.")}
          </div>
        ) : (
          <div
            className={`qd-grid${fitRows ? " is-fit" : ""}`}
            style={fitRows ? { gridTemplateRows: `repeat(${fitRows}, auto)` } : undefined}
          >
            {visible.map(({ command: command2, description }) => (
              <EventCard
                key={command2.id}
                name={tc(command2.name)}
                category={categoryLabel(command2.category ?? "")}
                description={description}
              />
            ))}
          </div>
        )}
        {measurable && rows.length > 0 && (
          <div ref={measureRef} className="qd-grid qd-grid-measure" aria-hidden="true" inert>
            {rows.map(({ command: command2, description }) => (
              <EventCard
                key={command2.id}
                name={tc(command2.name)}
                category={categoryLabel(command2.category ?? "")}
                description={description}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
function EventCard({ name: name2, category, description }) {
  return (
    <article className="qd-ei" title={description ? `${name2} · ${description}` : name2}>
      <div className="qd-ei-t">
        <h3>{name2}</h3>
        <span className="qd-ei-k">{category}</span>
      </div>
      {description && <p>{description}</p>}
    </article>
  );
}
