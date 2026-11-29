import { useMemo, useState, useDeferredValue, useRef, useEffect } from "react";
import { useGames, useUserGames } from "../data/games";
import { useGameCommands } from "../data/mappings";
import { useInfiniteCount, useLoadMoreOnScroll } from "../hooks/useInfiniteList";
import { CATEGORY_COLLAPSE_THRESHOLD } from "../lib/category-collapse";
import { ManifestFieldControl } from "./ManifestFieldControl";
import { TRIGGER_MAPPING_LIMITS, clampToLimit } from "@hms/api-contract";
import { useT, useTCatalog, useLocale } from "@hms/i18n/react";

const COMMAND_PICKER_PAGE_SIZE = 60;
function matchesCommand(keys, q) {
  return keys?.some((k) => k.includes(q)) ?? false;
}

export function CommandConfigFields({
  value,
  onChange,
  gameOptions = "active-only",
  activeGameId = null,
  showGamePicker = false,
  showRecurrenceDelay = true,
  disabled = false,
  collapsibleBrowser = false,
}) {
  const t = useT();
  return (
    <div className={collapsibleBrowser ? "command-config-workspace" : "mapping-modal-field"}>
      {showGamePicker && (
        <GamePicker
          value={value}
          onChange={onChange}
          gameOptions={gameOptions}
          activeGameId={activeGameId}
          disabled={disabled}
        />
      )}
      {value.gameId === null ? (
        <div className="cmd-picker-empty">{t("No commands available for this game.")}</div>
      ) : (
        <CommandSection
          key={value.gameId}
          gameId={value.gameId}
          value={value}
          onChange={onChange}
          disabled={disabled}
          collapsibleBrowser={collapsibleBrowser}
          configurationFooter={
            showRecurrenceDelay ? <RecurrenceDelayFields value={value} onChange={onChange} disabled={disabled} /> : null
          }
        />
      )}
      {showRecurrenceDelay && value.gameId === null && (
        <RecurrenceDelayFields value={value} onChange={onChange} disabled={disabled} />
      )}
    </div>
  );
}

