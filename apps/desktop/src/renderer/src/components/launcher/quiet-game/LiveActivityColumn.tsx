import { createContext, useMemo, useContext, useRef } from "react";
import { useLiveStats } from "../../../data/live";
import { LiveActivityPanel } from "../../game-page/LiveActivityPanel";
import { useLiveGame } from "../LiveGameContext";
import { QlIcon } from "../icons";
import { ViewerAvatar } from "../top/ViewerAvatar";
import { PanelSwitch } from "./PanelSwitch";
import { QgIcon, PlayGlyph } from "./QgIcons";
import { firedFor, parseActivity } from "./activity";
import { withSlots, slotParams } from "./slots";
import { useWholeRows } from "./wholeRows";
import { useTCatalog, useT, useTGift, useLocale } from "@hms/i18n/react";

const FEED_LIMIT = 20;
const GLYPHS = {
  gift: "gift",
  like: "heart",
  follower: "userplus",
  share: "share",
  chat_command: "chat",
  chat: "chat",
  subscribe: "star",
};
const ActivityContext = createContext({ fired: () => null, gift: () => null });

export function ActivityProvider({ ctl, routedHere, children }) {
  const { visibleMappings, commandsById, gifts, giftsById } = ctl.data;
  return (
    <ActivityLookupProvider
      visibleMappings={visibleMappings}
      commandsById={commandsById}
      gifts={gifts}
      giftsById={giftsById}
      isKeyboard={ctl.engine.isKeyboard}
      routedHere={routedHere}
    >
      {children}
    </ActivityLookupProvider>
  );
}

export function ActivityLookupProvider({
  visibleMappings,
  commandsById,
  gifts,
  giftsById,
  isKeyboard,
  routedHere,
  children,
}) {
  const tCatalog = useTCatalog();
  const value = useMemo(() => {
    const mappings = [];
    for (const m2 of visibleMappings) {
      if (!m2.enabled || m2.locked) continue;
      let name2 = null;
      if (isKeyboard) {
        try {
          const keys2 = m2.keyboardKeys ? JSON.parse(m2.keyboardKeys) : [];
          if (Array.isArray(keys2) && keys2.length > 0) name2 = keys2.map(String).join(" + ");
        } catch {
          name2 = null;
        }
      } else {
        const cmd = m2.commandId ? commandsById.get(m2.commandId) : undefined;
        if (cmd) name2 = cmd.name ? tCatalog(cmd.name) : cmd.code;
      }
      if (!name2) continue;
      const gift2 = m2.trigger === "gift" && m2.giftId ? giftsById.get(m2.giftId) : undefined;
      mappings.push({
        trigger: m2.trigger,
        giftName: m2.trigger === "gift" && m2.giftId ? (gift2?.name ?? `\0${m2.giftId}`) : null,
        likesRequired: m2.likesRequired || 15,
        recurrence: m2.recurrence || 1,
        name: name2,
      });
    }
    const byName = new Map(gifts.map((g) => [g.name.toLowerCase(), g]));
    return {
      fired: (entry) => (routedHere ? firedFor(entry, parseActivity(entry), mappings) : null),
      gift: (name2) => (name2 ? (byName.get(name2.toLowerCase()) ?? null) : null),
    };
  }, [visibleMappings, commandsById, gifts, giftsById, isKeyboard, tCatalog, routedHere]);
  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>;
}

