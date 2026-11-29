import { QlSelect } from "../QlSelect";
import { UpgradePill } from "../quiet-game/GiftEventsPanel";
import { useOverlayAccess, useOverlayLockCopy, useOverlaysDark } from "./access";
import { OvlIcon } from "./icons";
import { useT } from "@hms/i18n/react";
import {
  STREAM_OVERLAY_FONTS,
  streamOverlayFont,
  OVERLAY_SIZES,
  OVERLAY_PALETTE_IDS,
  OVERLAY_PALETTES,
} from "@hms/stream-overlays";

const PALETTE_NAMES = {
  sunset: "Sunset",
  aqua: "Aqua",
  grape: "Grape",
  lime: "Lime",
  gold: "Gold",
};

export function LookFields({ look, onChange, colorsHint }) {
  const t = useT();
  const locked = !useOverlayAccess().access.styling;
  const lock = useOverlayLockCopy();
  const dark = useOverlaysDark();
  const custom = look.palette === "custom";
  if (locked && dark) return null;
  const lockIcon = locked ? (
    <span className="ovl-lockic" title={lock.customise}>
      <OvlIcon name="lock" size={12} />
    </span>
  ) : null;
  return (
    <>
      <div className="ovl-two">
        <div className="ovl-fld">
          <div className="ovl-flab">
            {t("Font")}
            {lockIcon}
          </div>
          <QlSelect
            value={look.font}
            onChange={(font) => onChange({ font })}
            options={STREAM_OVERLAY_FONTS.map((font) => ({ value: font.key, label: font.label }))}
            label={t("Font")}
            className="ovl-font"
            disabled={locked}
          />
          <span className="ovl-vh" style={{ fontFamily: streamOverlayFont(look.font).css }}>
            {streamOverlayFont(look.font).label}
          </span>
        </div>
        <div className="ovl-fld">
          <div className="ovl-flab">
            {t("Size")}
            {lockIcon}
          </div>
          <fieldset className="ovl-sizes" aria-label={t("Size")}>
            {OVERLAY_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                aria-pressed={look.size === size}
                disabled={locked}
                onClick={() => onChange({ size })}
              >
                {size.toUpperCase()}
              </button>
            ))}
          </fieldset>
        </div>
      </div>
      <div className="ovl-fld">
        <div className="ovl-flab">
          {t("Colours")} <span className="ovl-fv">{colorsHint}</span>
          {locked && (
            <span className="ovl-fr">
              <UpgradePill />
            </span>
          )}
        </div>
        <div className="ovl-swrow">
          <fieldset className="ovl-swrow" aria-label={t("Colours")}>
            {OVERLAY_PALETTE_IDS.map((id) => {
              const [a, b] = OVERLAY_PALETTES[id];
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={look.palette === id}
                  aria-label={t(PALETTE_NAMES[id])}
                  title={t(PALETTE_NAMES[id])}
                  className="ovl-swc"
                  disabled={locked}
                  style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}
                  onClick={() => onChange({ palette: id })}
                />
              );
            })}
            <button
              type="button"
              aria-pressed={custom}
              aria-label={t("Your own colours")}
              title={t("Pick any colour")}
              className={`ovl-swc is-custom${custom ? " is-set" : ""}`}
              disabled={locked}
              style={
                custom
                  ? { background: `linear-gradient(135deg, ${look.customColors[0]}, ${look.customColors[1]})` }
                  : undefined
              }
              onClick={() => onChange({ palette: "custom" })}
            >
              {!custom && <OvlIcon name="plus" size={16} />}
            </button>
          </fieldset>
          {custom && (
            <>
              <ColorPick
                label={t("Start colour")}
                value={look.customColors[0]}
                onChange={(c) => onChange({ customColors: [c, look.customColors[1]] })}
                compact
                disabled={locked}
              />
              <ColorPick
                label={t("End colour")}
                value={look.customColors[1]}
                onChange={(c) => onChange({ customColors: [look.customColors[0], c] })}
                compact
                disabled={locked}
              />
            </>
          )}
          <span className="ovl-swdiv" />
          <ColorPick
            label={t("Text colour")}
            value={look.textColor}
            text={look.textColor.toUpperCase() === "#FFFFFF" ? t("White") : look.textColor.toUpperCase()}
            onChange={(c) => onChange({ textColor: c })}
            disabled={locked}
          />
        </div>
      </div>
    </>
  );
}

export function ColorPick({ label, value, onChange, text: text2, compact, disabled }) {
  return (
    <label
      className={`ovl-colorpick${disabled ? " is-disabled" : ""}`}
      title={label}
      style={compact ? { padding: "0 6px" } : undefined}
    >
      <i style={{ background: value }} />
      {!compact && text2}
      <input
        type="color"
        aria-label={label}
        value={value.toLowerCase()}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.value.toUpperCase())}
      />
    </label>
  );
}