function RecurrenceDelayFields({ value, onChange, disabled }) {
  const t = useT();
  return (
    <div className="cmd-extra-fields">
      <div className="cmd-extra-field">
        <label className="mapping-modal-label">
          {t("Recurrence")}
          <div className="cmd-extra-input-wrap">
            <input
              type="number"
              className="cmd-extra-input"
              min={TRIGGER_MAPPING_LIMITS.recurrence.min}
              max={TRIGGER_MAPPING_LIMITS.recurrence.max}
              step={1}
              value={value.recurrence}
              disabled={disabled}
              onChange={(e) =>
                onChange({
                  ...value,
                  recurrence: clampToLimit(Number.parseInt(e.target.value, 10), TRIGGER_MAPPING_LIMITS.recurrence),
                })
              }
            />
            <span className="cmd-extra-unit">x</span>
          </div>
        </label>
        <p className="cmd-extra-hint">{t("How many times the event fires")}</p>
      </div>
      <div className="cmd-extra-field">
        <label className="mapping-modal-label">
          {t("Delay")}
          <div className="cmd-extra-input-wrap">
            <input
              type="number"
              className="cmd-extra-input"
              min={TRIGGER_MAPPING_LIMITS.delayMs.min}
              max={TRIGGER_MAPPING_LIMITS.delayMs.max}
              step={100}
              value={value.delayMs}
              disabled={disabled}
              onChange={(e) =>
                onChange({
                  ...value,
                  delayMs: clampToLimit(Number.parseInt(e.target.value, 10), TRIGGER_MAPPING_LIMITS.delayMs),
                })
              }
            />
            <span className="cmd-extra-unit">ms</span>
          </div>
        </label>
        <p className="cmd-extra-hint">{t("Wait before firing")}</p>
      </div>
    </div>
  );
}
function GamePicker({ value, onChange, gameOptions, activeGameId, disabled }) {
  const t = useT();
  const { data: games } = useGames();
  const { data: userGames } = useUserGames();
  const options = useMemo(() => {
    if (gameOptions === "library") {
      return userGames
        .map((ug) => {
          const game2 = games.find((g) => g.id === ug.gameId);
          return { id: ug.gameId, name: game2?.name ?? ug.gameId, sortOrder: ug.sortOrder };
        })
        .sort((a, b) => a.sortOrder - b.sortOrder);
    }
    if (!activeGameId) return [];
    const game = games.find((g) => g.id === activeGameId);
    return [{ id: activeGameId, name: game?.name ?? activeGameId, sortOrder: 0 }];
  }, [gameOptions, userGames, games, activeGameId]);
  const selectedId = value.gameId ?? activeGameId ?? "";
  return (
    <div className="mapping-modal-field">
      <label className="mapping-modal-label">
        {t("Game")}
        <select
          className="mapping-modal-select"
          value={selectedId}
          disabled={disabled}
          onChange={(e) => {
            const next = e.target.value || null;
            onChange({ ...value, gameId: next, commandId: null, commandParams: {} });
          }}
        >
          {options.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.name}
            </option>
          ))}
        </select>
      </label>
      {value.gameId !== null && value.gameId !== activeGameId && (
        <p className="cmd-extra-hint">{t("Only fires while you're live with this game.")}</p>
      )}
    </div>
  );
}
function CommandSection({ gameId, value, onChange, disabled, collapsibleBrowser, configurationFooter }) {
  const t = useT();
  const tCatalog = useTCatalog();
  const locale = useLocale();
  const { data: commands } = useGameCommands(gameId);
  const [commandSearch, setCommandSearch] = useState("");
  const deferredSearch = useDeferredValue(commandSearch);
  const pickerRef = useRef(null);
  const [browsing, setBrowsing] = useState(!value.commandId);
  const selectedCommand = commands.find((command) => command.id === value.commandId && command.enabled);
  const showBrowser = !collapsibleBrowser || browsing || (value.commandId !== null && !selectedCommand);
  const [toggledCategories, setToggledCategories] = useState(new Set());
  const lastScrolledCommandId = useRef(null);
  const initialParamsRef = useRef({
    commandId: value.commandId,
    params: value.commandParams,
  });
  const enabledCommands = useMemo(() => commands.filter((c) => c.enabled), [commands]);
  const commandsByCategory = useMemo(() => {
    const map = new Map();
    for (const cmd of enabledCommands) {
      const cat = cmd.category ?? "General";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat).push(cmd);
    }
    return map;
  }, [enabledCommands]);
  const searchKeys = useMemo(
    () =>
      new Map(
        enabledCommands.map((c) => [
          c.id,
          [
            c.code.toLowerCase(),
            (c.name ?? "").toLowerCase(),
            (c.description ?? "").toLowerCase(),
            c.name != null ? tCatalog(c.name).toLowerCase() : "",
            c.description != null ? tCatalog(c.description).toLowerCase() : "",
          ],
        ]),
      ),
    [enabledCommands, tCatalog, locale],
  );
  const sections = useMemo(() => {
    const q = deferredSearch.toLowerCase();
    const out = [];
    let catIdx = 0;
    for (const [cat, cmds] of commandsByCategory) {
      const filtered = q === "" ? cmds : cmds.filter((c) => matchesCommand(searchKeys.get(c.id), q));
      if (filtered.length > 0) out.push({ cat, cmds, filtered, catIdx });
      catIdx += 1;
    }
    return out;
  }, [commandsByCategory, deferredSearch, searchKeys]);
  let rowCount = 0;
  let selectedRow = -1;
  const laidOut = sections.map((section) => {
    const collapsedByDefault = section.cmds.length > CATEGORY_COLLAPSE_THRESHOLD;
    const containsSelected = value.commandId != null && section.cmds.some((c) => c.id === value.commandId);
    const forcedOpen = deferredSearch !== "" || containsSelected;
    const collapsed = !forcedOpen && collapsedByDefault !== toggledCategories.has(section.cat);
    const start = rowCount;
    rowCount += 1;
    if (!collapsed) {
      const i = value.commandId != null ? section.filtered.findIndex((c) => c.id === value.commandId) : -1;
      if (i >= 0) selectedRow = rowCount + i;
      rowCount += section.filtered.length;
    }
    return { ...section, forcedOpen, collapsed, start };
  });
  const {
    shown: shownRows,
    hasMore: hasMoreRows,
    loadMore: loadMoreRows,
  } = useInfiniteCount(rowCount, {
    pageSize: COMMAND_PICKER_PAGE_SIZE,
    resetKey: deferredSearch,
    // A selection past the first page is loaded up to, so it is rendered and scrolled to.
    mustIncludeIndex: selectedRow,
  });
  const attachPicker = useLoadMoreOnScroll({
    rootRef: pickerRef,
    itemSelector: ".cmd-picker-category-header, .cmd-picker-item",
    hasMore: hasMoreRows && showBrowser,
    renderedCount: shownRows,
    onLoadMore: loadMoreRows,
  });
  useEffect(() => {
    const id = value.commandId;
    if (!showBrowser || id == null || lastScrolledCommandId.current === id) return;
    const frame = requestAnimationFrame(() => {
      const items = pickerRef.current?.querySelectorAll("[data-command-id]") ?? [];
      for (const item of items) {
        if (item.dataset.commandId !== id) continue;
        lastScrolledCommandId.current = id;
        item.scrollIntoView({ block: "nearest", behavior: "instant" });
        break;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [showBrowser, value.commandId, shownRows, laidOut.length]);
  const handleSelectCommand = (cmdId) => {
    if (collapsibleBrowser) {
      setBrowsing(false);
      if (cmdId === value.commandId) return;
    }
    if (!cmdId) {
      onChange({ ...value, commandId: null, commandParams: {} });
      return;
    }
    if (cmdId === initialParamsRef.current.commandId) {
      onChange({ ...value, commandId: cmdId, commandParams: initialParamsRef.current.params });
      return;
    }
    const cmd = commands.find((c) => c.id === cmdId);
    const defaults = {};
    if (cmd?.fields) {
      try {
        const raw = JSON.parse(cmd.fields);
        const fields = Array.isArray(raw) ? raw : [];
        for (const field of fields) {
          if (field.defaultValue !== undefined) defaults[field.name] = field.defaultValue;
        }
      } catch {}
    }
    onChange({ ...value, commandId: cmdId, commandParams: defaults });
  };
  return (
    <>
      {collapsibleBrowser && !showBrowser && (
        <div className="command-config-summary">
          <div className="command-config-summary-copy">
            <span className="mapping-modal-label">{t("Command")}</span>
            <strong
              title={
                selectedCommand
                  ? selectedCommand.name
                    ? tCatalog(selectedCommand.name)
                    : selectedCommand.code
                  : undefined
              }
            >
              {selectedCommand
                ? selectedCommand.name
                  ? tCatalog(selectedCommand.name)
                  : selectedCommand.code
                : t("— No event —")}
            </strong>
          </div>
          <button
            type="button"
            className="mapping-modal-event-choose-btn"
            disabled={disabled}
            onClick={() => {
              lastScrolledCommandId.current = null;
              setBrowsing(true);
            }}
          >
            {t("Change")}
          </button>
        </div>
      )}
      {showBrowser && (
        <>
          <div className={collapsibleBrowser ? "command-config-search" : "command-config-inline-section"}>
            <label className="mapping-modal-label">
              {t("Command")}
              <input
                type="text"
                className="mapping-modal-search"
                placeholder={t("Search commands…")}
                value={commandSearch}
                disabled={disabled}
                onChange={(e) => setCommandSearch(e.target.value)}
              />
            </label>
            {collapsibleBrowser && (selectedCommand || value.commandId === null) && (
              <button type="button" className="mapping-modal-event-choose-btn" onClick={() => setBrowsing(false)}>
                {t("Done")}
              </button>
            )}
          </div>
          <div className="cmd-picker" ref={attachPicker}>
            <button
              type="button"
              className={`cmd-picker-none${!value.commandId ? " cmd-picker-none--selected" : ""}`}
              onClick={() => handleSelectCommand(null)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") handleSelectCommand(null);
              }}
            >
              <span className="cmd-picker-none-label">{t("— No event —")}</span>
              {!value.commandId && <span className="cmd-picker-check">✓</span>}
            </button>
            {laidOut.map(({ cat, filtered, catIdx, forcedOpen, collapsed, start }) => {
              if (start >= shownRows) return null;
              const rows = collapsed ? [] : filtered.slice(0, Math.max(0, shownRows - start - 1));
              return (
                <div key={cat} className="cmd-picker-category">
                  <button
                    type="button"
                    className="cmd-picker-category-header cmd-picker-category-header--toggle"
                    style={{ "--cat-hue": `${(catIdx * 47) % 360}deg` }}
                    aria-expanded={!collapsed}
                    onClick={() => {
                      if (forcedOpen) return;
                      setToggledCategories((prev) => {
                        const next = new Set(prev);
                        if (next.has(cat)) next.delete(cat);
                        else next.add(cat);
                        return next;
                      });
                    }}
                  >
                    <span className="cmd-picker-category-chevron">{collapsed ? "▶" : "▼"}</span>
                    <span className="cmd-picker-category-dot" />
                    <span className="cmd-picker-category-name">{cat === "General" ? t("General") : tCatalog(cat)}</span>
                    <span className="cmd-picker-category-count">{filtered.length}</span>
                  </button>
                  {rows.map((cmd) => {
                    const selected = value.commandId === cmd.id;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        data-command-id={cmd.id}
                        className={`cmd-picker-item${selected ? " cmd-picker-item--selected" : ""}${!cmd.enabled ? " cmd-picker-item--disabled" : ""}`}
                        onClick={() => handleSelectCommand(selected && !collapsibleBrowser ? null : cmd.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleSelectCommand(selected && !collapsibleBrowser ? null : cmd.id);
                          }
                        }}
                      >
                        {cmd.name ? (
                          <span className="cmd-picker-name">{tCatalog(cmd.name)}</span>
                        ) : (
                          <code className="cmd-picker-code">{cmd.code}</code>
                        )}
                        {cmd.description && <span className="cmd-picker-desc">{tCatalog(cmd.description)}</span>}
                        {selected && <span className="cmd-picker-check">✓</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
            {commands.length === 0 && (
              <div className="cmd-picker-empty">{t("No commands available for this game.")}</div>
            )}
          </div>
        </>
      )}
      {(!collapsibleBrowser || !showBrowser) && (
        <div className={collapsibleBrowser ? "command-config-parameters" : "command-config-inline-section"}>
          {(() => {
            if (!value.commandId) return null;
            const selectedCmd = commands.find((c) => c.id === value.commandId);
            if (!selectedCmd?.fields) return null;
            let fields = [];
            try {
              const raw = JSON.parse(selectedCmd.fields);
              fields = Array.isArray(raw) ? raw : [];
            } catch {}
            if (fields.length === 0) return null;
            const hasTextField = fields.some((f) => f.type !== "number" && f.type !== "select");
            return (
              <div className="cmd-extra-fields-grid" style={{ marginBottom: 8 }}>
                {fields.map((field) => (
                  <div key={field.name} className="cmd-extra-field-grid-item">
                    <label className="mapping-modal-label">
                      {field.label ? tCatalog(field.label) : field.name}
                      <ManifestFieldControl
                        field={field}
                        value={value.commandParams[field.name] ?? field.defaultValue ?? ""}
                        disabled={disabled}
                        onChange={(next) =>
                          onChange({
                            ...value,
                            commandParams: { ...value.commandParams, [field.name]: next },
                          })
                        }
                      />
                    </label>
                  </div>
                ))}
                {hasTextField && (
                  <span
                    className="cmd-extra-fields-grid-hint"
                    style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}
                  >
                    {t("Use")} <code style={{ fontSize: 11 }}>{"{nickname}"}</code> {t("or")}{" "}
                    <code style={{ fontSize: 11 }}>{"{username}"}</code> {t("for the viewer's name")}
                  </span>
                )}
              </div>
            );
          })()}
          {configurationFooter}
        </div>
      )}
    </>
  );
}
