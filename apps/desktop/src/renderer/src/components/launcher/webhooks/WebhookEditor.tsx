import {
  useId,
  useState,
  useCallback,
  useRef,
  useMemo,
  useLayoutEffect,
  useEffect,
  useDeferredValue,
  memo,
} from "react";

import { createPortal } from "react-dom";
import { useInfiniteList, useLoadMoreOnScroll } from "../../../hooks/useInfiniteList";
import { playOnConfiguredAudioOutput } from "../../../lib/audio-output";
import { Rich } from "../banner-editor/text";
import { QgDialog, QgPopover, QgMenuItem } from "../quiet-game/QgPopover";
import { RequestPreview } from "./RequestPreview";
import { WhConfirm } from "./WhConfirm";
import { WhIcon } from "./WhIcons";
import { sameDraft, checkDraft } from "./draft";
import {
  describeAddress,
  hostLabel,
  SAMPLE_VIEWER,
  usedTokens,
  splitUrlTokens,
  applyUrlTokens,
  formatBytes,
  formatWait,
  parseWait,
  stepWait,
  outcomeWords,
  splitExt,
  outcomeDetail,
} from "./model";
import { slots, plain } from "./rich";
import { tCount } from "@hms/i18n";
import { useT, useTGift, useLocale } from "@hms/i18n/react";

