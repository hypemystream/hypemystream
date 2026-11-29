import { useRef, useState, useLayoutEffect, useEffect } from "react";
import { Art } from "../art";
import { CxIcon } from "./icons";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

export function SwitchMenuView({ games, currentId, isLive, inSession, align, direction, onPick, onBrowse }) {
  const t2 = useT();
  const ref = useRef(null);
  const searchRef = useRef(null);
  const [query, setQuery] = useState("");
  const [capacity, setCapacity] = useState(null);
  const [arrow, setArrow] = useState(null);
  const q = query.trim().toLowerCase();
  const matches = q ? games.filter((g) => g.name.toLowerCase().includes(q)) : games;
  const shown = capacity === null ? matches : matches.slice(0, Math.max(capacity, 3));
  const hidden = matches.length - shown.length;
  useLayoutEffect(() => {
    const fit = () => {
      const menu = ref.current;
      const anchor = menu?.parentElement;
      const rows = menu?.querySelector(".qlc-rows");
      if (!menu || !anchor || !rows) return;
      const r = anchor.getBoundingClientRect();
      const bounds = anchor.closest(".qh")?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight };
      const room = direction === "up" ? r.top - bounds.top - 16 : bounds.bottom - r.bottom - 16;
      const row = rows.querySelector(".qlc-mr");
      const rowH = (row?.offsetHeight ?? 54) + 2;
      const chrome = menu.offsetHeight - rows.offsetHeight;
      setCapacity(Math.max(3, Math.floor((room - chrome) / rowH)));
      if (direction === "down") {
        const m2 = menu.getBoundingClientRect();
        const sw = anchor.querySelector("button") ?? anchor;
        const s2 = sw.getBoundingClientRect();
        setArrow(Math.max(18, Math.min(m2.width - 30, s2.left + s2.width / 2 - m2.left - 6)));
      }
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [direction]);
  useEffect(() => {
    searchRef.current?.focus({ preventScroll: true });
  }, []);
  const onKeyDown = (e) => {
    if (e.key === "/" && document.activeElement !== searchRef.current) {
      e.preventDefault();
      searchRef.current?.focus();
    }
  };
  return (
    <dialog
      ref={ref}
      open
      className={`qlc-pop qlc-menu is-${direction} is-${align}`}
      aria-label={t2("Switch live game")}
      onKeyDown={onKeyDown}
      style={arrow === null ? undefined : { "--arrow": `${arrow}px` }}
    >
      <div className="qlc-mh">
        <b>{t2("Which game should gifts go to?")}</b>
        <p>{t2("One game at a time. Switching never ends your LIVE.")}</p>
        <label className="qlc-msrch">
          <CxIcon name="search" size={17} />
          <input
            ref={searchRef}
            type="search"
            value={query}
            placeholder={t2("Find a game in your library")}
            aria-label={t2("Find a game in your library")}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="qlc-kbd" aria-hidden="true">
            /
          </span>
        </label>
      </div>
      <div className="qlc-rows">
        {shown.map((game2) => {
          const isCurrent = game2.id === currentId;
          return (
            <button
              key={game2.id}
              type="button"
              className={`qlc-mr${isCurrent ? (isLive ? " is-cur" : " is-sel") : ""}`}
              aria-current={isCurrent || undefined}
              onClick={() => onPick(game2.id)}
            >
              <span className="qlc-mart" aria-hidden="true">
                <Art src={game2.art} name={game2.name} />
              </span>
              <span className="qlc-nm">
                <b>{game2.name}</b>
                {game2.running && (
                  <span>
                    <span className="qlc-dot is-ok" aria-hidden="true" />
                    {t2("Game running · mod connected")}
                  </span>
                )}
              </span>
              {isCurrent ? (
                isLive ? (
                  <span className="qlc-rt qlc-livetag">
                    <span className="qlc-dot is-live" aria-hidden="true" />
                    {t2("LIVE")}
                  </span>
                ) : (
                  <span className="qlc-rt qlc-seltag">
                    <CxIcon name="check" size={14} />
                    {t2("Selected")}
                  </span>
                )
              ) : (
                <span className="qlc-rt qlc-mk">{inSession ? t2("Switch to this") : t2("Make live")}</span>
              )}
            </button>
          );
        })}
        {shown.length === 0 && <p className="qlc-mempty">{t2("No games match “{query}”", { query: query.trim() })}</p>}
      </div>
      <div className="qlc-mf">
        <span>
          {hidden > 0
            ? t2("+{count} more · search to find them", { count: hidden })
            : tCount(games.length, "{count} game in your library", "{count} games in your library")}
        </span>
        <button type="button" onClick={onBrowse}>
          {t2("Browse all games")}
          <CxIcon name="right" size={15} />
        </button>
      </div>
    </dialog>
  );
}