function EntryToken({ entry, giftArt }) {
  if (giftArt?.iconUrl) {
    return (
      <span className="qg-tok is-img">
        <img src={giftArt.iconUrl} alt="" draggable={false} />
      </span>
    );
  }
  return (
    <span className={`qg-tok${entry.trigger === "gift" ? "" : " is-soc"}`}>
      <QlIcon name={GLYPHS[entry.trigger] ?? "bolt"} size={16} />
    </span>
  );
}
function noneLabel(t2, trigger2) {
  switch (trigger2) {
    case "gift":
      return t2("No gift event for this gift");
    case "like":
      return t2("No gift event for likes");
    case "follower":
      return t2("No gift event for follows");
    case "share":
      return t2("No gift event for shares");
    case "subscribe":
      return t2("No gift event for subscribes");
    default:
      return null;
  }
}
function useEntryText(entry) {
  const t2 = useT();
  const tGift = useTGift();
  const lookup = useContext(ActivityContext);
  const parsed = parseActivity(entry);
  const fired = lookup.fired(entry);
  const who = parsed ? (
    <>
      <strong>{parsed.who}</strong> {parsed.gift ? parsed.rest.replace(parsed.gift, tGift(parsed.gift)) : parsed.rest}
    </>
  ) : (
    entry.label
  );
  let firedLine = null;
  if (fired?.kind === "fired") {
    firedLine = (
      <span className="qg-fired">
        <QlIcon name="bolt" size={13} />
        <span className="ql-ellip">
          <b>{fired.name}</b>
          {fired.more > 0 ? ` +${fired.more}` : ""}
          {" · "}
          {t2("fired {count}×", { count: fired.count })}
        </span>
      </span>
    );
  } else if (fired?.kind === "none") {
    const label2 = noneLabel(t2, entry.trigger);
    firedLine = label2 ? <span className="qg-fired is-none">{label2}</span> : null;
  }
  return { who, fired: firedLine };
}
function FeedRow({ entry, timeFormat }) {
  const lookup = useContext(ActivityContext);
  const { who, fired } = useEntryText(entry);
  return (
    <li className="qg-arow">
      <EntryToken entry={entry} giftArt={lookup.gift(parseActivity(entry)?.gift ?? null)} />
      <div className="qg-aw">
        <span className="qg-who">{who}</span>
        <span className="qg-aline">
          {fired ?? <span />}
          <time className="ql-num">{timeFormat.format(new Date(entry.timestamp))}</time>
        </span>
      </div>
    </li>
  );
}

export function ActivityFeed({ entries, timeFormat }) {
  const t2 = useT();
  if (entries.length === 0) {
    return (
      <div className="qg-aempty">
        <span className="qg-emb is-live" aria-hidden="true">
          <QgIcon name="air" size={22} />
        </span>
        <b>{t2("Waiting for the first gift…")}</b>
        <span>{t2("Gifts, likes and follows land here, newest first.")}</span>
      </div>
    );
  }
  return <FeedList entries={entries} timeFormat={timeFormat} />;
}

function FeedList({ entries, timeFormat }) {
  const t2 = useT();
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  useWholeRows(wrapRef, listRef);
  return (
    <div className="qg-listwrap" ref={wrapRef}>
      <ol className="qg-alist qg-scroll" ref={listRef} aria-label={t2("Activity")}>
        {entries.slice(0, FEED_LIMIT).map((entry, i) => (
          <FeedRow key={entry.coalesceKey ?? `${entry.timestamp}-${i}`} entry={entry} timeFormat={timeFormat} />
        ))}
      </ol>
    </div>
  );
}
const NO_ENTRY = { trigger: "gift", label: "", timestamp: 0 };

export function LatestActivity({ entries, timeFormat }) {
  const lookup = useContext(ActivityContext);
  const entry = entries[0];
  const text2 = useEntryText(entry ?? NO_ENTRY);
  if (!entry) return null;
  return (
    <div className="qg-latest">
      <EntryToken entry={entry} giftArt={lookup.gift(parseActivity(entry)?.gift ?? null)} />
      <span className="qg-latest-tx ql-ellip">
        {text2.who}
        {text2.fired && <> {text2.fired}</>}
      </span>
      <time className="ql-num">{timeFormat.format(new Date(entry.timestamp))}</time>
    </div>
  );
}

function valueLabel(unit) {
  switch (unit) {
    case "jewels":
      return "Jewels";
    case "bits":
      return "Bits";
    case "kicks":
      return "Kicks";
    case "currency":
      return "Tips";
    default:
      return "Diamonds";
  }
}

export function useFeedTimeFormat() {
  const locale = useLocale();
  return useMemo(() => new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }), [locale]);
}

export function useStatFormat() {
  const locale = useLocale();
  return useMemo(() => {
    const whole = new Intl.NumberFormat(locale);
    const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
    return (n) => (n < 100000 ? whole.format(n) : compact.format(n));
  }, [locale]);
}

