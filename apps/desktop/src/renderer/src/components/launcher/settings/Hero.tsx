import { useRef, useState, useCallback, useEffect, useMemo, useLayoutEffect } from "react";
import { Art } from "../art";
import { QsIcon } from "../system/icons";
import { platformLabel } from "../system/runtime";
import { CountryPicker } from "./CountryPicker";
import { YouTubeMark, TikTokMark } from "./icons";
import { UsernamePopover } from "./popovers";
import { tCount } from "@hms/i18n";
import { useT, useTGift, useLocale } from "@hms/i18n/react";

export function Hero({ model, defaultPop, defaultSearch, defaultDraft }) {
  const t = useT();
  const { platform, identity, country, gifts, posters } = model;
  const name = platformLabel(platform);
  const isYouTube = platform === "youtube";
  const handleRef = useRef(null);
  const metaRef = useRef(null);
  const editRef = useRef(null);
  const [editing, setEditing] = useState(null);
  const openEditor = useCallback(() => {
    const anchor = editRef.current;
    if (!anchor || identity.isLive) return;
    setEditing({ anchor, arrowAt: Math.round((handleRef.current?.offsetWidth ?? 120) / 2) });
  }, [identity.isLive]);
  useEffect(() => {
    if (defaultPop === "handle") openEditor();
  }, [defaultPop, openEditor]);
  const lockTitle = isYouTube
    ? t("Disconnect from YouTube Live before changing your username")
    : t("Disconnect from TikTok Live before changing your username");
  const giftHead = country
    ? t("Gift names & coins")
    : isYouTube
      ? t("Gifts that fire events")
      : t("Gift names & coins");
  const selected = country?.regions.find((r) => r.code === country.value) ?? null;
  const giftSource = isYouTube ? name : (selected?.label ?? t("Standard gift list"));
  return (
    <section className={`qse-glass qse-hero${country ? "" : " no-cty"}`} aria-label={name}>
      {posters.length > 0 && <PosterWall posters={posters} />}
      {posters.length > 0 && (
        <span className="qse-wcap">
          <QsIcon name="game" size={15} />
          {tCount(posters.length, "Same gift list in your game", "Same gift list in all {count} of your games")}
        </span>
      )}
      <div className="qse-idn">
        <span className={`qse-ttile${isYouTube ? " is-yt" : ""}`}>
          {isYouTube ? <YouTubeMark size={30} /> : <TikTokMark size={30} />}
        </span>
        <div className="qse-meta" ref={metaRef}>
          <div className="qse-cap">
            {platform === "tiktok"
              ? t("TikTok LIVE account")
              : isYouTube
                ? t("YouTube channel")
                : t("{platform} account", { platform: name })}
          </div>
          <div className="qse-k">
            <span ref={handleRef} className={`qse-handle${identity.handle ? "" : " is-empty"}`}>
              {identity.handle ? `@${identity.handle}` : t("Not set")}
            </span>
            <button
              ref={editRef}
              type="button"
              className={`qse-edit${editing ? " is-open" : ""}${identity.isLive ? " is-locked" : ""}`}
              aria-disabled={identity.isLive || undefined}
              aria-haspopup="dialog"
              aria-expanded={editing !== null}
              title={identity.isLive ? lockTitle : t("Change your username")}
              onClick={() => (editing ? setEditing(null) : openEditor())}
            >
              <QsIcon name={identity.isLive ? "lock" : "edit"} size={15} />
              {identity.handle ? t("Change") : t("Set")}
            </button>
          </div>
          <div className="qse-s">
            {identity.isLive ? (
              <>
                <QsIcon name="lock" size={14} />
                {t("You're LIVE · end your LIVE to change it.")}
              </>
            ) : (
              <>
                <span className="ql-dot ql-dot-off" />
                {t("Not live · you can change it. It locks while you're LIVE.")}
              </>
            )}
          </div>
        </div>
      </div>
      {country && <span className="qse-hsep" aria-hidden="true" />}
      {country && (
        <div className="qse-cty">
          <div className="qse-lb">
            <b>{t("Streaming country")}</b>
            <span>{t("Sets gift names and coins · pick it yourself")}</span>
          </div>
          <CountryPicker
            value={country.value}
            regions={country.regions}
            disabled={country.pending}
            invalid={country.error !== null}
            onPick={country.onPick}
            onUnlisted={country.onUnlisted}
            defaultOpen={defaultPop === "region"}
            defaultSearch={defaultSearch}
          />
          {country.error && (
            <p className="qse-ferr" role="alert">
              <QsIcon name="warn" size={15} />
              <span>
                <b>{country.error}</b>{" "}
                {selected
                  ? t("Still {country} · try again", { country: selected.label })
                  : t("Nothing changed · try again")}
              </span>
            </p>
          )}
        </div>
      )}
      <div className="qse-gl">
        <div className="qse-gh">
          <b>{giftHead}</b>
          <span>{giftSource}</span>
        </div>
        <GiftPills gifts={gifts} showCoins={!isYouTube} />
      </div>
      {editing && (
        <UsernamePopover
          anchor={editing.anchor}
          around={metaRef.current}
          arrowAt={editing.arrowAt}
          platform={platform}
          handle={identity.handle}
          saving={identity.saving}
          onSave={identity.saveHandle}
          onClose={() => setEditing(null)}
          defaultDraft={defaultDraft}
        />
      )}
    </section>
  );
}