const TRIGGER_TABS = [
  { trigger: "gift", label: "A gift", icon: "gift" },
  { trigger: "follower", label: "New follower", icon: "follow" },
  { trigger: "share", label: "Share", icon: "share" },
  { trigger: "chat_command", label: "Chat command", icon: "chat" },
];
const WAIT_CHIPS = [0, 2000, 10000, 60000];
const ESC_KEY = "Esc";
const AV_A = "PP";
const AV_B = "MO";
const AV_TEST = "TU";
const OTHER_VIEWER = "mochi.plays";
const NBSP_END = " ";
const BANDS = [
  { band: "one", test: (c) => c <= 1 },
  { band: "low", test: (c) => c >= 2 && c <= 99 },
  { band: "mid", test: (c) => c >= 100 && c <= 999 },
  { band: "high", test: (c) => c >= 1000 },
];
const GIFT_PAGE = 60;
const FOCUSABLE =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function WebhookEditor(props) {
  const t = useT();
  const tGift = useTGift();
  const { mapping, initial, gifts, sounds, platformName, triggers, hideAddress, profiles, onClose } = props;
  const titleId = useId();
  const profileSelectId = useId();
  const [draft, setDraft] = useState(initial);
  const update = useCallback((patch) => setDraft((d) => ({ ...d, ...patch })), []);
  const [problem, setProblem] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [outcome, setOutcome] = useState(props.lastOutcome);
  const [confirm, setConfirm] = useState(
    props.initialConfirm === "delete"
      ? { kind: "delete" }
      : props.initialConfirm === "remove-sound" && initial.audioUploadId
        ? { kind: "remove-sound", id: initial.audioUploadId }
        : null,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const winRef = useRef(null);
  const bodyRef = useRef(null);
  const urlRef = useRef(null);
  const cmdRef = useRef(null);
  const searchRef = useRef(null);
  const soundRef = useRef(null);
  const waitRef = useRef(null);
  const triggerRef = useRef(null);
  const deleteRef = useRef(null);
  const dirty = !sameDraft(draft, initial);
  const giftMap = useMemo(() => new Map(gifts.map((g) => [g.id, g])), [gifts]);
  const gift = draft.giftId ? (giftMap.get(draft.giftId) ?? null) : null;
  const giftLabel = gift ? tGift(gift.name) : null;
  const sound = draft.audioUploadId ? (sounds.find((s) => s.id === draft.audioUploadId) ?? null) : null;
  const focusSection = useCallback((section) => {
    requestAnimationFrame(() => {
      let el;
      if (section === "address") el = urlRef.current;
      else if (section === "command") el = cmdRef.current;
      else if (section === "gift") el = searchRef.current;
      else if (section === "trigger") el = triggerRef.current?.querySelector("button");
      else if (section === "wait") el = waitRef.current;
      else if (section === "sound") el = soundRef.current?.querySelector("button");
      el?.focus();
      el?.scrollIntoView?.({ block: "center" });
    });
  }, []);
  const focusOnOpen = useRef(props.focus);
  useLayoutEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const target = focusOnOpen.current;
    if (target && target !== "trigger") focusSection(target);
    else winRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [focusSection]);
  const requestClose = useCallback(() => {
    if (dirty && !saving) setConfirm({ kind: "discard" });
    else onClose();
  }, [dirty, saving, onClose]);
  useEffect(() => {
    const onKey = (e) => {
      if (confirm || menuOpen) return;
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
        return;
      }
      const win = winRef.current;
      if (e.key !== "Tab" || !win) return;
      const items = Array.from(win.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const now = document.activeElement;
      if (!win.contains(now) || (e.shiftKey && now === first) || (!e.shiftKey && now === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirm, menuOpen, requestClose]);
  const save = async () => {
    const found = checkDraft(draft);
    setProblem(found);
    setSaveError(null);
    if (found) {
      focusSection(found.field === "url" ? "address" : "command");
      return;
    }
    setSaving(true);
    const error = await props.onSave(draft);
    setSaving(false);
    if (error) setSaveError(error);
  };
  const sendTest = async () => {
    const found = checkDraft({ ...draft, trigger: draft.trigger === "chat_command" ? "gift" : draft.trigger });
    if (found) {
      setProblem(found);
      focusSection("address");
      return;
    }
    setProblem(null);
    setTesting(true);
    try {
      setOutcome(await props.onTest(draft));
    } finally {
      setTesting(false);
    }
  };
  const isNew = mapping === null;
  const urlProblem = problem?.field === "url" ? t(problem.message) : null;
  const cmdProblem = problem?.field === "chatCommand" ? t(problem.message) : null;
  const info = describeAddress(draft.url);
  const suggestedName = `${eventWord(draft, giftLabel, t)} → ${info.valid ? hostLabel(info) : "…"}`;
  return createPortal(
    <div
      className="qwh-ed"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <dialog open ref={winRef} className="we-win" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <header className="we-mhd">
          <span className="we-hk" aria-hidden="true">
            <WhIcon name="hook" size={19} />
          </span>
          <h1 id={titleId}>{isNew ? t("New webhook") : t("Edit webhook")}</h1>
          <label className="we-nm">
            <span className="we-nml">{t("Name")}</span>
            <input
              value={draft.name}
              maxLength={80}
              placeholder={suggestedName}
              aria-label={t("Name")}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          <span className="we-sp" />
          {profiles && profiles.length > 0 && (
            <label className="we-prof" htmlFor={profileSelectId}>
              <WhIcon name="list" size={15} />
              <span>{t("Profile")}</span>
              <select
                id={profileSelectId}
                value={draft.profileId}
                onChange={(e) => update({ profileId: e.target.value })}
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <WhIcon name="down" size={14} />
            </label>
          )}
          <span className="we-meta">
            {props.platform === "tiktok" && <WhIcon name="tiktok" size={15} />}
            {platformName}
          </span>
          <button type="button" className="we-iconbtn" aria-label={t("Close")} onClick={requestClose}>
            <WhIcon name="x" size={18} />
          </button>
        </header>
        <div className="we-body" ref={bodyRef}>
          <section className="we-part we-colA" aria-label={t("When this happens")}>
            <div className="we-phd">
              <span className="we-st">1</span>
              <h2>{t("When this happens")}</h2>
            </div>
            <fieldset ref={triggerRef} className="we-seg we-big" aria-label={t("When this happens")}>
              {TRIGGER_TABS.filter((tab) => triggers.includes(tab.trigger)).map((tab) => (
                <button
                  key={tab.trigger}
                  type="button"
                  aria-pressed={draft.trigger === tab.trigger}
                  className={draft.trigger === tab.trigger ? "is-on" : undefined}
                  onClick={() => {
                    update({ trigger: tab.trigger });
                    setProblem(null);
                  }}
                >
                  <WhIcon name={tab.icon} size={17} />
                  {t(tab.label)}
                </button>
              ))}
            </fieldset>
            {draft.trigger === "gift" && (
              <GiftPicker
                gifts={gifts}
                selectedId={draft.giftId}
                youtube={props.platform === "youtube"}
                searchRef={searchRef}
                onPick={(giftId) => update({ giftId })}
                note={t(
                  "Cheapest first · in a combo, each gift can send once, and any that land inside the wait are skipped.",
                )}
              />
            )}
            {draft.trigger === "chat_command" && (
              <ChatPanel
                value={draft.chatCommand}
                inputRef={cmdRef}
                error={cmdProblem}
                onChange={(chatCommand) => {
                  update({ chatCommand });
                  if (problem?.field === "chatCommand") setProblem(null);
                }}
              />
            )}
            {(draft.trigger === "follower" || draft.trigger === "share") && <TriggerCard trigger={draft.trigger} />}
          </section>
          <div className="we-colR">
            <section className="we-part" aria-label={t("Send it to this address")}>
              <div className="we-phd">
                <span className="we-st">2</span>
                <h2>{t("Send it to this address")}</h2>
                <span className="we-sub">{t("Paste the address your tool gave you")}</span>
              </div>
              <AddressField
                url={draft.url}
                hidden={hideAddress}
                inputRef={urlRef}
                error={urlProblem}
                platformName={platformName}
                trigger={draft.trigger}
                giftLabel={giftLabel}
                chatCommand={draft.chatCommand}
                onChange={(url) => {
                  update({ url });
                  if (problem?.field === "url") setProblem(null);
                }}
              />
              {outcome && !outcome.ok && !testing && (
                <ul className="we-trbl" aria-label={t("Test didn't work? Check these")}>
                  <li>
                    <Rich text={t("Is your tool **open and listening** at this address?")} />
                  </li>
                  <li>
                    <Rich text={t("Did you copy the **whole address**?")} />
                  </li>
                  <li>
                    <Rich
                      text={
                        draft.method === "POST"
                          ? t("Does it expect **In the message** (POST)?")
                          : t("Does it expect **In the address** (GET)?")
                      }
                    />
                  </li>
                </ul>
              )}
              <div className="we-blk we-how">
                <div className="we-lb">
                  {t("How to send it")}
                  <small>{t("Not sure? Keep the first one")}</small>
                </div>
                <fieldset className="we-meths" aria-label={t("How to send it")}>
                  {["POST", "GET"].map((method) => (
                    <label key={method} className={`we-mo${draft.method === method ? " is-on" : ""}`}>
                      <input
                        type="radio"
                        className="we-rdi"
                        name={`${titleId}-method`}
                        checked={draft.method === method}
                        onChange={() => update({ method })}
                      />
                      <span className={`we-meth${method === "GET" ? " is-get" : ""}`}>{method}</span>
                      <span className="we-motx">
                        <b>{method === "POST" ? t("In the message") : t("In the address")}</b>
                        <span className="we-md">
                          {method === "POST" ? t("Most tools want this") : t("For simple links")}
                        </span>
                      </span>
                      <span className="we-rd" aria-hidden="true" />
                    </label>
                  ))}
                </fieldset>
                <button type="button" className="we-peekl" onClick={() => setConfirm({ kind: "peek" })}>
                  <WhIcon name="eye" size={14} />
                  {t("See exactly what your tool gets")}
                  <WhIcon name="right" size={14} />
                </button>
              </div>
            </section>
            <section className="we-part is-opt" aria-label={t("Extras")}>
              <div className="we-phd">
                <span className="we-st is-g">3</span>
                <h2>{t("Extras")}</h2>
                <span className="we-sub">{t("Optional")}</span>
              </div>
              <div className="we-extras">
                <div className="we-blk">
                  <div className="we-lb">
                    {t("Also play a sound")}
                    <small>{t("on this PC · from your sounds")}</small>
                  </div>
                  <SoundList
                    listRef={soundRef}
                    sounds={sounds}
                    selectedId={draft.audioUploadId}
                    onPick={(audioUploadId) => update({ audioUploadId })}
                    onUpload={async () => {
                      const added = await props.onUploadSound();
                      if (added) update({ audioUploadId: added.id });
                    }}
                    onRemove={(id) => setConfirm({ kind: "remove-sound", id })}
                    onMenu={setMenuOpen}
                  />
                  {sound && (
                    <div className="we-sopts">
                      <label className="we-rng">
                        <WhIcon name="volume" size={17} />
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(draft.volume * 100)}
                          aria-label={t("Volume")}
                          onChange={(e) => update({ volume: Number(e.target.value) / 100 })}
                          style={{ "--v": `${Math.round(draft.volume * 100)}%` }}
                        />
                        <output className="ql-num">{Math.round(draft.volume * 100)}%</output>
                      </label>
                      {draft.trigger === "gift" && (
                        <div className="we-row2">
                          <div className="we-lt">
                            {t("Repeat on combo")}
                            <small>{t("Plays again for every gift in a combo")}</small>
                          </div>
                          <button
                            type="button"
                            className="wh-tg"
                            role="switch"
                            aria-checked={draft.repeatSoundOnCombo}
                            aria-label={t("Repeat sound on combo")}
                            onClick={() => update({ repeatSoundOnCombo: !draft.repeatSoundOnCombo })}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <WaitField
                  value={draft.cooldownMs}
                  inputRef={waitRef}
                  onChange={(cooldownMs) => update({ cooldownMs })}
                  what={t("{event} that comes sooner is skipped. Up to 24 hours.", {
                    event: eventWord(draft, giftLabel, t),
                  })}
                />
              </div>
            </section>
          </div>
        </div>
        <footer className="we-mft">
          {!isNew && props.onDelete && (
            <>
              <button
                ref={deleteRef}
                type="button"
                className={`we-btn we-del${confirm?.kind === "delete" ? " is-open" : ""}`}
                onClick={() => setConfirm({ kind: "delete" })}
              >
                <WhIcon name="trash" size={16} />
                {t("Delete")}
              </button>
              <span className="we-fsep" />
            </>
          )}
          <button type="button" className="we-btn we-sec" onClick={() => void sendTest()} disabled={testing}>
            {testing ? <span className="wh-spin" aria-hidden="true" /> : <WhIcon name="playf" size={12} />}
            {testing ? t("Sending…") : t("Send a test")}
          </button>
          <TestResult outcome={outcome} testing={testing} saveError={saveError} />
          <span className="we-sp" />
          <span className="we-esc">
            <span className="we-kbd">{ESC_KEY}</span>
            {t("to close")}
          </span>
          <button type="button" className="we-btn we-sec" onClick={requestClose}>
            {t("Cancel")}
          </button>
          <button type="button" className="we-btn we-pri" onClick={() => void save()} disabled={saving}>
            {saving ? t("Saving…") : isNew ? t("Create webhook") : t("Save changes")}
          </button>
        </footer>
      </dialog>
      {confirm?.kind === "delete" && props.onDelete && (
        <WhConfirm
          title={t("Delete {name}?", { name: draft.name.trim() || mapping?.name || t("this webhook") })}
          body={<p>{t("This can't be undone.")}</p>}
          confirmLabel={t("Delete")}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            const gone = await props.onDelete?.();
            if (!gone) setConfirm(null);
          }}
        />
      )}
      {confirm?.kind === "remove-sound" && (
        <RemoveSound
          sound={sounds.find((s) => s.id === confirm.id) ?? null}
          uses={props.soundUses(confirm.id)}
          onCancel={() => setConfirm(null)}
          onRemove={async () => {
            const removed = await props.onRemoveSound(confirm.id);
            if (removed && draft.audioUploadId === confirm.id) update({ audioUploadId: null });
            setConfirm(null);
          }}
        />
      )}
      {confirm?.kind === "discard" && (
        <WhConfirm
          title={t("Discard your changes?")}
          body={<p>{t("Your changes aren't saved yet.")}</p>}
          confirmLabel={t("Discard")}
          cancelLabel={t("Keep editing")}
          icon={false}
          onCancel={() => setConfirm(null)}
          onConfirm={onClose}
        />
      )}
      {confirm?.kind === "peek" && (
        <PeekDialog draft={draft} gift={gift} hidden={hideAddress} onClose={() => setConfirm(null)} />
      )}
    </div>,
    document.body,
  );
}

function eventWord(d, giftLabel, t) {
  if (d.trigger === "gift") return giftLabel ? t("A {gift}", { gift: giftLabel }) : t("A gift");
  if (d.trigger === "chat_command") return d.chatCommand.trim().toLowerCase() || "!command";
  return d.trigger === "follower" ? t("A follow") : t("A share");
}
function GiftPicker({ gifts, selectedId, youtube, searchRef, onPick, note }) {
  const t = useT();
  const tGift = useTGift();
  const locale = useLocale();
  const num = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const [search, setSearch] = useState("");
  const [band, setBand] = useState("all");
  const gridRef = useRef(null);
  const pool = useMemo(
    () => gifts.filter((g) => g.isActive || g.id === selectedId).sort((a, b) => a.coinValue - b.coinValue),
    [gifts, selectedId],
  );
  const names = useMemo(() => {
    return new Map(pool.map((g) => [g.id, tGift(g.name)]));
  }, [pool, tGift, locale]);
  const q = useDeferredValue(search.trim().toLowerCase());
  const searched = useMemo(
    () =>
      q === ""
        ? pool
        : pool.filter((g) => g.name.toLowerCase().includes(q) || (names.get(g.id) ?? "").toLowerCase().includes(q)),
    [pool, q, names],
  );
  const counts = useMemo(() => {
    const out = { all: searched.length, one: 0, low: 0, mid: 0, high: 0 };
    for (const g of searched) for (const b of BANDS) if (b.test(g.coinValue)) out[b.band] += 1;
    return out;
  }, [searched]);
  const shown = useMemo(() => {
    const test = BANDS.find((b) => b.band === band)?.test;
    return test ? searched.filter((g) => test(g.coinValue)) : searched;
  }, [searched, band]);
  const selectedIndex = selectedId ? shown.findIndex((g) => g.id === selectedId) : -1;
  const { visible, hasMore, loadMore } = useInfiniteList(shown, {
    pageSize: GIFT_PAGE,
    resetKey: `${q}|${band}`,
    mustIncludeIndex: selectedIndex,
  });
  const attachGrid = useLoadMoreOnScroll({
    rootRef: gridRef,
    itemSelector: ".we-gt",
    hasMore,
    renderedCount: visible.length,
    onLoadMore: loadMore,
  });
  const scrolledFor = useRef(null);
  const visibleCount = visible.length;
  useEffect(() => {
    if (!selectedId || scrolledFor.current === selectedId || visibleCount === 0) return;
    const frame = requestAnimationFrame(() => {
      const tile = Array.from(gridRef.current?.querySelectorAll("[data-gift-id]") ?? []).find(
        (el) => el.dataset.giftId === selectedId,
      );
      if (!tile) return;
      scrolledFor.current = selectedId;
      tile.scrollIntoView?.({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, visibleCount]);
  const bandLabel = (b) => {
    switch (b) {
      case "all":
        return t("All");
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
  return (
    <>
      <div className="we-grow">
        <label className="we-inp">
          <WhIcon name="search" size={17} />
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search {count} gifts", { count: num.format(pool.length) })}
            aria-label={t("Search gifts")}
          />
        </label>
        <fieldset className="we-chips" aria-label={t("Gift price")}>
          {["all", "one", "low", "mid", "high"].map((b) => (
            <button
              key={b}
              type="button"
              className={`we-ch is-f${band === b ? " is-on" : ""}`}
              aria-pressed={band === b}
              onClick={() => setBand(b)}
            >
              {bandLabel(b)} <span className="we-n ql-num">{num.format(counts[b])}</span>
            </button>
          ))}
        </fieldset>
      </div>
      <div ref={attachGrid} className="we-grid" aria-label={t("Gifts")}>
        <button
          type="button"
          className={`we-gt is-any${selectedId === null ? " is-sel" : ""}`}
          aria-pressed={selectedId === null}
          onClick={() => onPick(null)}
        >
          {selectedId === null && <Check />}
          <span className="we-ai">
            <WhIcon name="gift" size={28} />
          </span>
          <b>{t("Any gift")}</b>
          <span>{t("every gift")}</span>
        </button>
        {visible.map((g) => (
          <GiftTile
            key={g.id}
            gift={g}
            name={names.get(g.id) ?? g.name}
            selected={g.id === selectedId}
            youtube={youtube}
            num={num}
            onPick={onPick}
          />
        ))}
        {shown.length === 0 && <p className="we-none">{t("No gifts match your search.")}</p>}
      </div>
      <p className="we-gnote">
        <WhIcon name="sort" size={15} />
        {note}
      </p>
    </>
  );
}
function Check() {
  return (
    <span className="we-ck" aria-hidden="true">
      <WhIcon name="check" size={13} />
    </span>
  );
}
const GiftTile = memo(function GiftTile2({ gift: g, name, selected, youtube, num, onPick }) {
  const t = useT();
  const unavailable = g.availability === "unavailable";
  const value = youtube ? t("{count} Jewels", { count: g.coinValue }) : t("{count} coins", { count: g.coinValue });
  return (
    <button
      type="button"
      data-gift-id={g.id}
      className={`we-gt${selected ? " is-sel" : ""}${unavailable ? " is-unav" : ""}`}
      aria-pressed={selected}
      title={`${name} · ${value}${unavailable ? ` · ${t("Unavailable in your country")}` : ""}`}
      onClick={() => onPick(g.id)}
    >
      {selected && <Check />}
      {g.iconUrl ? (
        <img src={g.iconUrl} alt="" loading="lazy" decoding="async" draggable={false} />
      ) : (
        <span className="we-ai">
          <WhIcon name="gift" size={28} />
        </span>
      )}
      <b>{name}</b>
      {unavailable ? (
        <span className="is-warn">{t("Unavailable")}</span>
      ) : (
        <span>
          <span className="we-cn" aria-hidden="true" />
          <span className="ql-num">{num.format(g.coinValue)}</span>
        </span>
      )}
    </button>
  );
});
function ChatPanel({ value, inputRef, error, onChange }) {
  const t = useT();
  const errId = useId();
  const cmd = value.trim().toLowerCase() || "!command";
  const upper = cmd.length > 1 ? cmd.charAt(0) + cmd.charAt(1).toUpperCase() + cmd.slice(2) : cmd.toUpperCase();
  const codes = { a: <code>{cmd}</code>, b: <code>{`hello ${cmd}`}</code>, c: <code>{upper}</code> };
  return (
    <div className="we-cmdw">
      <div>
        <div className="we-lb">
          {t("Command")}
          <small>{t("What a viewer types in your LIVE chat")}</small>
        </div>
        <label className={`we-inp we-cmdin${error ? " is-err" : ""}`}>
          <WhIcon name="chat" size={17} />
          <input
            ref={inputRef}
            value={value}
            placeholder="!command"
            aria-label={t("Chat command")}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errId : undefined}
            onChange={(e) => onChange(e.target.value)}
          />
        </label>
        {error && (
          <p id={errId} className="we-err" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="we-stagec">
        <span className="we-cap2">{t("Fires when the whole message is")}</span>
        <span className="we-bigcmd">
          <WhIcon name="chat" />
          {cmd}
        </span>
        <div className="we-exs">
          <div className="we-ex">
            <div className="we-bub">
              <span className="we-av">{AV_A}</span>
              <span className="we-bt">
                <small>{SAMPLE_VIEWER.username}</small>
                <code>{cmd}</code>
              </span>
            </div>
            <span className="we-verd is-y">
              <i>
                <WhIcon name="check" size={12} />
              </i>
              {t("Fires")}
            </span>
          </div>
          <div className="we-ex is-no">
            <div className="we-bub">
              <span className="we-av is-b">{AV_B}</span>
              <span className="we-bt">
                <small>{OTHER_VIEWER}</small>
                <code>{`hello ${cmd}`}</code>
              </span>
            </div>
            <span className="we-verd is-n">
              <i>
                <WhIcon name="x" size={12} />
              </i>
              {t("Doesn't fire")}
            </span>
          </div>
        </div>
      </div>
      <p className="we-cmdhelp">
        <Rich
          text={t("**Exact match:** {a} fires, {b} doesn't. Capitals don't matter, so {c} fires too.", slots(codes))}
          nodes={codes}
        />
      </p>
    </div>
  );
}
function TriggerCard({ trigger }) {
  const t = useT();
  return (
    <div className="we-tcard">
      <span className="we-bigi">
        <WhIcon name={trigger === "follower" ? "follow" : "share"} />
      </span>
      <h3>
        {trigger === "follower" ? t("Fires once per new follower") : t("Fires each time a viewer shares your LIVE")}
      </h3>
      <p>
        {trigger === "follower"
          ? t("Whenever someone follows you during your LIVE. Nothing to pick here.")
          : t("Whenever someone shares your LIVE. Nothing to pick here.")}
      </p>
      <div className="we-bub">
        <span className="we-av">{AV_TEST}</span>
        <span className="we-bt">
          <small>{t("Test sends")}</small>
          <b>{trigger === "follower" ? t("Test User followed you") : t("Test User shared your LIVE")}</b>
        </span>
      </div>
    </div>
  );
}
const INSERTS = [
  { token: "nickname", label: "Name", tip: "Adds {nickname}: their display name" },
  { token: "username", label: "Handle", tip: "Adds {username}: their {platform} handle" },
  { token: "userPicture", label: "Picture", tip: "Adds {userPicture}: a link to their profile picture" },
];
function AddressField({ url, hidden, inputRef, error, platformName, trigger, giftLabel, chatCommand, onChange }) {
  const t = useT();
  const errId = useId();
  const [revealed, setRevealed] = useState(false);
  const info = describeAddress(url);
  const used = usedTokens(url);
  const trimmed = url.trim();
  const covered = hidden && !revealed && trimmed.length > 0;
  const toggleToken = (token) => {
    const text = `{${token}}`;
    if (used.has(token)) {
      onChange(url.replace(new RegExp(`\\{${token}\\}`, "gi"), ""));
      return;
    }
    const el = inputRef.current;
    const at = el && document.activeElement === el ? el.selectionStart : url.length;
    const end = el && document.activeElement === el ? el.selectionEnd : url.length;
    onChange(url.slice(0, at) + text + url.slice(end));
    requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      input.setSelectionRange(at + text.length, at + text.length);
    });
  };
  const whereLabel = info.where === "pc" ? t("This PC") : info.where === "network" ? t("Your network") : t("Online");
  let tag = null;
  if (trimmed) {
    if (info.helper === "discord")
      tag = (
        <span className="we-tag is-wn">
          <WhIcon name="warn" size={13} />
          {t("Discord link")}
        </span>
      );
    else if (!info.valid)
      tag = (
        <span className="we-tag is-wn">
          <WhIcon name="warn" size={13} />
          {t("Not an address yet")}
        </span>
      );
    else
      tag = (
        <span className="we-tag">
          <WhIcon name={info.where === "online" ? "globe" : "check"} size={13} />
          {info.tool ? `${info.tool} · ${whereLabel}` : whereLabel}
        </span>
      );
  }
  let example = null;
  const parts = splitUrlTokens(trimmed);
  const firstToken = parts.find((p) => p.token);
  if (info.valid && firstToken && !covered) {
    const cut = Math.max(trimmed.lastIndexOf("/", firstToken.at), trimmed.lastIndexOf("?", firstToken.at), 0);
    const tail = splitUrlTokens(trimmed.slice(cut));
    const event = eventWord({ trigger, chatCommand }, giftLabel, t);
    example = (
      <div className="we-exurl">
        <span>{t("{event} from {viewer} goes to", { event, viewer: SAMPLE_VIEWER.nickname })}</span>
        <code>
          {cut > 0 ? "…" : ""}
          {tail.map((p) =>
            p.token ? <b key={p.at}>{applyUrlTokens(p.text, SAMPLE_VIEWER)}</b> : <span key={p.at}>{p.text}</span>,
          )}
        </code>
      </div>
    );
  }
  return (
    <div className="we-blk">
      <div className="we-lb">
        {t("Address")}
        <small>{t("Starts with http:// or https://")}</small>
        <span className="we-sp" />
        {tag}
      </div>
      {covered ? (
        <div className="we-url is-covered">
          <WhIcon name="eyeoff" size={17} />
          <span className="we-v">{t("Address hidden while you're LIVE")}</span>
          <button type="button" className="we-btn we-sec we-sm" onClick={() => setRevealed(true)}>
            {t("Show")}
          </button>
        </div>
      ) : (
        <div className={`we-url${error ? " is-err" : ""}`}>
          <WhIcon name="link" size={17} />
          <div className="we-uwrap">
            <div className="we-umirror" aria-hidden="true">
              {url ? (
                splitUrlTokens(url).map((p) =>
                  p.token ? (
                    <span key={p.at} className="we-t">
                      {p.text}
                    </span>
                  ) : (
                    <span key={p.at} className={p.at === 0 ? "we-h0" : undefined}>
                      {p.text}
                    </span>
                  ),
                )
              ) : (
                <span className="we-ph">https://example.com/webhook?name={"{nickname}"}</span>
              )}
              {NBSP_END}
            </div>
            <textarea
              ref={inputRef}
              className="we-uin"
              rows={1}
              value={url}
              spellCheck={false}
              aria-label={t("Address")}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errId : undefined}
              onChange={(e) => onChange(e.target.value.replace(/[\r\n]+/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            />
          </div>
        </div>
      )}
      {error && (
        <p id={errId} className="we-err" role="alert">
          {error}
        </p>
      )}
      {info.helper === "discord" && trimmed && (
        <p className="we-dnote" role="note">
          <WhIcon name="warn" size={15} />
          <span>
            <Rich
              text={t(
                "**Discord can't read this message by itself.** Send it to Streamer.bot on this PC and let it post to Discord.",
              )}
            />
          </span>
        </p>
      )}
      <div className="we-ins">
        <span>{t("Add the viewer's")}</span>
        {INSERTS.map((ins) => (
          <button
            key={ins.token}
            type="button"
            className={`we-ch${used.has(ins.token) ? " is-used" : ""}`}
            aria-pressed={used.has(ins.token)}
            title={t(ins.tip, {
              platform: platformName,
              nickname: "{nickname}",
              username: "{username}",
              userPicture: "{userPicture}",
            })}
            onClick={() => toggleToken(ins.token)}
            disabled={covered}
          >
            <WhIcon name={used.has(ins.token) ? "check" : "plus"} size={14} />
            {t(ins.label)}
          </button>
        ))}
      </div>
      {example}
    </div>
  );
}
function PeekDialog({ draft, gift, hidden, onClose }) {
  const t = useT();
  const [mode, setMode] = useState("live");
  return (
    <QgDialog
      title={t("What your tool gets")}
      className="qwh-dlg qwh-peekdlg"
      onClose={onClose}
      footer={
        <button type="button" className="we-btn we-sec" onClick={onClose}>
          {t("Close")}
        </button>
      }
    >
      <fieldset className="wh-seg" aria-label={t("What your tool gets")}>
        <button
          type="button"
          aria-pressed={mode === "live"}
          className={mode === "live" ? "is-on" : undefined}
          onClick={() => setMode("live")}
        >
          {t("On LIVE")}
        </button>
        <button
          type="button"
          aria-pressed={mode === "test"}
          className={mode === "test" ? "is-on" : undefined}
          onClick={() => setMode("test")}
        >
          {t("On Test")}
        </button>
      </fieldset>
      <RequestPreview
        url={draft.url}
        method={draft.method}
        trigger={draft.trigger}
        gift={draft.trigger === "gift" && gift ? { id: gift.id, name: gift.name } : null}
        mode={mode}
        hidden={hidden}
      />
    </QgDialog>
  );
}
const SHOWN_SOUNDS = 4;
function SoundList({ listRef, sounds, selectedId, onPick, onUpload, onRemove, onMenu }) {
  const t = useT();
  const locale = useLocale();
  const [all, setAll] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [playing, setPlaying] = useState(null);
  const audioRef = useRef(null);
  const [menu, setMenu] = useState(null);
  const closeMenu = useCallback(() => {
    setMenu(null);
    onMenu(false);
  }, [onMenu]);
  useEffect(
    () => () => {
      audioRef.current?.pause();
      audioRef.current = null;
    },
    [],
  );
  let shown = sounds;
  if (!all && sounds.length > SHOWN_SOUNDS) {
    shown = sounds.slice(0, SHOWN_SOUNDS);
    const picked = sounds.find((s) => s.id === selectedId);
    if (picked && !shown.includes(picked)) shown = [...shown.slice(0, SHOWN_SOUNDS - 1), picked];
  }
  const preview = (s) => {
    if (playing === s.id) {
      audioRef.current?.pause();
      audioRef.current = null;
      setPlaying(null);
      return;
    }
    audioRef.current?.pause();
    const el = new Audio(s.url);
    el.onended = () => setPlaying(null);
    playOnConfiguredAudioOutput(el).catch(() => setPlaying(null));
    audioRef.current = el;
    setPlaying(s.id);
  };
  return (
    <div className={`we-slist${all ? " is-all" : ""}`} ref={listRef}>
      <button
        type="button"
        className={`we-srow is-none${selectedId === null ? " is-sel" : ""}`}
        aria-pressed={selectedId === null}
        onClick={() => onPick(null)}
      >
        <span className="we-si">
          <WhIcon name="mute" size={15} />
        </span>
        <span className="we-stx">
          <b>{t("No sound")}</b>
        </span>
        <span className={`we-sck${selectedId === null ? "" : " is-o"}`} aria-hidden="true">
          <WhIcon name="check" size={13} />
        </span>
      </button>
      {sounds.length === 0 && <p className="we-none">{t("No sounds yet. Add one from your computer.")}</p>}
      <div className="we-sscroll">
        {shown.map((s) => {
          const sel = s.id === selectedId;
          return (
            <div key={s.id} className={`we-srow${sel ? " is-sel" : ""}`}>
              <button
                type="button"
                className="we-spick"
                aria-pressed={sel}
                onClick={() => onPick(s.id)}
                title={s.originalName}
              >
                <span className="we-si">
                  <WhIcon name="note" size={15} />
                </span>
                <span className="we-stx">
                  <b className="we-fname">{s.originalName}</b>
                  <span>{formatBytes(s.sizeBytes, locale)}</span>
                </span>
                <span className={`we-sck${sel ? "" : " is-o"}`} aria-hidden="true">
                  <WhIcon name="check" size={13} />
                </span>
              </button>
              <button
                type="button"
                className={`we-pb${playing === s.id ? " is-on" : ""}`}
                onClick={() => preview(s)}
                aria-label={
                  playing === s.id
                    ? t("Stop {name}", { name: s.originalName })
                    : t("Preview {name}", { name: s.originalName })
                }
              >
                <WhIcon name={playing === s.id ? "stopf" : "playf"} size={11} />
              </button>
              <button
                type="button"
                className={`we-mb${menu?.id === s.id ? " is-open" : ""}`}
                aria-label={t("More for {name}", { name: s.originalName })}
                aria-haspopup="menu"
                aria-expanded={menu?.id === s.id}
                onClick={(e) => {
                  const anchor = e.currentTarget;
                  setMenu((cur) => (cur?.id === s.id ? null : { id: s.id, anchor }));
                  onMenu(true);
                }}
              >
                <WhIcon name="more" size={16} />
              </button>
            </div>
          );
        })}
      </div>
      <div className="we-sfoot">
        {sounds.length > SHOWN_SOUNDS && (
          <button type="button" onClick={() => setAll((a) => !a)} aria-expanded={all}>
            <WhIcon name="list" size={15} />
            {all ? t("Show fewer") : t("Show all {count}", { count: sounds.length })}
          </button>
        )}
        <button
          type="button"
          className="is-up"
          disabled={uploading}
          onClick={async () => {
            setUploading(true);
            try {
              await onUpload();
            } finally {
              setUploading(false);
            }
          }}
        >
          <WhIcon name="upload" size={15} />
          {uploading ? t("Uploading…") : t("Add a new sound")}
        </button>
      </div>
      {menu && (
        <QgPopover
          anchor={menu.anchor}
          onClose={closeMenu}
          align="right"
          label={sounds.find((s) => s.id === menu.id)?.originalName ?? t("Sound")}
          className="qwh-pop"
        >
          <QgMenuItem
            danger
            icon={<WhIcon name="trash" size={16} />}
            onClick={() => {
              const id = menu.id;
              closeMenu();
              onRemove(id);
            }}
          >
            {t("Remove from your sounds…")}
          </QgMenuItem>
        </QgPopover>
      )}
    </div>
  );
}
function RemoveSound({ sound, uses, onCancel, onRemove }) {
  const t = useT();
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const name = sound?.originalName ?? "";
  return (
    <QgDialog
      title={t("Remove {name}?", { name })}
      role="alertdialog"
      className="qwh-dlg qwh-rmdlg"
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="we-btn we-sec" onClick={onCancel}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            className="we-btn we-dng"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onRemove();
              } finally {
                setBusy(false);
              }
            }}
          >
            <WhIcon name="trash" size={16} />
            {t("Remove sound")}
          </button>
        </>
      }
    >
      {sound && (
        <p className="qwh-dlg-sub">{t("{size} · from your sounds", { size: formatBytes(sound.sizeBytes, locale) })}</p>
      )}
      <p>
        {uses.length === 0
          ? t("Nothing else uses it. It's removed for good.")
          : tCount(
              uses.length,
              "{count} thing uses it. Here's what happens to it:",
              "{count} things use it. Here's what happens to each:",
            )}
      </p>
      {uses.length > 0 && (
        <ul className="qwh-uses">
          {uses.map((u) => (
            <li key={u.key}>
              <span className="qwh-ut">
                {u.iconUrl ? <img src={u.iconUrl} alt="" draggable={false} /> : <WhIcon name={u.icon} size={15} />}
              </span>
              <b>{u.label}</b>
              <span className="qwh-ue">{t(u.effect)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="qwh-dlg-note">{t("Gift events in your games that play it go quiet too.")}</p>
    </QgDialog>
  );
}
function WaitField({ value, inputRef, onChange, what }) {
  const t = useT();
  const locale = useLocale();
  const shown = value > 0 ? formatWait(value, t, locale) : t("None");
  const [text, setText] = useState(null);
  const commit = () => {
    if (text === null) return;
    const parsed = parseWait(text);
    if (parsed !== null) onChange(parsed);
    setText(null);
  };
  return (
    <div className="we-blk">
      <div className="we-lb">
        {t("Wait between sends")}
        <small>{t("skips repeats that come too soon")}</small>
      </div>
      <div className="we-cd">
        <div className="we-step">
          <button
            type="button"
            aria-label={t("Shorter")}
            onClick={() => onChange(stepWait(value, -1))}
            disabled={value <= 0}
          >
            <WhIcon name="minus" size={16} />
          </button>
          <input
            ref={inputRef}
            className="ql-num"
            value={text ?? shown}
            aria-label={t("Wait between sends")}
            onFocus={() => setText(String(value / 1000))}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                const next = stepWait(value, e.key === "ArrowUp" ? 1 : -1);
                onChange(next);
                setText(String(next / 1000));
              }
            }}
          />
          <button type="button" aria-label={t("Longer")} onClick={() => onChange(stepWait(value, 1))}>
            <WhIcon name="plus" size={16} />
          </button>
        </div>
        <fieldset className="we-chips" aria-label={t("Wait between sends")}>
          {WAIT_CHIPS.map((ms) => (
            <button
              key={ms}
              type="button"
              className={`we-ch is-c${value === ms ? " is-on" : ""}`}
              aria-pressed={value === ms}
              onClick={() => onChange(ms)}
            >
              {ms === 0 ? t("None") : formatWait(ms, t, locale)}
            </button>
          ))}
        </fieldset>
      </div>
      <p className="we-help we-cdh">{what}</p>
    </div>
  );
}
function TestResult({ outcome, testing, saveError }) {
  const t = useT();
  if (saveError) {
    return (
      <div className="we-tres is-bad" role="alert">
        <i>
          <WhIcon name="warn" size={15} />
        </i>
        <span className="we-ttx">
          <b>{t("Couldn't save")}</b>
          <span>{saveError}</span>
        </span>
      </div>
    );
  }
  if (!outcome) {
    return (
      <span className="we-tnone">
        <Rich text={t("Not tested yet · Test sends a pretend event from **Test User**")} />
      </span>
    );
  }
  const words = outcomeWords(outcome);
  const heard = outcome.sound ? splitExt(outcome.sound).base : null;
  return (
    <output className={`we-tres${outcome.ok ? "" : " is-bad"}`}>
      <i>
        <WhIcon name={outcome.ok ? "check" : "warn"} size={15} />
      </i>
      <span className="we-ttx">
        <b>
          {outcome.ok ? (
            <>
              {outcomeDetail(outcome)}
              <span className="we-x">
                {" · "}
                {t("it worked")}
              </span>
            </>
          ) : (
            t(words.label, words.params)
          )}
        </b>
        <span>
          {outcome.ok ? (
            <Rich
              text={
                heard
                  ? t("Sent as **Test User** · you heard **{sound}**", { sound: plain(heard) })
                  : t("Sent as **Test User**")
              }
            />
          ) : (
            outcomeDetail(outcome) || t("Check the address, then test again")
          )}
        </span>
      </span>
    </output>
  );
}