function SessionNumbers({ stats }) {
  const t2 = useT();
  const fmt = useStatFormat();
  const unit = stats?.giftValueUnit ?? "diamonds";
  const cells = [
    ...(unit !== "none"
      ? [{ key: "value", label: t2(valueLabel(unit)), value: stats?.giftValue ?? 0, hero: true, extra: true }]
      : []),
    { key: "gifts", label: t2("Gifts"), value: stats?.gifts ?? 0 },
    { key: "likes", label: t2("Likes"), value: stats?.likes ?? 0 },
    { key: "fired", label: t2("Events fired"), value: stats?.eventsFired ?? 0 },
    { key: "followers", label: t2("Followers"), value: stats?.followers ?? 0, extra: true },
    { key: "shares", label: t2("Shares"), value: stats?.shares ?? 0, extra: true },
  ];
  return (
    <dl className="qg-stats">
      {cells.map((c) => (
        <div key={c.key} className={`qg-st${c.hero ? " is-hero" : ""}${c.extra ? " is-x" : ""}`}>
          <dt>
            {c.hero && unit === "diamonds" && <QlIcon name="diamond" size={14} />}
            <span className="ql-ellip">{c.label}</span>
          </dt>
          <dd className="ql-num">{fmt(c.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
function TopGifters({ stats }) {
  const t2 = useT();
  const fmt = useStatFormat();
  const gifters = stats?.topGifters ?? [];
  if (gifters.length === 0) return null;
  const diamonds = stats?.giftValueUnit === "diamonds";
  return (
    <div className="qg-top3">
      <span className="qg-cap">{t2("Top gifters")}</span>
      <ol>
        {gifters.slice(0, 3).map((g, i) => (
          <li key={g.nickname}>
            <span className="qg-rank">{i + 1}</span>
            <ViewerAvatar className="qg-tav" name={g.nickname} src={g.avatar} tinted />
            <span className="ql-ellip">{g.nickname}</span>
            <b className="ql-num">
              {diamonds && <QlIcon name="diamond" size={13} />}
              {fmt(g.value)}
            </b>
          </li>
        ))}
      </ol>
    </div>
  );
}
function Skeleton() {
  return (
    <div className="qg-skel" aria-hidden="true">
      {["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l"].map((k) => (
        <div key={k} className="qg-srow">
          <i />
          <div>
            <i />
            <i />
          </div>
        </div>
      ))}
    </div>
  );
}
function TestTip({ live }) {
  const t2 = useT();
  const kbd = {
    test: (
      <span className="qg-kbd">
        <PlayGlyph size={9} />
        {t2("Test")}
      </span>
    ),
  };
  return (
    <p className="qg-tip">
      <QgIcon name="bulb" size={17} />
      <span>
        <b>{live ? t2("No gifts yet?") : t2("Not live yet?")}</b>{" "}
        {withSlots(t2("Press {test} on any gift event to fire it in your game now.", slotParams(kbd)), kbd)}
      </span>
    </p>
  );
}

export function LiveActivityColumn({ ctl, resetKey, onView }) {
  const t2 = useT();
  const { live } = useLiveGame();
  const { data: stats } = useLiveStats();
  const timeFormat = useFeedTimeFormat();
  const routedId = ctl.live.liveStatus?.gameId ?? null;
  const onAir = live.state === "connected" || live.state === "reconnecting";
  const showFeed = onAir && routedId !== null;
  const reconnecting = live.state === "reconnecting";
  const empty = !stats || (stats.gifts === 0 && stats.likes === 0 && stats.followers === 0 && stats.shares === 0);
  return (
    <section className="qg-glass qg-act" aria-label={t2("Live activity")}>
      <header className="qg-phd">
        <PanelSwitch
          active="activity"
          onPick={onView}
          giftCount={ctl.data.visibleMappings.length}
          live={live.state === "connected"}
        />
        <h2>{t2("Live activity")}</h2>
        <span className="qg-sp" />
        {showFeed &&
          (reconnecting ? (
            <span className="qg-lbadge is-warn">
              <span className="qg-ld is-warn" aria-hidden="true" />
              {t2("Reconnecting")}
            </span>
          ) : (
            <span className="qg-lbadge">
              <span className="qg-ld is-live" aria-hidden="true" />
              {t2("LIVE")}
            </span>
          ))}
      </header>
      {showFeed ? (
        <>
          <SessionNumbers stats={stats} />
          <TopGifters stats={stats} />
          <div className="qg-fhd">
            <span className="qg-cap">{t2("Activity")}</span>
            <small>{t2("Last 20 · newest first")}</small>
          </div>
        </>
      ) : (
        <div className="qg-offfeed">
          <p>
            {onAir
              ? t2("Gifts land here once they go to a game, newest first.")
              : t2("Gifts, likes and follows land here once you're LIVE, newest first.")}
          </p>
          <Skeleton />
        </div>
      )}
      <div className="qg-feed" hidden={!showFeed}>
        <LiveActivityPanel timeFormat={timeFormat} resetKey={resetKey} visible={showFeed} Renderer={ActivityFeed} />
      </div>
      {showFeed && !empty && <div className="qg-afoot">{t2("Keeps the last 20 · clears when you end LIVE")}</div>}
      {(!onAir || (showFeed && empty)) && <TestTip live={onAir} />}
    </section>
  );
}
