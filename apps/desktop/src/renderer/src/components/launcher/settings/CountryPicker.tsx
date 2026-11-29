import { useRef, useState, useEffect, useId, useMemo } from "react";
import { tikTokRegionSearchText } from "../../../../../shared/tiktok-region";
import { giftMarketFlagUrl } from "../../../lib/gift-flags";
import { QsIcon } from "../system/icons";
import { QsPopover } from "./QsPopover";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

function regionCode(code) {
  return code === "uk" ? "GB" : code.toUpperCase();
}

export function CountryPicker({
  value,
  regions,
  disabled,
  invalid,
  onPick,
  onUnlisted,
  defaultOpen = false,
  defaultSearch = "",
}) {
  const t = useT();
  const triggerRef = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const [open, setOpen] = useState(false);
  const selected = regions.find((r) => r.code === value) ?? null;
  useEffect(() => {
    if (defaultOpen && triggerRef.current) {
      setAnchor(triggerRef.current);
      setOpen(true);
    }
  }, [defaultOpen]);
  return (
    <>
      <button
        ref={triggerRef}
        id="settings-tiktok-region"
        type="button"
        className={`qse-pick qse-pick-cty${open ? " is-open" : ""}${invalid ? " is-bad" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={(e) => {
          setAnchor(e.currentTarget);
          setOpen((o) => !o);
        }}
      >
        {selected ? (
          <img className="qse-flag" src={giftMarketFlagUrl(selected.code)} alt="" draggable={false} />
        ) : (
          <span className="qse-flag qse-flag-none" aria-hidden="true">
            <QsIcon name="globe" size={16} />
          </span>
        )}
        <span className="qse-pick-v">
          <b>{selected ? selected.label : t("Choose your streaming country")}</b>
          <small>
            {selected ? t("TikTok gifts · {code}", { code: regionCode(selected.code) }) : t("Standard gift list")}
          </small>
        </span>
        <span className="qse-chev" aria-hidden="true">
          <QsIcon name="down" size={16} />
        </span>
      </button>
      {open && anchor && (
        <CountryList
          anchor={anchor}
          value={value}
          regions={regions}
          defaultSearch={defaultSearch}
          onClose={() => setOpen(false)}
          onPick={(code) => {
            setOpen(false);
            onPick(code);
          }}
          onUnlisted={
            onUnlisted
              ? () => {
                  setOpen(false);
                  onUnlisted();
                }
              : undefined
          }
        />
      )}
    </>
  );
}

const ITEMS = '[role="menuitemradio"], [role="menuitem"]';
function CountryList({ anchor, value, regions, defaultSearch, onClose, onPick, onUnlisted }) {
  const t = useT();
  const menuId = useId();
  const searchRef = useRef(null);
  const menuRef = useRef(null);
  const [search, setSearch] = useState(defaultSearch);
  const query = search.trim().toLowerCase();
  const filtered = useMemo(
    () => (query ? regions.filter((r) => tikTokRegionSearchText(r).includes(query)) : regions),
    [regions, query],
  );
  const firstMatch = query ? (filtered[0]?.code ?? null) : null;
  const items = () => Array.from(menuRef.current?.querySelectorAll(ITEMS) ?? []);
  const onSearchKey = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const list = items();
      (list.find((el) => el.getAttribute("aria-checked") === "true") ?? list[0])?.focus();
    } else if (e.key === "Enter" && firstMatch) {
      e.preventDefault();
      onPick(firstMatch);
    }
  };
  const onMenuKey = (e) => {
    const list = items();
    const at = list.indexOf(document.activeElement);
    let next;
    if (e.key === "ArrowDown") next = list[Math.min(list.length - 1, at + 1)];
    else if (e.key === "ArrowUp") next = at <= 0 ? (searchRef.current ?? undefined) : list[at - 1];
    else if (e.key === "Home") next = list[0];
    else if (e.key === "End") next = list[list.length - 1];
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ") {
      searchRef.current?.focus();
      return;
    } else return;
    e.preventDefault();
    next?.focus();
  };
  return (
    <QsPopover
      anchor={anchor}
      onClose={onClose}
      label={t("Streaming country")}
      minWidth={400}
      layoutKey={`${filtered.length}:${query ? 1 : 0}`}
      initialFocus={searchRef}
      className="qse-pop-cty"
    >
      <div className="qse-ph">
        <b>{t("Where do you go LIVE from?")}</b>
        <span>
          {t("Gift names and coin values differ by country. We don't detect it.")}{" "}
          {tCount(regions.length, "1 country so far.", "{count} countries so far.")}
        </span>
      </div>
      <div className="qse-srch">
        <QsIcon name="search" size={16} />
        <input
          ref={searchRef}
          type="text"
          aria-controls={menuId}
          aria-label={t("Search countries...")}
          placeholder={t("Search countries...")}
          value={search}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={onSearchKey}
        />
        <kbd>Esc</kbd>
      </div>
      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        tabIndex={-1}
        aria-label={t("Streaming country")}
        className="qse-opts"
        onKeyDown={onMenuKey}
      >
        {filtered.map((r) => {
          const isSel = r.code === value;
          return (
            <button
              key={r.code}
              type="button"
              role="menuitemradio"
              aria-checked={isSel}
              tabIndex={-1}
              className={`qse-opt${isSel ? " is-sel" : ""}${r.code === firstMatch ? " is-hl" : ""}`}
              onClick={() => onPick(r.code)}
            >
              <img className="qse-flag" src={giftMarketFlagUrl(r.code)} alt="" draggable={false} />
              <span className="qse-opt-nm">{r.label}</span>
              <span className="qse-cd">{regionCode(r.code)}</span>
              <QsIcon name="check" size={18} className="qse-ck" />
            </button>
          );
        })}
        {filtered.length === 0 && <p className="qse-empty">{t("No countries found")}</p>}
        {onUnlisted && !query && (
          <>
            <hr className="qse-hr" />
            <button type="button" role="menuitem" tabIndex={-1} className="qse-opt qse-opt-un" onClick={onUnlisted}>
              <span className="qse-qm" aria-hidden="true">
                <QsIcon name="globe" size={18} />
              </span>
              <span className="qse-opt-nm">
                {t("My country isn't listed")}
                <small>{t("Use the standard gift list")}</small>
              </span>
            </button>
          </>
        )}
      </div>
    </QsPopover>
  );
}
