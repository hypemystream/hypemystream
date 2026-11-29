import { useState, useDeferredValue, useRef, useMemo } from "react";
import { useInfiniteCount, useLoadMoreOnScroll } from "../../hooks/useInfiniteList";
import { isCategoryCollapsed } from "../../lib/category-collapse";
import { isSensitiveCommand } from "../launcher/overlays/EventPicker";
import { LuckyModalFrame, LuckyModalButton } from "./LuckyModalFrame";
import { useT, useTCatalog, useLocale } from "@hms/i18n/react";

const PAGE_SIZE = 60;

export function LuckyAddEventsModal({ gameName, commands, existingCodes, room, onAdd, onClose }) {
  const t = useT();
  const tCatalog = useTCatalog();
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [checked, setChecked] = useState([]);
  const [toggledCategories, setToggledCategories] = useState(new Set());
  const [confirming, setConfirming] = useState(false);
  const listRef = useRef(null);
  const enabled = useMemo(() => commands.filter((command) => command.enabled), [commands]);
  const byId = useMemo(() => new Map(enabled.map((command) => [command.id, command])), [enabled]);
  const searchKeys = useMemo(
    () =>
      new Map(
        enabled.map((command) => [
          command.id,
          [
            command.code.toLowerCase(),
            (command.name ?? "").toLowerCase(),
            command.name ? tCatalog(command.name).toLowerCase() : "",
            command.description ? tCatalog(command.description).toLowerCase() : "",
          ],
        ]),
      ),
    [enabled, tCatalog, locale],
  );
  const sections = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const byCategory = new Map();
    for (const command of enabled) {
      const category = command.category ?? "General";
      const list = byCategory.get(category) ?? [];
      list.push(command);
      byCategory.set(category, list);
    }
    const out = [];
    for (const [category, all] of byCategory) {
      const shown2 = q === "" ? all : all.filter((c) => searchKeys.get(c.id)?.some((key) => key.includes(q)));
      if (shown2.length > 0) out.push({ category, all, shown: shown2 });
    }
    return out;
  }, [enabled, deferredSearch, searchKeys]);
  let rowCount = 0;
  const laidOut = sections.map((section) => {
    const forcedOpen = deferredSearch.trim() !== "";
    const collapsed =
      !forcedOpen && isCategoryCollapsed(section.all.length, toggledCategories.has(section.category), section.category);
    const start = rowCount;
    rowCount += 1 + (collapsed ? 0 : section.shown.length);
    return { ...section, collapsed, forcedOpen, start };
  });
  const { shown, hasMore, loadMore } = useInfiniteCount(rowCount, { pageSize: PAGE_SIZE, resetKey: deferredSearch });
  const attachList = useLoadMoreOnScroll({
    rootRef: listRef,
    itemSelector: ".lucky-check-row, .cmd-picker-category-header",
    hasMore,
    renderedCount: shown,
    onLoadMore: loadMore,
  });
  const selected = checked.map((id) => byId.get(id)).filter((c) => Boolean(c));
  const sensitive = selected.filter((command) => isSensitiveCommand(command));
  const atRoom = checked.length >= room;
  const name = (command) => (command.name ? tCatalog(command.name) : command.code);
  const toggle = (command) => {
    setChecked((current) =>
      current.includes(command.id)
        ? current.filter((id) => id !== command.id)
        : current.length >= room
          ? current
          : [...current, command.id],
    );
  };
  const confirm = () => {
    if (selected.length === 0) return;
    if (sensitive.length > 0 && !confirming) {
      setConfirming(true);
      return;
    }
    onAdd(selected);
  };
  return (
    <LuckyModalFrame
      title={t("Add events from {game}", { game: gameName })}
      legacyClassName="mapping-modal mapping-modal--command-config lucky-modal"
      size="l"
      icon="plus"
      sheetClassName="lkq-sheet--add"
      onClose={onClose}
      footer={
        confirming ? (
          <>
            <LuckyModalButton variant="cancel" onClick={() => setConfirming(false)}>
              {t("Back")}
            </LuckyModalButton>
            <LuckyModalButton variant="save" onClick={() => onAdd(selected)}>
              {t("Add anyway")}
            </LuckyModalButton>
          </>
        ) : (
          <>
            <LuckyModalButton variant="cancel" onClick={onClose}>
              {t("Cancel")}
            </LuckyModalButton>
            <LuckyModalButton variant="save" onClick={confirm} disabled={selected.length === 0}>
              {t("Add selected ({count})", { count: selected.length })}
            </LuckyModalButton>
          </>
        )
      }
    >
      {confirming ? (
        <div className="mapping-modal-body">
          <div className="lucky-confirm">
            <p className="lucky-confirm__title">{t("These events are harsh")}</p>
            <ul className="lucky-confirm__list">
              {sensitive.map((command) => (
                <li key={command.id}>{name(command)}</li>
              ))}
            </ul>
            <p className="lucky-confirm__text">
              {t(
                "They never fire without the animation, and each one rests for 10 minutes after it plays. Add them anyway?",
              )}
            </p>
          </div>
        </div>
      ) : (
        <div className="mapping-modal-body lucky-add-body">
          <label className="mapping-modal-label">
            {t("Search events")}
            <input
              type="text"
              className="mapping-modal-search"
              placeholder={t("Search commands…")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="cmd-picker lucky-check-list" ref={attachList}>
            {laidOut.map(({ category, shown: rows, collapsed, forcedOpen, start }, catIdx) => {
              if (start >= shown) return null;
              const visibleRows = collapsed ? [] : rows.slice(0, Math.max(0, shown - start - 1));
              return (
                <div key={category} className="cmd-picker-category">
                  <button
                    type="button"
                    className="cmd-picker-category-header cmd-picker-category-header--toggle"
                    style={{ "--cat-hue": `${(catIdx * 47) % 360}deg` }}
                    aria-expanded={!collapsed}
                    onClick={() => {
                      if (forcedOpen) return;
                      setToggledCategories((prev) => {
                        const next = new Set(prev);
                        if (next.has(category)) next.delete(category);
                        else next.add(category);
                        return next;
                      });
                    }}
                  >
                    <span className="cmd-picker-category-chevron">{collapsed ? "▶" : "▼"}</span>
                    <span className="cmd-picker-category-dot" />
                    <span className="cmd-picker-category-name">
                      {category === "General" ? t("General") : tCatalog(category)}
                    </span>
                    <span className="cmd-picker-category-count">{rows.length}</span>
                  </button>
                  {visibleRows.map((command) => {
                    const already = existingCodes.has(command.code);
                    const isChecked = already || checked.includes(command.id);
                    const disabled = already || (!isChecked && atRoom);
                    return (
                      <label
                        key={command.id}
                        className={`lucky-check-row${disabled ? " lucky-check-row--disabled" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={disabled}
                          onChange={() => toggle(command)}
                        />
                        <span className="lucky-check-row__text">
                          <span className="lucky-check-row__name">{name(command)}</span>
                          {command.description && (
                            <span className="lucky-check-row__desc">{tCatalog(command.description)}</span>
                          )}
                        </span>
                        {isSensitiveCommand(command) && <span className="lucky-tag lucky-tag--warn">{t("Harsh")}</span>}
                        {already && <span className="lucky-tag lucky-tag--muted">{t("Added")}</span>}
                      </label>
                    );
                  })}
                </div>
              );
            })}
            {enabled.length === 0 && (
              <div className="cmd-picker-empty">{t("No commands available for this game.")}</div>
            )}
          </div>
          {room === 0 ? (
            <p className="lucky-hint">{t("This profile is full. Remove an event to add another.")}</p>
          ) : atRoom ? (
            <p className="lucky-hint">{t("That fills the profile.")}</p>
          ) : null}
        </div>
      )}
    </LuckyModalFrame>
  );
}
