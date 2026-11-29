import { useMemo, useState, useCallback, useRef, useDeferredValue, useEffect, memo } from "react";
import { useInfiniteList, useLoadMoreOnScroll } from "../../../hooks/useInfiniteList";
import { QgPopover, QgMenuItem } from "../quiet-game/QgPopover";
import { MwIcon, MwGem, MwCoin } from "./MwIcons";
import { useStableId, EditedTag, Stepper, Switch } from "./controls";
import { minLikes, LIKE_PRESETS } from "./draft";
import { TRIGGER_MAPPING_LIMITS } from "@hms/api-contract";
import { translateGift, tCount } from "@hms/i18n";
import { useT, useLocale } from "@hms/i18n/react";

const TRIGGER_TABS = [
  { trigger: "gift", label: "Gift", icon: "gift" },
  { trigger: "like", label: "Likes", icon: "like" },
  { trigger: "follower", label: "New follower", icon: "follow" },
  { trigger: "share", label: "Share", icon: "share" },
  { trigger: "chat_command", label: "Chat command", icon: "chat" },
  { trigger: "subscribe", label: "Subscribe", icon: "star" },
];
const GIFT_PAGE_SIZE = 60;
const BANDS = [
  { band: "one", test: (c) => c <= 1 },
  { band: "low", test: (c) => c >= 2 && c <= 99 },
  { band: "mid", test: (c) => c >= 100 && c <= 999 },
  { band: "high", test: (c) => c >= 1000 },
];
const SORTS = [
  { sort: "cheap", label: "Cheapest first" },
  { sort: "pricey", label: "Priciest first" },
  { sort: "az", label: "A–Z" },
];

export function TriggerEditor({
  draft,
  update,
  triggers,
  platform,
  gifts,
  usedGifts,
  isRoblox,
  giftChosen,
  onPickGift,
  chatError = null,
  edited = [],
}) {
  const t2 = useT();
  const tabs = TRIGGER_TABS.filter((tab) => triggers.includes(tab.trigger));
  const pickTrigger = (trigger2) => {
    if (trigger2 === draft.trigger) return;
    const patch = { trigger: trigger2 };
    if (trigger2 === "like" && draft.likesRequired < minLikes(isRoblox)) patch.likesRequired = minLikes(isRoblox);
    update(patch);
  };
  return (
    <section className="qmw-pane" aria-label={t2("What viewers do")}>
      <div className="qmw-trow">
        <fieldset className="qmw-seg qmw-seg-big" aria-label={t2("What viewers do")}>
          {tabs.map((tab) => {
            const on2 = draft.trigger === tab.trigger;
            return (
              <button
                key={tab.trigger}
                type="button"
                aria-pressed={on2}
                className={on2 ? "is-on" : undefined}
                onClick={() => pickTrigger(tab.trigger)}
              >
                <MwIcon name={tab.icon} size={17} />
                <span className="qmw-seg-l">{t2(tab.label)}</span>
              </button>
            );
          })}
        </fieldset>
      </div>
      {draft.trigger === "gift" ? (
        <GiftPicker
          gifts={gifts}
          selectedId={draft.giftId}
          anyChosen={giftChosen && draft.giftId === null}
          usedGifts={usedGifts}
          youtube={platform === "youtube"}
          onPick={onPickGift}
        />
      ) : draft.trigger === "like" ? (
        <LikesForm
          draft={draft}
          update={update}
          isRoblox={isRoblox}
          perViewer={platform === "tiktok"}
          edited={edited}
        />
      ) : draft.trigger === "share" ? (
        <ShareForm draft={draft} update={update} edited={edited} />
      ) : draft.trigger === "chat_command" ? (
        <ChatForm draft={draft} update={update} platform={platform} error={chatError} edited={edited} />
      ) : (
        <div className="qmw-note">
          <MwIcon name="info" />
          <span>
            {draft.trigger === "follower"
              ? t2("Fires once each time someone follows you during your LIVE. Nothing to set up.")
              : platform === "youtube"
                ? t2("Fires once each time someone becomes a channel member during your stream. Nothing to set up.")
                : t2("Fires once each time someone subscribes during your stream. Nothing to set up.")}
          </span>
        </div>
      )}
    </section>
  );
}