function GiftPills({ gifts, showCoins }) {
  const tGift = useTGift();
  const locale = useLocale();
  const fmt = useMemo(() => new Intl.NumberFormat(locale).format, [locale]);
  return (
    <div className="qse-gifts">
      {gifts.slice(0, 16).map((g) => (
        <span key={g.id} className="qse-gp">
          {g.iconUrl ? (
            <img src={g.iconUrl} alt="" draggable={false} />
          ) : (
            <span className="qse-gp-none" aria-hidden="true">
              <QsIcon name="spark" size={16} />
            </span>
          )}
          <b>{tGift(g.name)}</b>
          {showCoins && <span className="qse-coin ql-num">{fmt(g.coinValue)}</span>}
        </span>
      ))}
    </div>
  );
}
function PosterWall({ posters }) {
  const wallRef = useRef(null);
  const railRef = useRef(null);
  const fit = useCallback(() => {
    const wall = wallRef.current;
    const rail = railRef.current;
    if (!wall || !rail) return;
    const items = Array.from(rail.children);
    rail.style.gap = "";
    for (const p of items) p.style.display = "";
    const g0 = Number.parseFloat(getComputedStyle(rail).columnGap) || 12;
    const right = wall.getBoundingClientRect().right - 20;
    for (const p of items) if (p.getBoundingClientRect().right > right) p.style.display = "none";
    const shown = items.filter((p) => p.style.display !== "none");
    if (shown.length < 2) return;
    const pw = shown[0].getBoundingClientRect().width;
    const cap = g0 + pw * 0.4;
    let g = g0;
    for (let k = 0; k < 5; k++) {
      const left = right - shown[shown.length - 1].getBoundingClientRect().right;
      if (Math.abs(left) < 1.5) break;
      g += left / (shown.length - 1);
      if (g > cap) break;
      rail.style.gap = `${g}px`;
    }
    if (g > cap) {
      rail.style.gap = "";
      const nextPoster = items[shown.length];
      if (nextPoster) nextPoster.style.display = "";
    }
  }, []);
  useLayoutEffect(() => {
    fit();
    const wall = wallRef.current;
    if (!wall) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(wall);
    return () => ro.disconnect();
  }, [fit]);
  return (
    <div className="qse-wall" ref={wallRef} aria-hidden="true">
      <div className="qse-rail" ref={railRef}>
        {posters.map((p) => (
          <span key={p.id} className="qse-pst">
            <Art src={p.src} name={p.name} />
          </span>
        ))}
      </div>
    </div>
  );
}
