import { useState, useRef, useMemo, useEffect } from "react";
import { TIKTOK_REGIONS, tikTokRegionSearchText } from "../../../shared/tiktok-region";
import { giftMarketFlagUrl } from "../lib/gift-flags";
import { useT } from "@hms/i18n/react";

export function TikTokRegionSelect({
  id: id2,
  value,
  onChange,
  regions = TIKTOK_REGIONS,
  onUnlisted,
  disabled = false,
  placeholder,
}) {
  const t2 = useT();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const rootRef = useRef(null);
  const searchRef = useRef(null);
  const selected = regions.find((region) => region.code === value) ?? null;
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? regions.filter((region) => tikTokRegionSearchText(region).includes(query)) : regions;
  }, [regions, search]);
  useEffect(() => {
    const close = (event2) => {
      if (!rootRef.current?.contains(event2.target)) setOpen(false);
    };
    const handleKeyDown = (event2) => {
      if (event2.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);
  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);
  return (
    <div className="tiktok-region-select" ref={rootRef}>
      <button
        id={id2}
        type="button"
        className="tiktok-region-select__trigger"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={`${id2}-menu`}
        disabled={disabled}
        onClick={() => {
          setSearch("");
          setOpen((current2) => !current2);
        }}
      >
        {selected ? (
          <>
            <RegionFlag code={selected.code} />
            <span className="tiktok-region-select__label">{selected.label}</span>
          </>
        ) : (
          <span className="tiktok-region-select__placeholder">{placeholder ?? t2("Choose a country")}</span>
        )}
        <span className="tiktok-region-select__chevron" aria-hidden="true">
          ⌄
        </span>
      </button>
      {open && (
        <div id={`${id2}-menu`} className="tiktok-region-select__menu">
          <input
            ref={searchRef}
            className="tiktok-region-select__search"
            value={search}
            onChange={(event2) => setSearch(event2.target.value)}
            placeholder={t2("Search countries...")}
            aria-label={t2("Search countries...")}
          />
          <div className="tiktok-region-select__options">
            {filtered.map((region) => (
              <button
                key={region.code}
                type="button"
                aria-pressed={region.code === value}
                className={`tiktok-region-select__option${region.code === value ? " tiktok-region-select__option--selected" : ""}`}
                onClick={() => {
                  onChange(region.code);
                  setOpen(false);
                }}
              >
                <RegionFlag code={region.code} />
                <span className="tiktok-region-select__label">{region.label}</span>
                <span className="tiktok-region-select__code">
                  {region.code === "uk" ? "GB" : region.code.toUpperCase()}
                </span>
              </button>
            ))}
            {filtered.length === 0 && <p className="tiktok-region-select__empty">{t2("No countries found")}</p>}
            {onUnlisted && !search.trim() && (
              <button
                type="button"
                className="tiktok-region-select__option tiktok-region-select__option--unlisted"
                onClick={() => {
                  onUnlisted();
                  setOpen(false);
                }}
              >
                <span className="tiktok-region-select__unknown" aria-hidden="true">
                  ?
                </span>
                <span className="tiktok-region-select__label">{t2("My country isn't listed")}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function RegionFlag({ code }) {
  const src = giftMarketFlagUrl(code);
  if (!src) return <span className="tiktok-region-select__flag tiktok-region-select__flag--blank" aria-hidden="true" />;
  return <img src={src} alt="" className="tiktok-region-select__flag" />;
}
