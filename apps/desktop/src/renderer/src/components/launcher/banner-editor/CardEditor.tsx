import { useId, useState } from "react";
import { BANNER_TEXT_OVERRIDE_MAX_LENGTH } from "../../../../../shared/banner-v2/overrides";
import { effectiveBannerLayout } from "../../../../../shared/banner-v2/types";
import { CardGlyph } from "./CardsPanel";
import { Coin, BneIcon } from "./icons";
import { withSlot, SLOT_MARK } from "./text";
import { useT } from "@hms/i18n/react";

const CAROUSEL_SHORT_NAME = 16;
const NAME_DEBOUNCE_MS = 500;
function triggerTitle(card, t) {
  if (card.trigger === "follower") return t("New follower");
  if (card.trigger === "like") return t("Every {count} likes", { count: card.likesRequired ?? 0 });
  if (card.anyGift) return t("Any gift");
  return card.triggerLabel;
}

export function CardEditor({ model, card, index, onSelectCard }) {
  const t = useT();
  const ids = useId();
  const readOnly = !model.canPersist || !model.settingsLoaded;
  const { cards, style } = model;
  const [name, setName] = useState(card.eventLabel);
  const [shownCardId, setShownCardId] = useState(card.id);
  if (shownCardId !== card.id) {
    setShownCardId(card.id);
    setName(card.eventLabel);
  }
  const onName = (value) => {
    setName(value);
    const text = value.trim();
    const textOverride = text && text !== card.defaultEventLabel ? text : null;
    model.patchCard(card.id, { textOverride }, { debounceMs: NAME_DEBOUNCE_MS });
  };
  const resetName = () => {
    setName(card.defaultEventLabel);
    model.patchCard(card.id, { textOverride: null });
  };
  const prev = cards[index - 2];
  const next = cards[index];
  const longForCarousel =
    effectiveBannerLayout(style.layout) === "carousel" && name.trim().length > CAROUSEL_SHORT_NAME;
  const coins =
    card.coins === null
      ? null
      : card.coins === 1
        ? t("1 coin")
        : t("{count} coins", { count: card.coins.toLocaleString() });
  return (
    <section className="bne-pnl bne-insp bne-card" aria-label={t("Edit card")}>
      <div className="bne-ph">
        <div className="bne-ph-t bne-who">
          <span className="bne-wtile">
            <CardGlyph card={card} />
          </span>
          <span className="bne-who2">
            <b>{triggerTitle(card, t)}</b>
            <span className="bne-meta">
              {coins && (
                <>
                  <Coin />
                  <span className="ql-num">{coins}</span>
                  <span className="bne-dot-sep" aria-hidden="true">
                    ·
                  </span>
                </>
              )}
              <span className="bne-fires">
                {withSlot(t("Fires {event}", { event: SLOT_MARK }), <em>{card.defaultEventLabel}</em>)}
              </span>
            </span>
          </span>
        </div>
      </div>
      <div className="bne-ib">
        <div className="bne-blk">
          <label className="bne-lab" htmlFor={`${ids}-name`}>
            {t("Name on banner")}
          </label>
          <span className="bne-field">
            <input
              id={`${ids}-name`}
              value={name}
              maxLength={BANNER_TEXT_OVERRIDE_MAX_LENGTH}
              disabled={readOnly}
              spellCheck={false}
              aria-describedby={`${ids}-name-hint`}
              onChange={(e) => onName(e.target.value)}
              onBlur={() => {
                if (!name.trim()) setName(card.defaultEventLabel);
              }}
            />
            <span className="bne-ct ql-num" aria-hidden="true">
              {name.length}
              {" / "}
              {BANNER_TEXT_OVERRIDE_MAX_LENGTH}
            </span>
          </span>
          <div className="bne-hintl" id={`${ids}-name-hint`}>
            {card.renamed ? (
              <>
                {t("Instead of “{name}”", { name: card.defaultEventLabel })}
                {" ·"}{" "}
                <button
                  type="button"
                  title={t("Use the gift event's own name")}
                  disabled={readOnly}
                  onClick={resetName}
                >
                  {t("Reset")}
                </button>
              </>
            ) : (
              t("The gift event's own name")
            )}
          </div>
          {longForCarousel && (
            <div className="bne-hintc">
              <BneIcon name="info" />
              {t("Carousel works best with short names")}
            </div>
          )}
        </div>
        <div className="bne-blk bne-trows">
          <div className="bne-trow">
            <div>
              <b id={`${ids}-show`}>{t("Show this card")}</b>
            </div>
            <button
              type="button"
              role="switch"
              className="bne-tg"
              aria-checked={card.showOnBanner}
              aria-labelledby={`${ids}-show`}
              disabled={readOnly}
              onClick={() => model.patchCard(card.id, { showOnBanner: !card.showOnBanner })}
            />
          </div>
          <div className="bne-trow">
            <div>
              <b id={`${ids}-text`}>{t("Show the name")}</b>
              <span id={`${ids}-text-d`}>{t("Off: only the gift")}</span>
            </div>
            <button
              type="button"
              role="switch"
              className="bne-tg"
              aria-checked={card.showText}
              aria-labelledby={`${ids}-text`}
              aria-describedby={`${ids}-text-d`}
              disabled={readOnly}
              onClick={() => model.patchCard(card.id, { showText: !card.showText })}
            />
          </div>
        </div>
      </div>
      <div className="bne-efoot">
        <span className="bne-nav">
          <button
            type="button"
            aria-label={t("Previous card")}
            disabled={!prev}
            onClick={() => prev && onSelectCard(prev.id)}
          >
            <BneIcon name="left" />
          </button>
          <span className="ql-num">{t("Card {index} of {total}", { index, total: cards.length })}</span>
          <button
            type="button"
            aria-label={t("Next card")}
            disabled={!next}
            onClick={() => next && onSelectCard(next.id)}
          >
            <BneIcon name="right" />
          </button>
        </span>
        <span className="bne-sp" />
        <button type="button" className="bne-btn bne-btn--sec bne-btn--sm" onClick={() => onSelectCard(null)}>
          {t("Done")}
        </button>
      </div>
    </section>
  );
}
