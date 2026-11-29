import { useId } from "react";
import {
  effectiveBannerLayout,
  bannerCanvasSize,
  BANNER_LAYOUTS,
  bannerNeedsCustomSize,
} from "../../../../../shared/banner-v2/types";
import { bannerPages, cardsPerPage } from "../../../data/banner-editor";
import { BannerOverlayStageV2 } from "../../BannerOverlayStageV2";
import { BneIcon } from "./icons";
import { useT } from "@hms/i18n/react";

export const LAYOUT_COPY = {
  scenes: { name: "Scenes", description: "A few big gifts at a time" },
  carousel: { name: "Carousel", description: "One row that keeps scrolling" },
  vertical: { name: "Vertical", description: "Gifts down both sides, the middle clear" },
};

export function LayoutPicker({ style, cards, onChoose, onPreview, readOnly }) {
  const t = useT();
  const group = useId();
  const current = effectiveBannerLayout(style.layout);
  const vertical = bannerCanvasSize({ layout: "vertical", verticalHeight: style.verticalHeight });
  return (
    <div className="bne-layouts-wrap">
      <div className="bne-ltcap" id="bne-layout-cap">
        <BneIcon name="globe" />
        <span>
          <b>{t("Layout")}</b>
          {" · "}
          {t("Same for all your games")}
        </span>
      </div>
      <div
        className="bne-layouts"
        role="radiogroup"
        aria-labelledby="bne-layout-cap"
        onMouseLeave={() => onPreview(null)}
      >
        {BANNER_LAYOUTS.map((id) => {
          const checked = current === id;
          const mini = { ...style, layout: id, backgroundMotion: false, verticalHeight: 520 };
          const items = bannerPages(cards, id, cardsPerPage(mini))[0] ?? [];
          const sizeNote =
            id === "vertical" && bannerNeedsCustomSize({ layout: id, verticalHeight: style.verticalHeight })
              ? t("Needs a custom size: {width} × {height}", { width: vertical.width, height: vertical.height })
              : null;
          return (
            <label
              key={id}
              className={`bne-lt${sizeNote ? " bne-lt--custom" : ""}`}
              title={sizeNote ?? undefined}
              onMouseEnter={() => onPreview(checked ? null : id)}
            >
              <input
                type="radio"
                className="bne-rin"
                name={group}
                value={id}
                checked={checked}
                disabled={readOnly && !checked}
                aria-describedby={sizeNote ? `${group}-size` : undefined}
                onChange={() => {
                  onPreview(null);
                  onChoose(id);
                }}
                onFocus={() => onPreview(checked ? null : id)}
                onBlur={() => onPreview(null)}
              />
              <span className={`bne-tv bne-tv--${id}`} aria-hidden="true">
                <BannerOverlayStageV2 style={mini} items={items} still emptyLabel="Your gift events show here" />
              </span>
              <span className="bne-ln">
                <b>
                  {t(LAYOUT_COPY[id].name)}
                  <span className="bne-ck">
                    <BneIcon name="check" />
                  </span>
                </b>
                <span>{t(LAYOUT_COPY[id].description)}</span>
                {sizeNote && (
                  <span className="bne-ltsize" id={`${group}-size`}>
                    <BneIcon name="warn" />
                    <span className="ql-num">{sizeNote}</span>
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
