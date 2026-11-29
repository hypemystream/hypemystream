import { ColorPick } from "./LookFields";
import { useOverlayAccess, useOverlayLockCopy, useOverlaysDark } from "./access";
import { OvlIcon } from "./icons";
import { useT } from "@hms/i18n/react";
import { LIKE_GOAL_WIDTHS, LIKE_GOAL_OUTLINES, LIKE_GOAL_TEXT_BGS } from "@hms/stream-overlays";

const WIDTH_NAMES = {
  normal: "Normal",
  wide: "Wide",
  xwide: "Extra wide",
  fit: "Fit text",
};
const OUTLINE_NAMES = { normal: "Normal", thin: "Thin", thick: "Thick" };
const BG_NAMES = { none: "None", soft: "Soft", solid: "Solid" };

export function LikeGoalTextFields({ style, onChange, design }) {
  const t = useT();
  const locked = !useOverlayAccess().access.styling;
  const lock = useOverlayLockCopy();
  const dark = useOverlaysDark();
  if (locked && dark) return null;
  const lockIcon = locked ? (
    <span className="ovl-lockic" title={lock.customise}>
      <OvlIcon name="lock" size={12} />
    </span>
  ) : null;
  return (
    <>
      {design !== "text" && (
        <div className="ovl-fld">
          <div className="ovl-flab">
            {t("Width")}
            {style.width === "fit" && <span className="ovl-fv">{t("Grows with your words")}</span>}
            {lockIcon}
          </div>
          <fieldset className="ovl-sizes" aria-label={t("Width")}>
            {LIKE_GOAL_WIDTHS.map((width) => (
              <button
                key={width}
                type="button"
                aria-pressed={style.width === width}
                disabled={locked}
                onClick={() => onChange({ width })}
              >
                {t(WIDTH_NAMES[width])}
              </button>
            ))}
          </fieldset>
        </div>
      )}
      <div className="ovl-fld">
        <div className="ovl-flab">
          {t("Outline")}
          {lockIcon}
        </div>
        <div className="ovl-lgo">
          <fieldset className="ovl-sizes is-3" aria-label={t("Outline")}>
            {LIKE_GOAL_OUTLINES.map((outline) => (
              <button
                key={outline}
                type="button"
                aria-pressed={style.outline === outline}
                disabled={locked}
                onClick={() => onChange({ outline })}
              >
                {t(OUTLINE_NAMES[outline])}
              </button>
            ))}
          </fieldset>
          {style.outline !== "normal" && (
            <ColorPick
              label={t("Outline colour")}
              value={style.outlineColor}
              onChange={(outlineColor) => onChange({ outlineColor })}
              compact
              disabled={locked}
            />
          )}
        </div>
      </div>
      <div className="ovl-fld">
        <div className="ovl-flab">
          {t("Text background")}
          {lockIcon}
        </div>
        <fieldset className="ovl-sizes is-3" aria-label={t("Text background")}>
          {LIKE_GOAL_TEXT_BGS.map((textBg) => (
            <button
              key={textBg}
              type="button"
              aria-pressed={style.textBg === textBg}
              disabled={locked}
              onClick={() => onChange({ textBg })}
            >
              {t(BG_NAMES[textBg])}
            </button>
          ))}
        </fieldset>
      </div>
    </>
  );
}
