import { useRef, useState, useCallback, useMemo, useDeferredValue, useEffect } from "react";
import { useInfiniteCount, useLoadMoreOnScroll } from "../../../hooks/useInfiniteList";
import { KeyComboInput } from "../../KeyComboInput";
import { QgPopover, QgMenuItem, QgMenuRule } from "../quiet-game/QgPopover";
import { MwIcon, MwPlay } from "./MwIcons";
import { useFieldHint, useStableId, EditedTag, FieldControl, Stepper } from "./controls";
import { poolPatch, commandDefaults, commandFields } from "./draft";
import {
  EVENT_POOL_LIMITS,
  EVENT_POOL_DEFAULT_WEIGHT,
  eventPoolChances,
  pickPoolEvents,
  TRIGGER_MAPPING_LIMITS,
} from "@hms/api-contract";
import { translateCatalog, tCount } from "@hms/i18n";
import { useT, useTCatalog, useLocale } from "@hms/i18n/react";

const ROW_PAGE_SIZE = 60;
const GENERAL = "General";
const HOT_USES = 3;

export function EventEditor({ draft, update, commands, initial: initial2, onTest, edited = [], onRandom, uses }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const locale = useLocale();
  const listRef = useRef(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(null);
  const [catAnchor, setCatAnchor] = useState(null);
  const closeCat = useCallback(() => setCatAnchor(null), []);
  const [usage, setUsage] = useState("all");
  const [hover, setHover] = useState(null);
  const clistRef = useRef(null);
  const enabled = useMemo(() => commands.filter((c) => c.enabled), [commands]);
  const usesOf = useCallback((id) => uses?.get(id) ?? NO_USES, [uses]);
  const usedCount = useMemo(() => enabled.filter((c) => usesOf(c.id).length > 0).length, [enabled, usesOf]);
  const filter = usedCount === 0 ? "all" : usage;
  const showUses = useCallback((cmdId, badge) => {
    const box = clistRef.current?.getBoundingClientRect();
    if (!badge || !box) {
      setHover(null);
      return;
    }
    const r = badge.getBoundingClientRect();
    setHover({ cmdId, top: r.bottom - box.top + 6, left: r.left - box.left });
  }, []);
  const selected = draft.commandId ? (enabled.find((c) => c.id === draft.commandId) ?? null) : null;
  const groups = useMemo(() => {
    const map = new Map();
    for (const cmd of enabled) {
      const key = cmd.category ?? GENERAL;
      const list = map.get(key) ?? [];
      list.push(cmd);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [enabled]);
  const catLabel = useCallback((key) => (key === GENERAL ? t2("General") : tCatalog(key)), [t2, tCatalog]);
  const keys2 = useMemo(
    () =>
      new Map(
        enabled.map((c) => [
          c.id,
          [
            c.code,
            c.name ?? "",
            c.description ?? "",
            c.name ? translateCatalog(locale, c.name) : "",
            c.description ? translateCatalog(locale, c.description) : "",
          ]
            .join("\n")
            .toLowerCase(),
        ]),
      ),
    [enabled, locale],
  );
  const q = useDeferredValue(search.trim().toLowerCase());
  const rows = useMemo(() => {
    const out = [];
    for (const [key, cmds] of groups) {
      if (category !== null && key !== category) continue;
      const hits2 = cmds.filter(
        (c) =>
          (filter === "all" || usesOf(c.id).length > 0 === (filter === "used")) &&
          (!q || keys2.get(c.id)?.includes(q) || catLabel(key).toLowerCase().includes(q)),
      );
      if (hits2.length === 0) continue;
      out.push({ kind: "cat", key, count: hits2.length });
      for (const cmd of hits2) out.push({ kind: "cmd", cmd });
    }
    if (!q && category === null && filter === "all") out.push({ kind: "none" });
    return out;
  }, [groups, category, q, keys2, catLabel, filter, usesOf]);
  const selectedRow = draft.commandId ? rows.findIndex((r) => r.kind === "cmd" && r.cmd.id === draft.commandId) : -1;
  const { shown, hasMore, loadMore } = useInfiniteCount(rows.length, {
    pageSize: ROW_PAGE_SIZE,
    resetKey: `${q}|${category ?? ""}|${filter}`,
    mustIncludeIndex: selectedRow,
  });
  const attachList = useLoadMoreOnScroll({
    rootRef: listRef,
    itemSelector: ".qmw-ci, .qmw-cat",
    hasMore,
    renderedCount: shown,
    onLoadMore: loadMore,
  });
  const scrolledFor = useRef(null);
  useEffect(() => {
    const id = draft.commandId;
    if (!id || scrolledFor.current === id || shown === 0) return;
    const frame = requestAnimationFrame(() => {
      const row = Array.from(listRef.current?.querySelectorAll("[data-command-id]") ?? []).find(
        (el) => el.dataset.commandId === id,
      );
      if (!row) return;
      scrolledFor.current = id;
      row.scrollIntoView?.({ block: "nearest", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [draft.commandId, shown]);
  const pool = draft.pool;
  const inPool = useMemo(() => new Set(pool?.events.map((e) => e.commandId) ?? []), [pool]);
  const poolFull = (pool?.events.length ?? 0) >= EVENT_POOL_LIMITS.events.max;
  const toggle = (cmd) => {
    if (!pool) return;
    scrolledFor.current = cmd.id;
    if (inPool.has(cmd.id)) {
      if (pool.events.length <= 1) return;
      update(poolPatch({ ...pool, events: pool.events.filter((e) => e.commandId !== cmd.id) }));
      return;
    }
    if (poolFull) return;
    const params = cmd.id === initial2.commandId ? initial2.params : commandDefaults(cmd);
    update(
      poolPatch({
        ...pool,
        events: [...pool.events, { commandId: cmd.id, params: { ...params }, weight: EVENT_POOL_DEFAULT_WEIGHT }],
      }),
    );
  };
  const choose = (cmd) => {
    if (pool) {
      if (cmd) toggle(cmd);
      return;
    }
    if (!cmd) {
      update({ commandId: null, commandParams: {} });
      return;
    }
    scrolledFor.current = cmd.id;
    if (cmd.id === draft.commandId) return;
    const params = cmd.id === initial2.commandId ? initial2.params : commandDefaults(cmd);
    update({ commandId: cmd.id, commandParams: { ...params } });
  };
  return (
    <section className="qmw-ev" aria-label={t2("What happens in the game")}>
      <div className="qmw-clist" ref={clistRef}>
        {pool && (
          <div className="qmw-rnd">
            <MwIcon name="dice" size={17} />
            <span>{t2("Random: tick the events to mix in")}</span>
            <button type="button" className="qmw-rnd-back" onClick={() => update(poolPatch(null))}>
              {t2("Back to one event")}
            </button>
          </div>
        )}
        <div className="qmw-lhd">
          <label className="qmw-inp">
            <MwIcon name="search" size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t2("Search {count} events", { count: enabled.length })}
              aria-label={t2("Search events")}
            />
          </label>
          {groups.length > 1 && (
            <button
              type="button"
              className="qmw-selb"
              aria-haspopup="menu"
              aria-expanded={catAnchor !== null}
              onClick={(e) => {
                const anchor = e.currentTarget;
                setCatAnchor((cur) => (cur ? null : anchor));
              }}
            >
              <span className="ql-ellip">{category === null ? t2("All") : catLabel(category)}</span>
              <MwIcon name="down" size={15} />
            </button>
          )}
        </div>
        {usedCount > 0 && (
          <fieldset className="qmw-chips qmw-use-f">
            <legend className="qmw-sr">{t2("Show events")}</legend>
            {[
              ["all", t2("All"), enabled.length],
              ["unused", t2("Unused"), enabled.length - usedCount],
              ["used", t2("Used"), usedCount],
            ].map(([value, label2, n]) => (
              <button
                key={value}
                type="button"
                className={`qmw-ch qmw-ch-f${filter === value ? " is-on" : ""}`}
                aria-pressed={filter === value}
                onClick={() => setUsage(value)}
              >
                {label2} <span className="qmw-n ql-num">{n}</span>
              </button>
            ))}
          </fieldset>
        )}
        <div ref={attachList} className="qmw-cl qmw-scroll" onScroll={hover ? () => setHover(null) : undefined}>
          {rows.slice(0, shown).map((row) =>
            row.kind === "none" && pool ? null : row.kind === "cat" ? (
              <div key={`c-${row.key}`} className="qmw-cat">
                {catLabel(row.key)} <span className="qmw-n ql-num">{row.count}</span>
              </div>
            ) : row.kind === "none" ? (
              <div key="none">
                <div className="qmw-cat">{t2("Other")}</div>
                <button
                  type="button"
                  aria-pressed={draft.commandId === null}
                  className={`qmw-ci is-none${draft.commandId === null ? " is-sel" : ""}`}
                  onClick={() => choose(null)}
                >
                  <span>
                    <b>{t2("No game event")}</b>
                    <span className="qmw-d">{t2("Only the sound plays")}</span>
                  </span>
                  {draft.commandId === null && <Check />}
                </button>
              </div>
            ) : (
              <CommandRow
                key={row.cmd.id}
                cmd={row.cmd}
                selected={pool ? inPool.has(row.cmd.id) : row.cmd.id === draft.commandId}
                tick={pool !== null}
                blocked={pool !== null && !inPool.has(row.cmd.id) && poolFull}
                onChoose={choose}
                uses={usesOf(row.cmd.id)}
                onUsesHover={showUses}
              />
            ),
          )}
          {rows.length === 0 && (
            <p className="qmw-none">{enabled.length === 0 ? t2("No events available yet") : t2("No events match")}</p>
          )}
        </div>
        {hover && usesOf(hover.cmdId).length > 0 && (
          <UsesCard uses={usesOf(hover.cmdId)} style={{ top: hover.top, left: hover.left }} />
        )}
      </div>
      <div className="qmw-cdet qmw-scroll">
        {pool ? (
          <PoolDetail pool={pool} draft={draft} update={update} commands={enabled} onTest={onTest} edited={edited} />
        ) : selected ? (
          <CommandDetail
            key={selected.id}
            cmd={selected}
            draft={draft}
            update={update}
            catLabel={catLabel}
            onTest={onTest}
            onRandom={onRandom}
            uses={usesOf(selected.id)}
            edited={edited}
            baseParams={selected.id === initial2.commandId ? initial2.params : commandDefaults(selected)}
          />
        ) : (
          <div className="qmw-empty">
            <span className="qmw-eic">
              <MwIcon name="plus" size={26} />
            </span>
            <b>{t2("Pick what happens in the game")}</b>
            <span>{t2("Choose an event from the list. What it does and its settings show here.")}</span>
          </div>
        )}
      </div>
      {catAnchor && (
        <QgPopover anchor={catAnchor} onClose={closeCat} align="right" label={t2("Category")}>
          <QgMenuItem
            checked={category === null}
            icon={<MwIcon name="check" size={15} className="qmw-menu-ck" />}
            onClick={() => {
              setCategory(null);
              closeCat();
            }}
            note={String(enabled.length)}
          >
            {t2("All categories")}
          </QgMenuItem>
          <QgMenuRule />
          {groups.map(([key, cmds]) => (
            <QgMenuItem
              key={key}
              checked={category === key}
              icon={<MwIcon name="check" size={15} className="qmw-menu-ck" />}
              onClick={() => {
                setCategory(key);
                closeCat();
              }}
              note={String(cmds.length)}
            >
              {catLabel(key)}
            </QgMenuItem>
          ))}
        </QgPopover>
      )}
    </section>
  );
}

function Check() {
  return (
    <span className="qmw-ck" aria-hidden="true">
      <MwIcon name="check" size={13} />
    </span>
  );
}
const NO_USES = [];
function useUsesList(uses) {
  const locale = useLocale();
  return useMemo(() => {
    if (uses.length === 0) return null;
    const names = uses.length > 4 ? uses.slice(0, 3).map((u) => u.name) : uses.map((u) => u.name);
    if (names.length < uses.length) names.push(tCount(uses.length - 3, "{count} more", "{count} more"));
    try {
      return new Intl.ListFormat(locale, { type: "conjunction" }).format(names);
    } catch {
      return names.join(", ");
    }
  }, [uses, locale]);
}
const USE_GLYPHS = {
  like: "like",
  follower: "follow",
  share: "share",
  chat_command: "chat",
};
function UsesCard({ uses, style }) {
  const t2 = useT();
  const locale = useLocale();
  return (
    <div className="qmw-usecard" style={style} aria-hidden="true">
      <div className="qmw-usecard-hd">
        <b>{tCount(uses.length, "Triggered by {count} gift event", "Triggered by {count} gift events")}</b>
        {uses.length >= HOT_USES && <span className="qmw-tag is-hot">{t2("Used a lot")}</span>}
      </div>
      <ul>
        {uses.map((u) => (
          <li key={u.id}>
            <span className="qmw-usecard-ic">
              {u.iconUrl ? <img src={u.iconUrl} alt="" /> : <MwIcon name={USE_GLYPHS[u.trigger] ?? "gift"} size={14} />}
            </span>
            <span className="qmw-usecard-n ql-ellip">{u.name}</span>
            {u.random && <MwIcon name="dice" size={13} className="qmw-usecard-rnd" />}
            {u.coins !== null && (
              <span className="qmw-usecard-c ql-num">
                <span className="qmw-usecard-coin" />
                {u.coins.toLocaleString(locale)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
function CommandRow({ cmd, selected, tick = false, blocked = false, onChoose, uses = NO_USES, onUsesHover }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const name2 = cmd.name ? tCatalog(cmd.name) : cmd.code;
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-command-id={cmd.id}
      className={`qmw-ci${selected ? " is-sel" : ""}${tick ? " is-tick" : ""}`}
      disabled={blocked}
      title={blocked ? t2("Up to {count} events can be mixed", { count: EVENT_POOL_LIMITS.events.max }) : undefined}
      onClick={() => onChoose(cmd)}
    >
      {tick && (
        <span className={`qmw-tb${selected ? " is-on" : ""}`} aria-hidden="true">
          {selected && <MwIcon name="check" size={13} />}
        </span>
      )}
      <span>
        <b>
          {name2}
          {cmd.streamerSensitive && (
            <span className="qmw-wr">
              <MwIcon name="warn" size={13} />
              {t2("Harsh")}
            </span>
          )}
          {uses.length > 0 && (
            <span
              className={`qmw-use${uses.length >= HOT_USES ? " is-hot" : ""}`}
              onMouseEnter={(e) => onUsesHover?.(cmd.id, e.currentTarget)}
              onMouseLeave={() => onUsesHover?.(cmd.id, null)}
            >
              <MwIcon name="gift" size={12} />
              <span className="ql-num" aria-hidden="true">
                {uses.length}
              </span>
              <span className="qmw-sr">
                {t2("Already used by {list}", { list: uses.map((u) => u.name).join(", ") })}
              </span>
            </span>
          )}
        </b>
        {cmd.description && <span className="qmw-d">{tCatalog(cmd.description)}</span>}
      </span>
      {selected && !tick && <Check />}
    </button>
  );
}
function CommandDetail({ cmd, draft, update, catLabel, onTest, onRandom, uses = NO_USES, edited, baseParams }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const hintOf = useFieldHint();
  const idBase = useStableId("qmw-f");
  const fields = commandFields(cmd);
  const hasText = fields.some((f) => f.type === "string" || f.type === "text" || f.type === "both");
  const name2 = cmd.name ? tCatalog(cmd.name) : cmd.code;
  const alsoBy = useUsesList(uses);
  return (
    <>
      <div className="qmw-dhd">
        <span className="qmw-big">
          <MwIcon name="bolt" size={26} />
        </span>
        <div className="qmw-dhd-t">
          <h3>{name2}</h3>
          <div className="qmw-tags">
            <span className="qmw-tag">{catLabel(cmd.category ?? GENERAL)}</span>
            {cmd.streamerSensitive && (
              <span className="qmw-tag is-warn">
                <MwIcon name="warn" size={12} />
                {t2("Harsh")}
              </span>
            )}
          </div>
        </div>
        <div className="qmw-dacts">
          {onRandom && (
            <button
              type="button"
              className="qmw-btn qmw-sec qmw-dtest qmw-mkrnd"
              title={t2("Add more events and pick one at random")}
              onClick={onRandom}
            >
              <MwIcon name="dice" size={15} />
              {t2("Make it random")}
            </button>
          )}
          {onTest && <TestButton name={name2} onTest={() => onTest(cmd.id, draft.commandParams)} />}
        </div>
      </div>
      {alsoBy && (
        <p className="qmw-also">
          <MwIcon name="gift" size={15} />
          <span>{t2("Also triggered by {list}", { list: alsoBy })}</span>
        </p>
      )}
      {cmd.description && (
        <p className="qmw-ddesc" title={tCatalog(cmd.description)}>
          {tCatalog(cmd.description)}
        </p>
      )}
      <div className="qmw-dform">
        {fields.map((field, i) => {
          const id = `${idBase}-${i}`;
          const hint = hintOf(field);
          const wide = field.ui?.control === "slider";
          const value = draft.commandParams[field.name] ?? field.defaultValue ?? "";
          const fieldEdited =
            edited.includes("commandParams") && value !== (baseParams[field.name] ?? field.defaultValue ?? "");
          return (
            <div key={field.name} className="qmw-fr">
              <label className="qmw-lb" htmlFor={id}>
                {field.label ? tCatalog(field.label) : field.name}
                <EditedTag on={fieldEdited} />
                {hint && <small>{hint}</small>}
              </label>
              <div className={`qmw-ctl${wide ? " qmw-ctl-pad" : ""}`}>
                <FieldControl
                  id={id}
                  field={field}
                  value={value}
                  onChange={(v) => update({ commandParams: { ...draft.commandParams, [field.name]: v } })}
                />
              </div>
            </div>
          );
        })}
        {hasText && (
          <p className="qmw-help qmw-fhint">
            {t2("Use {nickname} or {username} for the viewer's name", {
              nickname: "{nickname}",
              username: "{username}",
            })}
          </p>
        )}
        <Timing draft={draft} update={update} edited={edited} />
      </div>
    </>
  );
}
function TestButton({ name: name2, onTest, label: label2, title, icon, showSent = false }) {
  const t2 = useT();
  const [state, setState] = useState("idle");
  const [sentNote, setSentNote] = useState("");
  const timer = useRef(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  const run = async () => {
    if (state === "sending") return;
    if (timer.current) clearTimeout(timer.current);
    setState("sending");
    let result;
    try {
      result = await onTest();
    } catch (err) {
      result = { ok: false, message: err instanceof Error && err.message ? err.message : t2("Command failed") };
    }
    if (!mounted.current) return;
    setSentNote(result.ok && showSent ? result.message : "");
    setState(result.ok ? "sent" : { error: result.message || t2("Command failed") });
    timer.current = setTimeout(() => setState("idle"), result.ok ? 3000 : 6000);
  };
  const sent = state === "sent";
  const error2 = typeof state === "object" ? state.error : null;
  return (
    <div className="qmw-dtest-w">
      <button
        type="button"
        className={`qmw-btn qmw-sec qmw-dtest${sent ? " is-sent" : ""}`}
        title={title ?? t2("Fire {event} in your game now, with these settings", { event: name2 })}
        onClick={() => void run()}
        disabled={state === "sending"}
      >
        {sent ? <MwIcon name="check" size={15} /> : (icon ?? <MwPlay size={12} />)}
        {sent ? t2("Sent") : state === "sending" ? t2("Sending…") : (label2 ?? t2("Test"))}
      </button>
      {sent && sentNote && <span className="qmw-dtest-ok">{sentNote}</span>}
      {error2 && (
        <span className="qmw-dtest-err" role="alert">
          {error2}
        </span>
      )}
    </div>
  );
}
function PoolDetail({ pool, draft, update, commands, onTest, edited }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const hintOf = useFieldHint();
  const idBase = useStableId("qmw-pf");
  const [open, setOpen] = useState(null);
  const byId = useMemo(() => new Map(commands.map((c) => [c.id, c])), [commands]);
  const count = pool.events.length;
  const pickMax = Math.max(1, count - 1);
  const pick = Math.min(pool.pick, pickMax);
  const chances = eventPoolChances({ weighted: pool.weighted, events: pool.events });
  const gift2 = draft.trigger === "gift";
  const nameOf = (id) => {
    const cmd = byId.get(id);
    return cmd ? (cmd.name ? tCatalog(cmd.name) : cmd.code) : id;
  };
  const set = (next) => update(poolPatch({ ...pool, ...next }));
  const setEvent = (id, patch) =>
    set({ events: pool.events.map((e) => (e.commandId === id ? { ...e, ...patch } : e)) });
  const lead =
    count < 2
      ? gift2
        ? t2("Tick more events on the left. Each gift then picks one of them at random.")
        : t2("Tick more events on the left. Each time, one of them is picked at random.")
      : pick === 1
        ? gift2
          ? t2("Each gift picks 1 of these {count} at random.", { count })
          : t2("Each time, 1 of these {count} is picked at random.", { count })
        : gift2
          ? t2("Each gift picks {pick} different ones of these {count} at random.", { pick, count })
          : t2("Each time, {pick} different ones of these {count} are picked at random.", { pick, count });
  const roll = async () => {
    if (!onTest) return { ok: false, message: "" };
    const picked = pickPoolEvents({ pick, weighted: pool.weighted, events: pool.events });
    for (const e of picked) {
      const res = await onTest(e.commandId, e.params);
      if (!res.ok) return res;
    }
    return { ok: true, message: t2("Picked {events}", { events: picked.map((e) => nameOf(e.commandId)).join(", ") }) };
  };
  return (
    <>
      <div className="qmw-dhd">
        <span className="qmw-big">
          <MwIcon name="dice" size={26} />
        </span>
        <div className="qmw-dhd-t">
          <h3>{t2("Random event")}</h3>
          <div className="qmw-tags">
            <span className="qmw-tag">{tCount(count, "{count} event", "{count} events", { count })}</span>
            <EditedTag on={edited.includes("eventPool")} />
          </div>
        </div>
        {onTest && count >= 2 && (
          <TestButton
            name={t2("Random event")}
            onTest={roll}
            label={t2("Test a roll")}
            title={t2("Roll once and fire what it picks in your game now")}
            icon={<MwIcon name="dice" size={15} />}
            showSent
          />
        )}
      </div>
      <p className="qmw-ddesc">{lead}</p>
      <div className="qmw-dform">
        <div className="qmw-fr">
          <span className="qmw-lb">
            {gift2 ? t2("Events per gift") : t2("Events each time")}
            {count < 3 && <small>{t2("Mix in 3 or more to pick several")}</small>}
          </span>
          <div className="qmw-ctl">
            <Stepper
              label={t2("Events picked each time")}
              value={pick}
              min={1}
              max={pickMax}
              disabled={count < 3}
              onChange={(n) => set({ pick: n })}
            />
          </div>
        </div>
        <div className="qmw-fr">
          <span className="qmw-lb">
            {t2("Chances")}
            <small>
              {pool.weighted
                ? t2("Drag a slider to make an event more or less likely")
                : t2("Every event is as likely")}
            </small>
          </span>
          <div className="qmw-ctl">
            <fieldset className="qmw-seg qmw-seg-fit" aria-label={t2("Chances")}>
              <button
                type="button"
                className={pool.weighted ? undefined : "is-on"}
                aria-pressed={!pool.weighted}
                onClick={() => set({ weighted: false })}
              >
                {t2("Equal")}
              </button>
              <button
                type="button"
                className={pool.weighted ? "is-on" : undefined}
                aria-pressed={pool.weighted}
                onClick={() => set({ weighted: true })}
              >
                {t2("Custom")}
              </button>
            </fieldset>
          </div>
        </div>
      </div>
      <ul className="qmw-pl" aria-label={t2("Events in the mix")}>
        {pool.events.map((e, i) => {
          const cmd = byId.get(e.commandId);
          const name2 = nameOf(e.commandId);
          const fields = commandFields(cmd);
          const isOpen = open === e.commandId;
          return (
            <li key={e.commandId} className={`qmw-pi${isOpen ? " is-open" : ""}`}>
              <div className="qmw-pi-hd">
                <button
                  type="button"
                  className="qmw-pi-name"
                  aria-expanded={fields.length > 0 ? isOpen : undefined}
                  disabled={fields.length === 0}
                  onClick={() => setOpen(isOpen ? null : e.commandId)}
                >
                  <b>{name2}</b>
                  {fields.length > 0 && (
                    <small>
                      <span>
                        {isOpen ? t2("Hide settings") : poolSummary(cmd, e.params, tCatalog) || t2("Settings")}
                      </span>
                      <MwIcon name={isOpen ? "up" : "down"} size={13} />
                    </small>
                  )}
                </button>
                <span className="qmw-pct ql-num" title={t2("Chance to be picked")}>
                  {count >= 2 ? `${chances[i]}%` : "–"}
                </span>
                <button
                  type="button"
                  className="qmw-pi-x"
                  aria-label={t2("Remove {event}", { event: name2 })}
                  title={count <= 1 ? t2("Use Back to one event to leave random mode") : t2("Remove")}
                  disabled={count <= 1}
                  onClick={() => set({ events: pool.events.filter((x2) => x2.commandId !== e.commandId) })}
                >
                  <MwIcon name="x" size={15} />
                </button>
              </div>
              {pool.weighted && count >= 2 && (
                <input
                  type="range"
                  className="qmw-wt"
                  min={EVENT_POOL_LIMITS.weight.min}
                  max={EVENT_POOL_LIMITS.weight.max}
                  value={e.weight}
                  style={{ "--fill": `${e.weight}%` }}
                  aria-label={t2("Chance for {event}", { event: name2 })}
                  aria-valuetext={`${chances[i]}%`}
                  onChange={(ev) => setEvent(e.commandId, { weight: Number(ev.target.value) })}
                />
              )}
              {isOpen && (
                <div className="qmw-pi-f">
                  {fields.map((field, fi) => {
                    const id = `${idBase}-${i}-${fi}`;
                    const hint = hintOf(field);
                    return (
                      <div key={field.name} className="qmw-fr">
                        <label className="qmw-lb" htmlFor={id}>
                          {field.label ? tCatalog(field.label) : field.name}
                          {hint && <small>{hint}</small>}
                        </label>
                        <div className="qmw-ctl">
                          <FieldControl
                            id={id}
                            field={field}
                            value={e.params[field.name] ?? field.defaultValue ?? ""}
                            onChange={(v) => setEvent(e.commandId, { params: { ...e.params, [field.name]: v } })}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="qmw-dform">
        <Timing draft={draft} update={update} edited={edited} />
      </div>
    </>
  );
}
function poolSummary(cmd, params, tCatalog) {
  const parts2 = [];
  for (const f of commandFields(cmd)) {
    if (parts2.length >= 2) break;
    const v = params[f.name] ?? f.defaultValue;
    if (v === undefined || v === "" || f.type === "boolean") continue;
    const opt = f.options?.find((o) => o.value === v);
    if (opt) parts2.push(tCatalog(opt.label));
    else if (f.type === "number") parts2.push(f.ui?.suffix ? `${v} ${tCatalog(f.ui.suffix)}` : v);
    else if (!v.includes("{")) parts2.push(v);
  }
  return parts2.join(" · ");
}
function perWord(trigger2) {
  return trigger2 === "gift" ? "gift" : trigger2 === "chat_command" ? "command" : "time";
}
function Timing({ draft, update, edited }) {
  const t2 = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const times2 = Math.max(1, draft.recurrence);
  const secs = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(draft.delayMs / 1000);
  const per = perWord(draft.trigger);
  const summary = (() => {
    if (per === "gift") {
      if (times2 === 1)
        return draft.delayMs
          ? t2("Fires once per gift, after {seconds} sec", { seconds: secs })
          : t2("Fires once per gift, right away");
      return draft.delayMs
        ? t2("Fires {count} times per gift, after {seconds} sec", { count: times2, seconds: secs })
        : t2("Fires {count} times per gift, right away", { count: times2 });
    }
    if (per === "command") {
      if (times2 === 1)
        return draft.delayMs
          ? t2("Fires once per command, after {seconds} sec", { seconds: secs })
          : t2("Fires once per command, right away");
      return draft.delayMs
        ? t2("Fires {count} times per command, after {seconds} sec", { count: times2, seconds: secs })
        : t2("Fires {count} times per command, right away", { count: times2 });
    }
    if (times2 === 1)
      return draft.delayMs
        ? t2("Fires once each time, after {seconds} sec", { seconds: secs })
        : t2("Fires once each time, right away");
    return draft.delayMs
      ? t2("Fires {count} times each time, after {seconds} sec", { count: times2, seconds: secs })
      : t2("Fires {count} times each time, right away", { count: times2 });
  })();
  return (
    <div className="qmw-fr">
      <div className="qmw-lb">
        {t2("Timing")}
        <EditedTag on={edited.includes("recurrence") || edited.includes("delayMs")} />
        {open && (
          <button type="button" className="qmw-tdone" onClick={() => setOpen(false)}>
            <MwIcon name="up" size={15} />
            {t2("Done")}
          </button>
        )}
      </div>
      <div className="qmw-ctl">
        {open ? (
          <div className="qmw-tgrid">
            <span>{t2("Repeat")}</span>
            <Stepper
              label={t2("Times, 1 to 10,000")}
              value={times2}
              min={TRIGGER_MAPPING_LIMITS.recurrence.min}
              max={TRIGGER_MAPPING_LIMITS.recurrence.max}
              onChange={(n) => update({ recurrence: n })}
            />
            <span>{t2("times")}</span>
            <span>{t2("Delay")}</span>
            <Stepper
              label={t2("Delay in seconds, 0 to 600")}
              value={draft.delayMs}
              scale={1000}
              step={0.1}
              min={0}
              max={TRIGGER_MAPPING_LIMITS.delayMs.max / 1000}
              onChange={(ms2) => update({ delayMs: ms2 })}
            />
            <span>{t2("sec")}</span>
          </div>
        ) : (
          <button type="button" className="qmw-sumb" aria-expanded={false} onClick={() => setOpen(true)}>
            <span>{summary}</span>
            <MwIcon name="edit" size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

export function KeysEditor({ draft, update, edited = [] }) {
  const t2 = useT();
  const keysHint = useStableId("qmw-keys");
  const holdId = useStableId("qmw-hold");
  return (
    <section className="qmw-pane" aria-label={t2("Keys")}>
      <div className="qmw-form">
        <div className="qmw-fr">
          <div className="qmw-lb">
            {t2("Keys")}
            <EditedTag on={edited.includes("keyboardKeys")} />
            <small id={keysHint}>
              {t2(
                'Click the field, then press your keybind. Modifiers (Shift, Ctrl, Alt) are captured together, for example Alt+F4 for a "close game" event.',
              )}
            </small>
          </div>
          <div className="qmw-ctl">
            <KeyComboInput
              className="qmw-kci"
              armOn="activate"
              aria-describedby={keysHint}
              value={draft.keyboardKeys}
              onChange={(keys2) => update({ keyboardKeys: keys2 })}
              placeholder={t2("Click here or press Enter, then press the key(s) you want…")}
            />
          </div>
        </div>
        <div className="qmw-fr">
          <label className="qmw-lb" htmlFor={holdId}>
            {t2("Hold for")}
            <EditedTag on={edited.includes("keyboardDurationMs")} />
            <small>
              {t2("Short presses (50 to 200 ms) suit taps like jumping; hold 500 ms or more for sustained input.")}
            </small>
          </label>
          <div className="qmw-ctl">
            <Stepper
              id={holdId}
              label={t2("Hold for")}
              value={draft.keyboardDurationMs}
              min={1}
              max={TRIGGER_MAPPING_LIMITS.keyboardDurationMs.max}
              step={50}
              unit={t2("ms")}
              onChange={(n) => update({ keyboardDurationMs: n })}
            />
          </div>
        </div>
        <Timing draft={draft} update={update} edited={edited} />
      </div>
    </section>
  );
}