export function GiftPicker({ gifts, selectedId, anyChosen, usedGifts = new Map(), youtube, onPick }) {
  const t2 = useT();
  const locale = useLocale();
  const num = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const [search, setSearch] = useState("");
  const [band, setBand] = useState("all");
  const [sort, setSort] = useState("cheap");
  const [sortAnchor, setSortAnchor] = useState(null);
  const closeSort = useCallback(() => setSortAnchor(null), []);
  const gridRef = useRef(null);
  const names = useMemo(() => new Map(gifts.map((g) => [g.id, translateGift(locale, g.name)])), [gifts, locale]);
  const deferred = useDeferredValue(search.trim().toLowerCase());
  const searched = useMemo(
    () =>
      deferred === ""
        ? gifts
        : gifts.filter(
            (g) => g.name.toLowerCase().includes(deferred) || (names.get(g.id) ?? "").toLowerCase().includes(deferred),
          ),
    [gifts, deferred, names],
  );
  const counts = useMemo(() => {
    const out = { all: searched.length, one: 0, low: 0, mid: 0, high: 0 };
    for (const g of searched) for (const b of BANDS) if (b.test(g.coinValue)) out[b.band] += 1;
    return out;
  }, [searched]);
  const shown = useMemo(() => {
    const test = BANDS.find((b) => b.band === band)?.test;
    const list = test ? searched.filter((g) => test(g.coinValue)) : [...searched];
    if (sort === "pricey") list.sort((a, b) => b.coinValue - a.coinValue);
    else if (sort === "az")
      list.sort((a, b) =>
        (names.get(a.id) ?? a.name).localeCompare(names.get(b.id) ?? b.name, locale, { sensitivity: "base" }),
      );
    else list.sort((a, b) => a.coinValue - b.coinValue);
    return list;
  }, [searched, band, sort, names, locale]);
  const selectedIndex = selectedId ? shown.findIndex((g) => g.id === selectedId) : -1;
  const { visible, hasMore, loadMore } = useInfiniteList(shown, {
    pageSize: GIFT_PAGE_SIZE,
    resetKey: `${deferred}|${band}|${sort}`,
    mustIncludeIndex: selectedIndex,
  });
  const attachGrid = useLoadMoreOnScroll({
    rootRef: gridRef,
    itemSelector: ".qmw-gt",
    hasMore,
    renderedCount: visible.length,
    onLoadMore: loadMore,
  });
  const scrolledFor = useRef(null);
  useEffect(() => {
    if (!selectedId || scrolledFor.current === selectedId || visible.length === 0) return;
    const frame = requestAnimationFrame(() => {
      const tile = Array.from(gridRef.current?.querySelectorAll("[data-gift-id]") ?? []).find(
        (el) => el.dataset.giftId === selectedId,
      );
      if (!tile) return;
      scrolledFor.current = selectedId;
      tile.scrollIntoView?.({ block: "center", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, visible.length]);
  const bandLabel = (b) => {
    switch (b) {
      case "all":
        return t2("All");
      case "one":
        return youtube ? tCount(1, "{count} Jewel", "{count} Jewels") : tCount(1, "{count} coin", "{count} coins");
      case "low":
        return `${num.format(2)}–${num.format(99)}`;
      case "mid":
        return `${num.format(100)}–${num.format(999)}`;
      default:
        return `${num.format(1000)}+`;
    }
  };
  const sortLabel = t2(SORTS.find((s2) => s2.sort === sort)?.label ?? "Cheapest first");
  return (
    <>
      <div className="qmw-grow">
        <label className="qmw-inp qmw-gsearch">
          <MwIcon name="search" size={17} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t2("Search {count} gifts", { count: num.format(gifts.length) })}
            aria-label={t2("Search gifts")}
          />
        </label>
        <fieldset className="qmw-chips qmw-bands" aria-label={t2("Gift price")}>
          {["all", "one", "low", "mid", "high"].map((b) => (
            <button
              key={b}
              type="button"
              className={`qmw-ch qmw-ch-f${band === b ? " is-on" : ""}`}
              aria-pressed={band === b}
              onClick={() => setBand(b)}
            >
              {bandLabel(b)} <span className="qmw-n ql-num">{num.format(counts[b])}</span>
            </button>
          ))}
        </fieldset>
        <button
          type="button"
          className="qmw-sortb"
          aria-haspopup="menu"
          aria-expanded={sortAnchor !== null}
          aria-label={t2("Sort gifts: {order}", { order: sortLabel })}
          onClick={(e) => {
            const anchor = e.currentTarget;
            setSortAnchor((cur) => (cur ? null : anchor));
          }}
        >
          <MwIcon name="sort" size={15} />
          <span className="qmw-sortl">{sortLabel}</span>
          <MwIcon name="down" size={14} />
        </button>
      </div>
      <div ref={attachGrid} className="qmw-grid qmw-scroll" aria-label={t2("Gifts")}>
        <button
          type="button"
          className={`qmw-gt qmw-any${anyChosen ? " is-sel" : ""}`}
          aria-pressed={anyChosen}
          onClick={() => onPick(null)}
        >
          {anyChosen && <Check />}
          <span className="qmw-ai">
            <MwIcon name="gift" size={30} />
          </span>
          <b>{t2("Any gift")}</b>
          <span className="qmw-gsub">{t2("every gift")}</span>
        </button>
        {visible.map((g) => (
          <GiftTile
            key={g.id}
            gift={g}
            name={names.get(g.id) ?? g.name}
            selected={g.id === selectedId}
            used={usedGifts.has(g.id)}
            usedBy={usedGifts.get(g.id) ?? null}
            youtube={youtube}
            num={num}
            onPick={onPick}
          />
        ))}
        {shown.length === 0 && <p className="qmw-none">{t2("No gifts match your search.")}</p>}
      </div>
      {sortAnchor && (
        <QgPopover anchor={sortAnchor} onClose={closeSort} align="right" label={t2("Sort gifts")}>
          {SORTS.map((s2) => (
            <QgMenuItem
              key={s2.sort}
              checked={sort === s2.sort}
              icon={<MwIcon name="check" size={15} className="qmw-menu-ck" />}
              onClick={() => {
                setSort(s2.sort);
                closeSort();
              }}
            >
              {t2(s2.label)}
            </QgMenuItem>
          ))}
        </QgPopover>
      )}
    </>
  );
}

function Check() {
  return (
    <span className="qmw-ck" aria-hidden="true">
      <MwIcon name="check" size={13} />
    </span>
  );
}
const GiftTile = memo(function GiftTile2({ gift: g, name: name2, selected, used, usedBy, youtube, num, onPick }) {
  const t2 = useT();
  const value = youtube ? t2("{count} Jewels", { count: g.coinValue }) : t2("{count} coins", { count: g.coinValue });
  const unavailable = g.availability === "unavailable";
  return (
    <button
      type="button"
      data-gift-id={g.id}
      className={`qmw-gt${selected ? " is-sel" : ""}${used ? " is-used" : ""}${unavailable ? " is-unav" : ""}`}
      aria-pressed={selected}
      onClick={() => onPick(selected ? null : g.id)}
      title={`${name2} · ${value}${used ? ` · ${usedBy ? t2("Already mapped to {event}", { event: usedBy }) : t2("Already mapped")}` : ""}${unavailable ? ` · ${t2("Unavailable in your country")}` : ""}`}
    >
      {selected && <Check />}
      {used && !selected && <span className="qmw-used">{t2("In use")}</span>}
      {g.iconUrl ? (
        <img src={g.iconUrl} alt="" loading="lazy" decoding="async" draggable={false} />
      ) : (
        <span className="qmw-ai">
          <MwIcon name="gift" size={30} />
        </span>
      )}
      <b>{name2}</b>
      {unavailable ? (
        <span className="qmw-gsub qmw-warnt">{t2("Unavailable")}</span>
      ) : (
        <span className="qmw-gsub">
          {youtube ? <MwGem /> : <MwCoin />}
          <span className="ql-num">{num.format(g.coinValue)}</span>
        </span>
      )}
    </button>
  );
});
function LikesForm({ draft, update, isRoblox, perViewer, edited }) {
  const t2 = useT();
  const hint = useStableId("qmw-likes");
  const min = minLikes(isRoblox);
  return (
    <div className="qmw-form">
      <div className="qmw-fr">
        <div className="qmw-lb">
          {t2("Likes needed")}
          <EditedTag on={edited.includes("likesRequired")} />
          <small id={hint}>
            {perViewer ? t2("From one viewer. TikTok sends likes in batches of 15.") : t2("From one viewer.")}
          </small>
        </div>
        <div className="qmw-ctl">
          <fieldset className="qmw-chips" aria-label={t2("Likes needed")}>
            {LIKE_PRESETS.filter((n) => n >= min).map((n) => (
              <button
                key={n}
                type="button"
                className={`qmw-ch qmw-ch-c${draft.likesRequired === n ? " is-on" : ""}`}
                aria-pressed={draft.likesRequired === n}
                onClick={() => update({ likesRequired: n })}
              >
                {n}
              </button>
            ))}
          </fieldset>
          <div className="qmw-hrow">
            <span className="qmw-help">{t2("Or any number")}</span>
            <Stepper
              label={t2("Likes needed")}
              describedBy={hint}
              value={draft.likesRequired}
              min={min}
              max={TRIGGER_MAPPING_LIMITS.likesRequired.max}
              onChange={(n) => update({ likesRequired: n })}
            />
            <span className="qmw-help">
              {t2("{min} to {max}", { min, max: TRIGGER_MAPPING_LIMITS.likesRequired.max.toLocaleString() })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
function ShareForm({ draft, update, edited }) {
  const t2 = useT();
  const on2 = draft.userCooldownMs > 0;
  return (
    <div className="qmw-form">
      <div className="qmw-fr">
        <div className="qmw-lb">
          {t2("Per-viewer cooldown")}
          <EditedTag on={edited.includes("userCooldownMs")} />
          <small>{t2("How long each viewer waits before their shares fire this again")}</small>
        </div>
        <div className="qmw-ctl">
          <div className="qmw-hrow">
            <Switch
              checked={on2}
              label={t2("Per-viewer cooldown")}
              onChange={(v) => update({ userCooldownMs: v ? 10000 : 0 })}
            />
            {on2 && (
              <Stepper
                label={t2("Seconds")}
                value={draft.userCooldownMs}
                scale={1000}
                min={1}
                max={TRIGGER_MAPPING_LIMITS.userCooldownMs.max / 1000}
                unit={t2("sec")}
                onChange={(ms2) => update({ userCooldownMs: ms2 })}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
function ChatForm({ draft, update, platform, error: error2, edited }) {
  const t2 = useT();
  const cmdId = useStableId("qmw-cmd");
  const errId = useStableId("qmw-cmd-err");
  const inputRef = useRef(null);
  const errorSeq = error2?.n ?? 0;
  useEffect(() => {
    if (errorSeq > 0) inputRef.current?.focus();
  }, [errorSeq]);
  const youtube = platform === "youtube";
  const max = TRIGGER_MAPPING_LIMITS.cooldownMs.max / 1000;
  return (
    <div className="qmw-form">
      <div className="qmw-fr">
        <label className="qmw-lb" htmlFor={cmdId}>
          {t2("Command")}
          <EditedTag on={edited.includes("chatCommand")} />
          <small>{t2("What a viewer types in chat. Capital letters don't matter.")}</small>
        </label>
        <div className="qmw-ctl">
          <span className={`qmw-inp qmw-inp-cmd${error2 ? " is-bad" : ""}`}>
            <input
              ref={inputRef}
              id={cmdId}
              aria-invalid={error2 ? true : undefined}
              aria-describedby={error2 ? errId : undefined}
              value={draft.chatCommand}
              placeholder="!jump"
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => update({ chatCommand: e.target.value })}
            />
          </span>
          {error2 && (
            <span id={errId} className="qmw-fierr" role="alert">
              <MwIcon name="warn" size={15} />
              {error2.text}
            </span>
          )}
        </div>
      </div>
      <div className="qmw-sect">
        {t2("Cooldowns")}
        <small>{t2("In seconds. 0 = no cooldown.")}</small>
      </div>
      <div className="qmw-fr">
        <div className="qmw-lb">
          {t2("For everyone")}
          <EditedTag on={edited.includes("cooldownMs")} />
          <small>{t2("After anyone uses it, nobody can until this passes")}</small>
        </div>
        <div className="qmw-ctl">
          <Stepper
            label={t2("Cooldown for everyone, in seconds")}
            value={draft.cooldownMs}
            scale={1000}
            min={0}
            max={max}
            unit={t2("sec")}
            onChange={(ms2) => update({ cooldownMs: ms2 })}
          />
        </div>
      </div>
      <div className="qmw-fr">
        <div className="qmw-lb">
          {t2("For each viewer")}
          <EditedTag on={edited.includes("userCooldownMs")} />
          <small>{t2("Before the same viewer can use it again")}</small>
        </div>
        <div className="qmw-ctl">
          <Stepper
            label={t2("Cooldown for each viewer, in seconds")}
            value={draft.userCooldownMs}
            scale={1000}
            min={0}
            max={max}
            unit={t2("sec")}
            onChange={(ms2) => update({ userCooldownMs: ms2 })}
          />
        </div>
      </div>
      <div className="qmw-fr">
        <div className="qmw-lb">
          {youtube ? t2("Members only") : t2("Super fans only")}
          <EditedTag on={edited.includes("subscribersOnly")} />
          <small>
            {youtube ? t2("Only your channel members can use it") : t2("Only your TikTok subscribers can use it")}
          </small>
        </div>
        <div className="qmw-ctl qmw-ctl-sw">
          <Switch
            checked={draft.subscribersOnly}
            label={youtube ? t2("Members only") : t2("Super fans only")}
            onChange={(v) => update({ subscribersOnly: v })}
          />
        </div>
      </div>
    </div>
  );
}
