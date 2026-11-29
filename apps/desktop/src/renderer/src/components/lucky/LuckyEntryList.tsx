import { useMemo, useRef, useCallback, useState, memo } from "react";
import { isSensitiveCommand } from "../launcher/overlays/EventPicker";
import { LuckyNumberInput } from "./LuckyNumberInput";
import { entryOdds, moveEntry, resolveEntryCommand, oddsPercentText } from "./lucky-helpers";
import { useT } from "@hms/i18n/react";
import { LUCKY_ENTRY_BOUNDS, LUCKY_MAX_ENTRIES, formatLuckyOdds } from "@hms/lucky";

const { weight: WEIGHT } = LUCKY_ENTRY_BOUNDS;
function clampWeight(raw) {
  if (!Number.isFinite(raw)) return WEIGHT.min;
  return Math.max(WEIGHT.min, Math.min(WEIGHT.max, Math.round(raw)));
}

export function LuckyEntryList({
  kind,
  entries,
  onChange,
  index,
  label,
  warnings,
  onEdit,
  onAddEvents,
  onAddChallenge,
  onQuickStart,
  canQuickStart,
}) {
  const t = useT();
  const max = LUCKY_MAX_ENTRIES[kind];
  const full = entries.length >= max;
  const odds = useMemo(() => entryOdds(entries, index), [entries, index]);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const updateEntry = useCallback((id, patch) => {
    onChangeRef.current(entriesRef.current.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)));
  }, []);
  const removeEntry = useCallback((id) => {
    onChangeRef.current(entriesRef.current.filter((entry) => entry.id !== id));
  }, []);
  const listRef = useRef(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragStartYRef = useRef(0);
  const dragIndexRef = useRef(null);
  const dropTargetRef = useRef(null);
  const computeDropTarget = useCallback((clientY) => {
    const rows = Array.from(listRef.current?.querySelectorAll("[data-row-index]") ?? [])
      .map((row, index2) => ({ index: index2, rect: row.getBoundingClientRect() }))
      .filter((row) => row.index !== dragIndexRef.current);
    const first = rows[0];
    const last = rows[rows.length - 1];
    if (!first || !last) return null;
    if (clientY < first.rect.top) return { index: first.index, position: "before" };
    if (clientY > last.rect.bottom) return { index: last.index, position: "after" };
    for (const { index: index2, rect } of rows) {
      if (clientY >= rect.top && clientY <= rect.bottom) {
        return { index: index2, position: clientY < rect.top + rect.height / 2 ? "before" : "after" };
      }
    }
    return null;
  }, []);
  const onGripDown = useCallback((e, rowIndex) => {
    if (entriesRef.current.length < 2) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStartYRef.current = e.clientY;
    const target = { index: rowIndex, position: "before" };
    dragIndexRef.current = rowIndex;
    dropTargetRef.current = target;
    setDragOffsetY(0);
    setDragIndex(rowIndex);
    setDropTarget(target);
  }, []);
  const onGripMove = useCallback(
    (e) => {
      if (dragIndexRef.current === null) return;
      setDragOffsetY(e.clientY - dragStartYRef.current);
      const target = computeDropTarget(e.clientY);
      if (!target) return;
      dropTargetRef.current = target;
      setDropTarget((prev) => (prev?.index === target.index && prev.position === target.position ? prev : target));
    },
    [computeDropTarget],
  );
  const onGripUp = useCallback((e) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const from = dragIndexRef.current;
    const target = dropTargetRef.current;
    if (from !== null && target !== null) {
      const slot = target.position === "before" ? target.index : target.index + 1;
      if (slot !== from && slot !== from + 1) onChangeRef.current(moveEntry(entriesRef.current, from, slot));
    }
    dragIndexRef.current = null;
    dropTargetRef.current = null;
    setDragIndex(null);
    setDropTarget(null);
    setDragOffsetY(0);
  }, []);
  const onGripKey = useCallback((e, rowIndex) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const list = entriesRef.current;
    const to = e.key === "ArrowUp" ? rowIndex - 1 : rowIndex + 2;
    if (to < 0 || to > list.length) return;
    onChangeRef.current(moveEntry(list, rowIndex, to));
  }, []);
  return (
    <div className="lucky-entries">
      <div className="lucky-toolbar">
        <button type="button" className="lucky-chip-btn" onClick={onAddEvents} disabled={full}>
          {t("Add events")}
        </button>
        <button type="button" className="lucky-chip-btn" onClick={onAddChallenge} disabled={full}>
          {t("Add challenge")}
        </button>
        <button
          type="button"
          className="lucky-chip-btn"
          disabled={entries.length < 2}
          onClick={() => onChange(entries.map((entry) => ({ ...entry, weight: WEIGHT.default })))}
          title={t("Give every event the same chance")}
        >
          {t("Equal weights")}
        </button>
      </div>
      {warnings.length > 0 && (
        <ul className="lucky-warnings">
          {warnings.map((warning) => (
            <li key={warning.type} className="lucky-warning">
              {warningText(warning, t)}
            </li>
          ))}
        </ul>
      )}
      {entries.length === 0 ? (
        <div className="lucky-empty">
          <p className="lucky-empty__title">{t("No events yet")}</p>
          <p className="lucky-empty__text">
            {kind === "wheel"
              ? t("Pick the game events your wheel can land on, or start with a ready-made set.")
              : t("Pick the game events your cards can reveal, or start with a ready-made set.")}
          </p>
          <div className="lucky-empty__actions">
            <button type="button" className="btn btn--primary" onClick={onQuickStart} disabled={!canQuickStart}>
              {t("Quick start")}
            </button>
            <button type="button" className="btn btn--secondary" onClick={onAddEvents}>
              {t("Add events")}
            </button>
          </div>
        </div>
      ) : (
        <div className="lucky-entry-list" ref={listRef}>
          {entries.map((entry, rowIndex) => {
            const command = entry.type === "command" ? resolveEntryCommand(entry, index) : null;
            const fraction = odds.get(entry.id);
            return (
              <EntryRow
                key={entry.id}
                entry={entry}
                rowIndex={rowIndex}
                name={label(entry)}
                unavailable={entry.type === "command" && command === null}
                sensitive={command ? isSensitiveCommand(command) : false}
                fraction={fraction}
                dragging={dragIndex === rowIndex}
                dragOffsetY={dragIndex === rowIndex ? dragOffsetY : 0}
                dropMarker={
                  dropTarget && dragIndex !== null && dropTarget.index === rowIndex ? dropTarget.position : null
                }
                onUpdate={updateEntry}
                onRemove={removeEntry}
                onEdit={onEdit}
                onGripDown={onGripDown}
                onGripMove={onGripMove}
                onGripUp={onGripUp}
                onGripKey={onGripKey}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function warningText(warning, t) {
  switch (warning.type) {
    case "always":
      return t("Always lands on {name}", { name: warning.name });
    case "smallSlices":
      return t("Labels are hidden on stream for very small slices: {names}", { names: warning.names.join(", ") });
    case "ratio":
      return t("Some events are more than 20 times likelier than others.");
    case "hiddenOdds":
      return t("Chances differ but are hidden on stream, so viewers will assume every card is equally likely.");
    case "unavailable":
      return t("Some events are no longer available in this game and are skipped.");
    case "noneEligible":
      return t("No event can be picked: turn one on or give it a weight above 0.");
  }
}
const EntryRow = memo(function EntryRow2({
  entry,
  rowIndex,
  name,
  unavailable,
  sensitive,
  fraction,
  dragging,
  dragOffsetY,
  dropMarker,
  onUpdate,
  onRemove,
  onEdit,
  onGripDown,
  onGripMove,
  onGripUp,
  onGripKey,
}) {
  const t = useT();
  const active = fraction !== undefined;
  const className = [
    "lucky-entry",
    !entry.enabled || unavailable ? "lucky-entry--off" : "",
    dragging ? "lucky-entry--dragging" : "",
    dropMarker ? `lucky-entry--drop-${dropMarker}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div
      className={className}
      data-row-index={rowIndex}
      data-entry-id={entry.id}
      style={dragging ? { transform: `translateY(${dragOffsetY}px)` } : undefined}
    >
      <button
        type="button"
        className="lucky-entry__grip"
        aria-label={t("Reorder {name}", { name })}
        title={t("Drag to reorder")}
        onPointerDown={(e) => onGripDown(e, rowIndex)}
        onPointerMove={onGripMove}
        onPointerUp={onGripUp}
        onPointerCancel={onGripUp}
        onKeyDown={(e) => onGripKey(e, rowIndex)}
      >
        <svg width="8" height="14" viewBox="0 0 8 14" fill="currentColor" aria-hidden="true">
          <circle cx="2" cy="2" r="1.2" />
          <circle cx="6" cy="2" r="1.2" />
          <circle cx="2" cy="7" r="1.2" />
          <circle cx="6" cy="7" r="1.2" />
          <circle cx="2" cy="12" r="1.2" />
          <circle cx="6" cy="12" r="1.2" />
        </svg>
      </button>
      <div className="lucky-entry__main">
        <div className="lucky-entry__top">
          <span className="lucky-entry__name" title={name}>
            {name}
          </span>
          <div className="lucky-entry__actions">
            <button
              type="button"
              className="mapping-icon-btn"
              onClick={() => onEdit(entry.id)}
              title={t("Edit")}
              aria-label={t("Edit {name}", { name })}
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 14 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M10 1.5l2.5 2.5L4.5 12H2v-2.5L10 1.5z" />
              </svg>
            </button>
            <button
              type="button"
              className="mapping-icon-btn mapping-icon-btn--danger"
              onClick={() => onRemove(entry.id)}
              title={t("Remove")}
              aria-label={t("Remove {name}", { name })}
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 14 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M2 3.5h10M5 3.5V2.5a1 1 0 011-1h2a1 1 0 011 1v1M11 3.5l-.5 8a1 1 0 01-1 1h-5a1 1 0 01-1-1L3 3.5" />
              </svg>
            </button>
            <button
              type="button"
              className={`toggle lucky-toggle-sm ${entry.enabled ? "toggle--on" : "toggle--off"}`}
              onClick={() => onUpdate(entry.id, { enabled: !entry.enabled })}
              aria-label={entry.enabled ? t("Disable {name}", { name }) : t("Enable {name}", { name })}
              title={entry.enabled ? t("Disable") : t("Enable")}
            >
              <span className="toggle-knob" style={{ left: entry.enabled ? 16 : 2 }} />
            </button>
          </div>
        </div>
        {(entry.type === "challenge" || sensitive || unavailable) && (
          <div className="lucky-entry__tags">
            {entry.type === "challenge" && <span className="lucky-tag lucky-tag--challenge">{t("Challenge")}</span>}
            {sensitive && <span className="lucky-tag lucky-tag--warn">{t("Harsh")}</span>}
            {unavailable && <span className="lucky-tag lucky-tag--muted">{t("Event no longer available")}</span>}
          </div>
        )}
        <div className="lucky-entry__weight">
          <input
            type="range"
            className="lucky-range"
            min={WEIGHT.min}
            max={WEIGHT.max}
            step={1}
            value={entry.weight}
            aria-label={t("Weight for {name}", { name })}
            onChange={(e) => onUpdate(entry.id, { weight: clampWeight(Number(e.target.value)) })}
          />
          <LuckyNumberInput
            className="lucky-weight-input"
            min={WEIGHT.min}
            max={WEIGHT.max}
            step={1}
            value={entry.weight}
            aria-label={t("Weight value for {name}", { name })}
            onChange={(weight) => onUpdate(entry.id, { weight })}
          />
          <span
            className={`lucky-odds-chip${active ? "" : " lucky-odds-chip--off"}`}
            data-testid="lucky-odds-chip"
            title={active ? t("{percent}% chance", { percent: oddsPercentText(fraction) }) : t("Never picked")}
          >
            {active ? formatLuckyOdds(fraction) : "—"}
          </span>
        </div>
      </div>
    </div>
  );
});
