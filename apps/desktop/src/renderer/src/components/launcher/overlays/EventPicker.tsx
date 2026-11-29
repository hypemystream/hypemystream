import { useState, useRef, useMemo, useEffect } from "react";
import { OvlIcon } from "./icons";
import { useT, useTCatalog } from "@hms/i18n/react";

export function isSensitiveCommand(command) {
  return command.streamerSensitive === true || /reset/i.test(command.category ?? "");
}

function commandFieldNames(command) {
  try {
    const raw = JSON.parse(command.fields || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.map((f) => (f && typeof f === "object" ? String(f.label ?? f.name ?? "") : "")).filter(Boolean);
  } catch {
    return [];
  }
}
const MAX_CATEGORY_CHIPS = 4;

export function EventPicker({ commands, selectedId, gameName, onPick, onClose }) {
  const t = useT();
  const tCatalog = useTCatalog();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(null);
  const ref = useRef(null);
  const searchRef = useRef(null);
  const usable = useMemo(() => commands.filter((c) => c.enabled !== false), [commands]);
  const categories = useMemo(() => {
    const order = [];
    for (const c of usable) {
      const cat = c.category ?? "";
      if (!order.includes(cat)) order.push(cat);
    }
    return order;
  }, [usable]);
  const q = query.trim().toLowerCase();
  const shown = usable.filter((c) => {
    if (category !== null && (c.category ?? "") !== category) return false;
    if (!q) return true;
    return [c.name, c.code, c.description, tCatalog(c.name), tCatalog(c.description)].some((s) =>
      s.toLowerCase().includes(q),
    );
  });
  const groups = categories
    .map((cat) => ({ cat, items: shown.filter((c) => (c.category ?? "") === cat) }))
    .filter((g) => g.items.length > 0);
  useEffect(() => {
    searchRef.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    const onDown = (e) => {
      const target = e.target;
      if (target && ref.current && !ref.current.contains(target)) {
        if (target instanceof Element && target.closest("[data-ovl-picker-anchor]")) return;
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("mousedown", onDown);
    };
  }, [onClose]);
  return (
    <dialog open ref={ref} className="ovl-picker" aria-label={t("Pick an event")}>
      <div className="ovl-pk-head">
        <b>{t("Pick an event")}</b>
        <span className="ovl-pk-g">{t("{game} · {n} events", { game: gameName, n: usable.length })}</span>
      </div>
      <label className="ovl-pk-search">
        <OvlIcon name="search" size={16} />
        <input
          ref={searchRef}
          value={query}
          placeholder={t("Search events")}
          aria-label={t("Search events")}
          onChange={(e) => setQuery(e.currentTarget.value)}
        />
      </label>
      {categories.length > 1 && (
        <div className="ovl-pk-cats">
          <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)}>
            {t("All")}
          </button>
          {categories.slice(0, MAX_CATEGORY_CHIPS).map((cat) => (
            <button key={cat || "-"} type="button" aria-pressed={category === cat} onClick={() => setCategory(cat)}>
              {cat ? tCatalog(cat) : t("Other")}
            </button>
          ))}
        </div>
      )}
      <div className="ovl-pk-list">
        {groups.map((group) => (
          <div key={group.cat || "-"}>
            <div className="ovl-pk-sec">{group.cat ? tCatalog(group.cat) : t("Other")}</div>
            {group.items.map((command) => {
              const fields = commandFieldNames(command);
              const on = command.id === selectedId;
              return (
                <button
                  key={command.id}
                  type="button"
                  aria-pressed={on}
                  className="ovl-pk-row"
                  style={{ width: "100%" }}
                  onClick={() => onPick(command)}
                >
                  <span className="ovl-pk-n">{tCatalog(command.name)}</span>
                  {isSensitiveCommand(command) && (
                    <span className="ovl-pk-warn" title={t("Harsh event")}>
                      <OvlIcon name="alert" size={14} />
                    </span>
                  )}
                  <span className="ovl-pk-d">
                    {fields.length > 0 ? fields.map((f) => tCatalog(f)).join(" · ") : t("No options")}
                  </span>
                  {on && <OvlIcon name="check" size={16} className="ovl-pk-ck" />}
                </button>
              );
            })}
          </div>
        ))}
        {groups.length === 0 && <p className="ovl-pk-foot">{t("No events match.")}</p>}
      </div>
      <p className="ovl-pk-foot">{t("Each game's goal picks its own event.")}</p>
    </dialog>
  );
}
