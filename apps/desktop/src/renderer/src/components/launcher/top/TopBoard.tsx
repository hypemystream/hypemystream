import { useMemo, useState, useId, useRef, useLayoutEffect } from "react";
import { QlIcon } from "../icons";
import { ViewerAvatar } from "./ViewerAvatar";
import { useT, useLocale } from "@hms/i18n/react";

const TOP_BOARD_MODES = ["gifters", "likers", "sharers"];
const TOP_BOARD_STORAGE_KEY = "hms.play.topBoard";
function readTopBoardMode() {
  try {
    const saved = window.localStorage.getItem(TOP_BOARD_STORAGE_KEY);
    return TOP_BOARD_MODES.find((mode) => mode === saved) ?? "gifters";
  } catch {
    return "gifters";
  }
}
function saveTopBoardMode(mode) {
  try {
    window.localStorage.setItem(TOP_BOARD_STORAGE_KEY, mode);
  } catch {}
}
const MODE_COPY = {
  gifters: { tab: "Gifters", title: "Top gifters", waiting: "Waiting for gifts", icon: "gift" },
  likers: { tab: "Likers", title: "Top likers", waiting: "Waiting for likes", icon: "heart" },
  sharers: { tab: "Sharers", title: "Top sharers", waiting: "Waiting for shares", icon: "share" },
};
function entriesFor(stats, mode) {
  if (!stats) return [];
  if (mode === "likers") return stats.topLikers ?? [];
  if (mode === "sharers") return stats.topSharers ?? [];
  return stats.topGifters ?? [];
}

export function TopBoard({ stats, unit, unitLabel, capabilities, initialMode }) {
  const t2 = useT();
  const locale = useLocale();
  const fmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const [mode, setMode] = useState(() => initialMode ?? readTopBoardMode());
  const uid = useId();
  const tabRefs = useRef({});
  const choose = (next, focus = false) => {
    setMode(next);
    if (initialMode === undefined) saveTopBoardMode(next);
    if (focus) tabRefs.current[next]?.focus();
  };
  const onTabKey = (event2) => {
    const at = TOP_BOARD_MODES.indexOf(mode);
    const last = TOP_BOARD_MODES.length - 1;
    const to2 =
      event2.key === "ArrowRight" || event2.key === "ArrowDown"
        ? at === last
          ? 0
          : at + 1
        : event2.key === "ArrowLeft" || event2.key === "ArrowUp"
          ? at === 0
            ? last
            : at - 1
          : event2.key === "Home"
            ? 0
            : event2.key === "End"
              ? last
              : -1;
    if (to2 < 0) return;
    event2.preventDefault();
    choose(TOP_BOARD_MODES[to2], true);
  };
  const copy = MODE_COPY[mode];
  const compact = useCompactTabs(t2(copy.title), TOP_BOARD_MODES.map((m2) => t2(MODE_COPY[m2].tab)).join("|"));
  const entries = entriesFor(stats, mode);
  const unavailable =
    (mode === "likers" && capabilities?.perViewerLikes === false) ||
    (mode === "sharers" && capabilities?.share === false);
  const valueLabel = mode === "likers" ? t2("Likes") : mode === "sharers" ? t2("Shares") : unitLabel;
  const podium = [
    { rank: 2, entry: entries[1] },
    { rank: 1, entry: entries[0] },
    { rank: 3, entry: entries[2] },
  ];
  return (
    <div className="qh-sc-pod">
      <div ref={compact.headRef} className={`qtp-head${compact.on ? " is-compact" : ""}`}>
        <div className="qh-zl qtp-title">
          <QlIcon name="crown" size={15} />
          <span ref={compact.titleRef} className="qtp-title-tx">
            {t2(copy.title)}
          </span>
        </div>
        <div ref={compact.tabsRef} className="qtp-tabs" role="tablist" aria-label={t2("Top viewers")}>
          {TOP_BOARD_MODES.map((m2) => {
            const selected = m2 === mode;
            return (
              <button
                key={m2}
                ref={(el) => {
                  tabRefs.current[m2] = el;
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${m2}`}
                className="qtp-tab"
                aria-selected={selected}
                aria-controls={`${uid}-panel`}
                tabIndex={selected ? 0 : -1}
                title={compact.on ? t2(MODE_COPY[m2].tab) : undefined}
                onClick={() => choose(m2)}
                onKeyDown={onTabKey}
              >
                <QlIcon name={MODE_COPY[m2].icon} size={14} />
                <span className="qtp-tab-tx">{t2(MODE_COPY[m2].tab)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="qh-podium" role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${mode}`}>
        <div key={mode} className="qh-pods qtp-pods">
          {podium.map(({ rank: rank2, entry }) => (
            <div key={rank2} className={`qh-pod qh-p${rank2}${entry ? "" : " is-empty"}`}>
              {rank2 === 1 && (
                <span className="qh-crown">
                  <QlIcon name="crown" size={18} />
                </span>
              )}
              {entry ? (
                <ViewerAvatar className="qh-av" name={entry.nickname} src={entry.avatar} />
              ) : (
                <span className="qh-av" aria-hidden="true">
                  –
                </span>
              )}
              <span className="qh-pn">
                {entry
                  ? entry.nickname
                  : rank2 === 1
                    ? unavailable
                      ? t2("Not on this platform")
                      : t2(copy.waiting)
                    : "–"}
              </span>
              <span className="qh-pv ql-num">
                {entry && (
                  <>
                    {mode === "gifters" ? (
                      unit === "diamonds" && <QlIcon name="diamond" size={12} />
                    ) : (
                      <QlIcon name={copy.icon} size={12} />
                    )}
                    {fmt.format(entry.value)}
                    <span className="qtp-sr"> {valueLabel}</span>
                  </>
                )}
              </span>
              <span className="qh-step" aria-hidden="true">
                {rank2}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function useCompactTabs(title, labels) {
  const headRef = useRef(null);
  const titleRef = useRef(null);
  const tabsRef = useRef(null);
  const fullWidth = useRef(0);
  const [on2, setOn] = useState(false);
  useLayoutEffect(() => {
    if (labels) setOn(false);
  }, [labels]);
  useLayoutEffect(() => {
    const head = headRef.current;
    const text2 = titleRef.current;
    const tabs = tabsRef.current;
    if (!head || !text2 || !tabs || !title) return;
    const fit = () => {
      if (!on2) fullWidth.current = tabs.scrollWidth;
      const need = 15 + 8 + text2.scrollWidth + 12 + fullWidth.current;
      setOn(head.clientWidth > 0 && need > head.clientWidth);
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(head);
    return () => observer.disconnect();
  }, [on2, title]);
  return { headRef, titleRef, tabsRef, on: on2 };
}
