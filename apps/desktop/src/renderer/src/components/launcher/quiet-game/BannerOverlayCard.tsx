import { BANNER_LAYOUTS } from "../../../../../shared/banner-v2/types";
import { BannerOverlayStageV2 } from "../../BannerOverlayStageV2";
import { QlIcon } from "../icons";
import { QgIcon } from "./QgIcons";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

const LAYOUT_LABELS = {
  scenes: "Scenes",
  carousel: "Carousel",
  vertical: "Vertical",
};
const SCENE_SLOTS = Array.from({ length: 10 }, (_, i) => `slot-${i}`);

export function BannerOverlayCard({ ctl }) {
  const t2 = useT();
  const { liveGame } = ctl.page;
  const {
    bannerOverlayId,
    bannerOverlayItems,
    bannerOverlayUrl,
    bannerOverlayUnavailable,
    stylePending,
    v2,
    bannerOverlayCopyStatus,
    handleCopyBannerOverlayUrl,
    openBannerOverlayEditor,
  } = ctl.banner;
  const filled = Math.min(v2.previewItems.length, 10);
  const switchDisabled = bannerOverlayUnavailable || !bannerOverlayId || stylePending;
  return (
    <section className="qg-glass qg-ovl" aria-label={t2("Banner overlay")}>
      <div className="qg-ohd">
        <div className="qg-ohd-text">
          <b>{t2("Banner overlay")}</b>
          <span className="qg-om">
            <span className="ql-ellip">
              {bannerOverlayUnavailable
                ? t2("Banner unavailable")
                : bannerOverlayItems.length > 0
                  ? tCount(bannerOverlayItems.length, "{count} mapped box", "{count} mapped boxes")
                  : t2("No banner mappings")}
            </span>
            {!bannerOverlayUnavailable && bannerOverlayItems.length > 0 && (
              <span className="qg-scn" title={t2("Scene preview")} aria-hidden="true">
                {SCENE_SLOTS.map((slot, i) => (
                  <i key={slot} className={i < filled ? "is-f" : undefined} />
                ))}
              </span>
            )}
          </span>
        </div>
        <button
          type="button"
          className="qg-iconbtn qg-iconbtn-box"
          onClick={openBannerOverlayEditor}
          aria-label={t2("Edit Banner Overlay")}
          title={t2("Edit Banner Overlay")}
        >
          <QgIcon name="edit" size={16} />
        </button>
      </div>
      <div className="qg-screen">
        {liveGame.bannerUrl && <img className="qg-screen-bg" src={liveGame.bannerUrl} alt="" draggable={false} />}
        {bannerOverlayUnavailable ? (
          <div className="qg-screen-plate">
            <span>{t2("Banner overlay unavailable in this environment")}</span>
          </div>
        ) : v2.previewItems.length === 0 ? (
          <div className="qg-screen-plate">
            <span>{t2("No banner mappings yet")}</span>
          </div>
        ) : (
          <div className="qg-screen-stage">
            <BannerOverlayStageV2 style={v2.style} items={v2.previewItems} />
          </div>
        )}
      </div>
      <fieldset className="qg-seg" aria-label={t2("Layout")}>
        {BANNER_LAYOUTS.map((layout) => (
          <button
            key={layout}
            type="button"
            aria-pressed={v2.layout === layout}
            className={v2.layout === layout ? "is-on" : undefined}
            onClick={() => v2.setLayout(layout)}
            disabled={switchDisabled}
          >
            {t2(LAYOUT_LABELS[layout])}
          </button>
        ))}
      </fieldset>
      {bannerOverlayUrl ? (
        <div
          className="qg-url"
          title={t2("Works like a password: keep it off stream. Copy makes this game the overlay's active game first.")}
        >
          <span className="qg-url-l">{t2("OBS URL")}</span>
          <code>
            <span role="img" aria-label={t2("Hidden")}>
              ••••••••
            </span>
          </code>
          <button
            type="button"
            className={`ql-btn ql-btn-secondary qg-url-copy${bannerOverlayCopyStatus === "copied" ? " is-ok" : bannerOverlayCopyStatus === "error" ? " is-bad" : ""}`}
            onClick={handleCopyBannerOverlayUrl}
          >
            {bannerOverlayCopyStatus === "copied" ? (
              <QlIcon name="check" size={14} />
            ) : bannerOverlayCopyStatus === "error" ? (
              <QgIcon name="x" size={14} />
            ) : (
              <QgIcon name="copy" size={14} />
            )}
            {bannerOverlayCopyStatus === "copied"
              ? t2("Copied")
              : bannerOverlayCopyStatus === "error"
                ? t2("Copy failed")
                : t2("Copy")}
          </button>
        </div>
      ) : (
        <div className="qg-url is-na">{t2("Banner overlay unavailable in this environment")}</div>
      )}
    </section>
  );
}
