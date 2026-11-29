import { memo, useMemo } from "react";
import { UpgradeLockHint } from "../UpgradeLockHint";
import { TRIGGER_ICONS, TRIGGER_LABELS } from "./triggerMeta";
import { useT, useTCatalog, useTGift } from "@hms/i18n/react";

memo(function MappingRow2({
  m: m2,
  index,
  draggable,
  isDragOver,
  onGripPointerDown,
  onGripPointerMove,
  onGripPointerEnd,
  justImported,
  ts,
  isKeyboard,
  countdownSecondsLeft,
  otherTestRunning,
  selectedGift,
  eventCmd,
  rowAudio,
  onEdit,
  onToggleEnabled,
  onTest,
  onDuplicate,
  onDelete,
}) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const tGift = useTGift();
  const mKeyboardKeys = useMemo(() => {
    if (!m2.keyboardKeys) return [];
    try {
      const p = JSON.parse(m2.keyboardKeys);
      return Array.isArray(p) ? p.map((k) => String(k).toLowerCase()) : [];
    } catch {
      return [];
    }
  }, [m2.keyboardKeys]);
  const hasCommand = isKeyboard ? mKeyboardKeys.length > 0 : !!m2.commandId;
  const locked = m2.locked ?? false;
  const giftUnavailable =
    (m2.platform ?? "tiktok") === "tiktok" &&
    m2.trigger === "gift" &&
    m2.giftId != null &&
    selectedGift?.availability === "unavailable";
  return (
    <div
      className={`mapping-row${!m2.enabled ? " mapping-row--disabled" : ""}${locked ? " mapping-row--locked" : ""}${justImported ? " mapping-row--imported" : ""}${isDragOver ? " mapping-row--drop-target" : ""}`}
      data-mapping-drag-index={draggable ? index : undefined}
    >
      {draggable && (
        <span
          className="mapping-drag-handle"
          title={t2("Drag to reorder")}
          aria-label={t2("Drag to reorder")}
          onPointerDown={(e) => onGripPointerDown(e, index)}
          onPointerMove={onGripPointerMove}
          onPointerUp={(e) => onGripPointerEnd(e, true)}
          onPointerCancel={(e) => onGripPointerEnd(e, false)}
        >
          ⋮⋮
        </span>
      )}
      <button
        type="button"
        className={`mapping-trigger-badge mapping-trigger-badge--${m2.trigger}`}
        disabled={locked}
        onClick={() => onEdit(m2, "trigger")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            onEdit(m2, "trigger");
          }
        }}
        title={t2("Edit trigger")}
      >
        {m2.trigger === "gift" && selectedGift?.iconUrl ? (
          <img src={selectedGift.iconUrl} alt={tGift(selectedGift.name)} className="mapping-trigger-gift-img" />
        ) : (
          <span className="mapping-trigger-icon">{TRIGGER_ICONS[m2.trigger]}</span>
        )}
        <span className="mapping-trigger-text">
          {m2.trigger === "gift"
            ? giftUnavailable
              ? t2("{name} (Unavailable in your country)", {
                  name: selectedGift ? tGift(selectedGift.name) : (m2.giftId ?? "Gift"),
                })
              : selectedGift
                ? tGift(selectedGift.name)
                : t2("Any Gift")
            : t2(TRIGGER_LABELS[m2.trigger])}
        </span>
      </button>
      <span className="mapping-arrow">→</span>
      <button
        type="button"
        className={`mapping-event-name mapping-event-name--clickable${!hasCommand ? " mapping-event-name--none" : ""}`}
        disabled={locked}
        onClick={() => onEdit(m2, "event")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            onEdit(m2, "event");
          }
        }}
        title={isKeyboard ? t2("Edit keybind") : t2("Edit event")}
      >
        {isKeyboard
          ? mKeyboardKeys.length > 0
            ? `${mKeyboardKeys.join(" + ")} · ${m2.keyboardDurationMs ?? 300}ms`
            : t2("No keybind")
          : eventCmd
            ? eventCmd.name
              ? tCatalog(eventCmd.name)
              : eventCmd.code
            : t2("No event")}
      </button>
      <button
        type="button"
        className={`mapping-audio-pill${rowAudio ? " mapping-audio-pill--set" : ""}`}
        disabled={locked}
        onClick={() => onEdit(m2, "audio")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            onEdit(m2, "audio");
          }
        }}
        title={t2("Edit audio")}
      >
        <span className="mapping-audio-pill-icon">🎵</span>
        <span className="mapping-audio-pill-text">{rowAudio ? rowAudio.originalName : t2("Add MP3")}</span>
      </button>
      {justImported && <span className="mapping-row-new-chip">{t2("NEW")}</span>}
      {ts?.result && (
        <span
          className={`mapping-row-test-result${ts.result.startsWith("✓") ? " mapping-row-test-result--ok" : " mapping-row-test-result--err"}`}
        >
          {ts.result}
        </span>
      )}
      {locked && <UpgradeLockHint />}
      <div className="mapping-row-actions">
        <button
          type="button"
          className={`mapping-icon-btn${m2.enabled ? " mapping-icon-btn--on" : ""}`}
          disabled={locked || (giftUnavailable && !m2.enabled)}
          onClick={() => onToggleEnabled(m2)}
          title={
            giftUnavailable && !m2.enabled
              ? t2("Unavailable in your country")
              : m2.enabled
                ? t2("Disable")
                : t2("Enable")
          }
        >
          {m2.enabled ? "●" : "○"}
        </button>
        <button
          type="button"
          className="mapping-icon-btn"
          onClick={() => onTest(m2)}
          disabled={locked || giftUnavailable || !hasCommand || ts?.loading || otherTestRunning}
          title={
            !hasCommand
              ? t2("No event selected")
              : countdownSecondsLeft !== null
                ? t2("Cancel countdown")
                : isKeyboard
                  ? t2("Test (5s countdown lets you alt-tab into the game)")
                  : t2("Test")
          }
        >
          {countdownSecondsLeft !== null ? countdownSecondsLeft : ts?.loading ? "…" : "▷"}
        </button>
        <button
          type="button"
          className="mapping-icon-btn"
          disabled={locked || giftUnavailable}
          onClick={() => onDuplicate(m2)}
          title={t2("Duplicate")}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 13 13"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="4" y="4" width="8" height="8" rx="1.2" />
            <path d="M9 4V2.8A.8.8 0 0 0 8.2 2H1.8A.8.8 0 0 0 1 2.8v6.4a.8.8 0 0 0 .8.8H4" />
          </svg>
        </button>
        <button
          type="button"
          className="mapping-icon-btn mapping-icon-btn--danger"
          onClick={() => onDelete(m2.id)}
          title={t2("Delete")}
        >
          ×
        </button>
      </div>
    </div>
  );
});
