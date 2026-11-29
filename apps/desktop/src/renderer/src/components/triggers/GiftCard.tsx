import { memo, useMemo } from "react";
import { useT, useTGift, useLocale } from "@hms/i18n/react";

export const GiftCard = memo(function GiftCard2({ gift: g, selected, used, youtube, coinFormat, onSelect, usedLabel }) {
  const t = useT();
  const tGift = useTGift();
  const locale = useLocale();
  const name = useMemo(() => tGift(g.name), [tGift, g.name, locale]);
  return (
    <button
      type="button"
      data-gift-id={g.id}
      className={`gift-card${selected ? " gift-card--selected" : ""}${used ? " gift-card--used" : ""}`}
      onClick={() => onSelect(g.id, selected)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onSelect(g.id, selected);
      }}
      title={`${name}${g.coinValue > 0 ? ` · ${youtube ? t("{count} Jewels", { count: g.coinValue }) : t("{count} coins", { count: g.coinValue })}` : ""}${used ? ` · ${usedLabel ?? t("Already mapped")}` : ""}`}
    >
      <div className="gift-card-img-wrap">
        {g.iconUrl ? (
          <img src={g.iconUrl} alt={name} className="gift-card-img" loading="lazy" decoding="async" />
        ) : (
          <span className="gift-card-img-fallback">🎁</span>
        )}
        {selected && <span className="gift-card-selected-badge">✓</span>}
      </div>
      <span className="gift-card-name">{name}</span>
      {g.availability === "unavailable" && <span className="gift-card-coins">{t("Unavailable in your country")}</span>}
      {g.coinValue > 0 && (
        <span className="gift-card-coins">
          {youtube ? "💎" : "🪙"} {coinFormat.format(g.coinValue)}
        </span>
      )}
    </button>
  );
});
