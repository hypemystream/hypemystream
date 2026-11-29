import { useId, useState, useRef, useEffect } from "react";
import {
  effectiveBannerLayout,
  BANNER_VERTICAL_HEIGHTS,
  BANNER_PAGE_TRANSITIONS,
  BANNER_PAGE_TRANSITION_SPEEDS,
  BANNER_PAGE_TRANSITION_MS,
  BANNER_BACKGROUND_PRESETS,
  colorsForBackgroundPreset,
} from "../../../../../shared/banner-v2/types";
import { useMediaQuery, resetLookStyle } from "../../../data/banner-editor";
import { useReducedMotion } from "../mapping-window/BannerPreview";
import { LAYOUT_COPY } from "./LayoutPicker";
import { BneIcon } from "./icons";
import { useT } from "@hms/i18n/react";

const BACKGROUND_NAMES = {
  transparent: "Transparent",
  streamGlow: "Stream Glow",
  midnightPop: "Night Signal",
  candyRush: "Soft Aurora",
  arcadeSunset: "Deep Pulse",
  electricIce: "Cyan Beam",
  mint: "Mint",
  galaxy: "Galaxy",
  tropical: "Tropical",
  fire: "Fire",
  dream: "Dream",
  limePop: "Lime Pop",
  roseGold: "Rose Gold",
};
const BANNER_FONTS = [
  "Luckiest Guy",
  "Bangers",
  "Titan One",
  "Lilita One",
  "Fredoka One",
  "Chewy",
  "Rubik Mono One",
  "Impact",
  "Arial Black",
];
const OUTLINE = { key: "textOutlineWidth", label: "Outline", min: 0, max: 3, step: 0.1 };
const TUNE_ROWS = {
  carousel: [
    { key: "carouselGiftSize", label: "Gift size", min: 48, max: 160 },
    { key: "carouselTextSize", label: "Name size", min: 12, max: 36 },
    { key: "carouselTextCap", label: "Name width", min: 96, max: 360 },
    { key: "carouselGap", label: "Gap", min: 8, max: 80 },
    OUTLINE,
  ],
  scenes: [
    { key: "carouselGiftSize", label: "Gift size", min: 48, max: 160 },
    { key: "carouselTextSize", label: "Name size", min: 12, max: 36 },
    { key: "carouselGap", label: "Gap", min: 8, max: 80 },
    OUTLINE,
  ],
  vertical: [
    { key: "carouselGiftSize", label: "Gift size", min: 48, max: 160 },
    { key: "carouselTextSize", label: "Name size", min: 12, max: 36 },
    { key: "verticalColumnWidth", label: "Side width", min: 15, max: 48, unit: "%" },
    { key: "verticalGap", label: "Gap", min: 0, max: 40 },
    OUTLINE,
  ],
};
const NUDGES = [
  { key: "verticalLeftGiftX", label: "Left gifts" },
  { key: "verticalLeftTextX", label: "Left text" },
  { key: "verticalRightTextX", label: "Right text" },
  { key: "verticalRightGiftX", label: "Right gifts" },
];
const NUDGE_LIMIT = 200;
const HEIGHT_NAMES = {
  520: "Sides",
  960: "Tall",
  1920: "Full screen",
};
const EFFECT_NAMES = { pulse: "Pulse", glow: "Glow", none: "Off" };
const TRANSITION_NAMES = {
  none: "Off",
  fade: "Fade",
  slide: "Slide",
  rise: "Fade up",
};
const SPEED_NAMES = { quick: "Quick", smooth: "Smooth", slow: "Slow" };
const gradient = (colors, mid = 50) => `linear-gradient(125deg, ${colors[0]}, ${colors[1]} ${mid}%, ${colors[2]})`;
const fontStack = (font) => `"${font}", Impact, "Arial Black", sans-serif`;
function ColorWell({ label, value, onChange, disabled }) {
  return (
    <label className={`bne-colb${disabled ? " is-disabled" : ""}`}>
      <span className="bne-colsw" style={{ background: value }} />
      <span>{label}</span>
      <input type="color" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
function TextControls({ style, onStyle, disabled }) {
  const t = useT();
  const fonts = BANNER_FONTS.includes(style.fontFamily) ? [...BANNER_FONTS] : [style.fontFamily, ...BANNER_FONTS];
  return (
    <>
      <label className="bne-fontb">
        <span className="bne-sr">{t("Font")}</span>
        <select
          value={style.fontFamily}
          disabled={disabled}
          style={{ fontFamily: fontStack(style.fontFamily) }}
          onChange={(e) => onStyle({ fontFamily: e.target.value })}
        >
          {fonts.map((font) => (
            <option key={font} value={font} style={{ fontFamily: fontStack(font) }}>
              {font}
            </option>
          ))}
        </select>
        <BneIcon name="down" />
      </label>
      <div className="bne-cols">
        <ColorWell
          label={t("Text color")}
          value={style.textColor}
          disabled={disabled}
          onChange={(value) => onStyle({ textColor: value })}
        />
        <ColorWell
          label={t("Outline")}
          value={style.textOutlineColor}
          disabled={disabled}
          onChange={(value) => onStyle({ textOutlineColor: value })}
        />
      </div>
    </>
  );
}
function SwitchRow({ label, hint, checked, disabled, onToggle }) {
  const id = useId();
  return (
    <div className="bne-swrow bne-swrow--tight">
      <span className="bne-swl">
        <span id={id}>{label}</span>
        {hint && <small id={`${id}-h`}>{hint}</small>}
      </span>
      <button
        type="button"
        role="switch"
        className="bne-tg"
        aria-checked={checked}
        aria-labelledby={id}
        aria-describedby={hint ? `${id}-h` : undefined}
        disabled={disabled}
        onClick={onToggle}
      />
    </div>
  );
}
function Segmented({ label, value, options, disabled, onChange }) {
  const name = useId();
  return (
    <span className="bne-seg bne-seg--fill" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label key={String(option.value)} title={option.title}>
          <input
            type="radio"
            className="bne-rin"
            name={name}
            value={String(option.value)}
            checked={value === option.value}
            disabled={disabled}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </span>
  );
}
function Positions({ style, onStyle, disabled }) {
  const t = useT();
  const moved = NUDGES.some(({ key }) => style[key] !== 0);
  const nudge = (key, delta) => {
    const next = Math.max(-NUDGE_LIMIT, Math.min(NUDGE_LIMIT, style[key] + delta));
    onStyle({ [key]: next });
  };
  return (
    <div className="bne-pos">
      <div className="bne-pos-h">
        <b>{t("Positions")}</b>
        <span className="bne-pos-hint">{t("Shift-click moves 25 px")}</span>
        <span className="bne-sp" />
        <button
          type="button"
          className="bne-btn bne-btn--ghost bne-btn--xs"
          disabled={disabled || !moved}
          onClick={() =>
            onStyle({ verticalLeftGiftX: 0, verticalLeftTextX: 0, verticalRightTextX: 0, verticalRightGiftX: 0 })
          }
        >
          {t("Reset")}
        </button>
      </div>
      <div className="bne-pos-grid">
        {NUDGES.map(({ key, label }) => (
          <div key={key} className="bne-pos-row">
            <span>{t(label)}</span>
            <button
              type="button"
              className="bne-pos-btn"
              aria-label={t("Move {name} left", { name: t(label) })}
              disabled={disabled || style[key] <= -NUDGE_LIMIT}
              onClick={(e) => nudge(key, e.shiftKey ? -25 : -5)}
            >
              <BneIcon name="left" />
            </button>
            <output className="ql-num" aria-live="polite">
              {t("{value} px", { value: style[key] > 0 ? `+${style[key]}` : String(style[key]) })}
            </output>
            <button
              type="button"
              className="bne-pos-btn"
              aria-label={t("Move {name} right", { name: t(label) })}
              disabled={disabled || style[key] >= NUDGE_LIMIT}
              onClick={(e) => nudge(key, e.shiftKey ? 25 : 5)}
            >
              <BneIcon name="right" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
function formatValue(row, value) {
  return row.step && row.step < 1 ? value.toFixed(1) : String(Math.round(value));
}

export function LookPanel({ model, onPreview, tuneOpen, onTune, onTryEffect }) {
  const t = useT();
  const { style, updateStyle } = model;
  const readOnly = !model.canPersist;
  const reducedMotion = useReducedMotion();
  const short = useMediaQuery("(max-height: 760px)");
  const tuneId = useId();
  const [confirming, setConfirming] = useState(false);
  const resetRef = useRef(null);
  const cancelRef = useRef(null);
  const layout = effectiveBannerLayout(style.layout);
  const vertical = layout === "vertical";
  const clear = style.backgroundPreset === "transparent";
  const eachSide =
    style.verticalLeftTextColor !== null ||
    style.verticalRightTextColor !== null ||
    style.verticalLeftOutlineColor !== null ||
    style.verticalRightOutlineColor !== null;
  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);
  useEffect(() => {
    if (!tuneOpen) setConfirming(false);
  }, [tuneOpen]);
  const closeConfirm = () => {
    setConfirming(false);
    requestAnimationFrame(() => resetRef.current?.focus());
  };
  const hover = (preview) => () => onPreview(preview);
  const textControls = <TextControls style={style} onStyle={updateStyle} disabled={readOnly} />;
  const setSides = (each) => {
    if (each === eachSide) return;
    updateStyle(
      each
        ? {
            // Each side starts from the shared colours, so nothing changes until a side is picked.
            verticalLeftTextColor: style.textColor,
            verticalRightTextColor: style.textColor,
            verticalLeftOutlineColor: style.textOutlineColor,
            verticalRightOutlineColor: style.textOutlineColor,
          }
        : {
            verticalLeftTextColor: null,
            verticalRightTextColor: null,
            verticalLeftOutlineColor: null,
            verticalRightOutlineColor: null,
          },
    );
  };
  return (
    <section className="bne-pnl bne-insp bne-look" aria-label={t("Look")}>
      <div className="bne-ph">
        <div className="bne-ph-t">
          <h2>{t("Look")}</h2>
          <span className="bne-chip">
            <BneIcon name="globe" />
            <span>{t("Same for all your games")}</span>
          </span>
        </div>
      </div>
      <div className="bne-ib">
        {vertical && (
          <div className="bne-blk">
            <div className="bne-gt">
              <span>{t("Vertical")}</span>
            </div>
            <Segmented
              label={t("Banner height")}
              value={style.verticalHeight}
              disabled={readOnly}
              options={BANNER_VERTICAL_HEIGHTS.map((height) => ({
                value: height,
                label: t(HEIGHT_NAMES[height]),
              }))}
              onChange={(height) => updateStyle({ verticalHeight: height })}
            />
            {style.verticalHeight > BANNER_VERTICAL_HEIGHTS[0] && (
              <p className="bne-note bne-note--warn">
                <BneIcon name="warn" />
                <span>
                  {t("Uses its own size: set your OBS or LIVE Studio source to 1080 × {height}.", {
                    height: style.verticalHeight,
                  })}
                </span>
              </p>
            )}
            <div className="bne-sides">
              <span className="bne-sides-l">{t("Colors")}</span>
              <Segmented
                label={t("Side colors")}
                value={eachSide ? "each" : "both"}
                disabled={readOnly}
                options={[
                  { value: "both", label: t("Both sides") },
                  { value: "each", label: t("Each side") },
                ]}
                onChange={(value) => setSides(value === "each")}
              />
            </div>
            {eachSide ? (
              <div className="bne-cols bne-cols--sides">
                <ColorWell
                  label={t("Left text")}
                  value={style.verticalLeftTextColor ?? style.textColor}
                  disabled={readOnly}
                  onChange={(value) => updateStyle({ verticalLeftTextColor: value })}
                />
                <ColorWell
                  label={t("Right text")}
                  value={style.verticalRightTextColor ?? style.textColor}
                  disabled={readOnly}
                  onChange={(value) => updateStyle({ verticalRightTextColor: value })}
                />
                <ColorWell
                  label={t("Left outline")}
                  value={style.verticalLeftOutlineColor ?? style.textOutlineColor}
                  disabled={readOnly}
                  onChange={(value) => updateStyle({ verticalLeftOutlineColor: value })}
                />
                <ColorWell
                  label={t("Right outline")}
                  value={style.verticalRightOutlineColor ?? style.textOutlineColor}
                  disabled={readOnly}
                  onChange={(value) => updateStyle({ verticalRightOutlineColor: value })}
                />
              </div>
            ) : null}
            <div className="bne-sides" title={t("When there is more than one page")}>
              <span className="bne-sides-l">{t("Page change")}</span>
              <Segmented
                label={t("Page change")}
                value={style.verticalTransition}
                disabled={readOnly}
                options={BANNER_PAGE_TRANSITIONS.map((transition) => ({
                  value: transition,
                  label: t(TRANSITION_NAMES[transition]),
                }))}
                onChange={(transition) => updateStyle({ verticalTransition: transition })}
              />
            </div>
            {style.verticalTransition !== "none" && (
              <div className="bne-sides">
                <span className="bne-sides-l">{t("Speed")}</span>
                <Segmented
                  label={t("Page change speed")}
                  value={style.verticalTransitionSpeed}
                  disabled={readOnly}
                  options={BANNER_PAGE_TRANSITION_SPEEDS.map((speed) => ({
                    value: speed,
                    label: t(SPEED_NAMES[speed]),
                    title: t("{seconds} s", { seconds: BANNER_PAGE_TRANSITION_MS[speed] / 1000 }),
                  }))}
                  onChange={(speed) => updateStyle({ verticalTransitionSpeed: speed })}
                />
              </div>
            )}
            {reducedMotion && style.verticalTransition !== "none" && (
              <p className="bne-note">{t("Your computer is set to reduce motion, so this preview stays still.")}</p>
            )}
          </div>
        )}
        {!vertical && (
          <div className="bne-blk">
            <div className="bne-gt">
              <span id={`${tuneId}-bg`}>{t("Background")}</span>
              <span className="bne-v">{t(BACKGROUND_NAMES[style.backgroundPreset])}</span>
            </div>
            <div className="bne-bgs" role="radiogroup" aria-labelledby={`${tuneId}-bg`} onMouseLeave={hover(null)}>
              {BANNER_BACKGROUND_PRESETS.map((id) => {
                const checked = style.backgroundPreset === id;
                const name = t(BACKGROUND_NAMES[id]);
                const preview = checked
                  ? null
                  : { patch: { backgroundPreset: id, backgroundColors: colorsForBackgroundPreset(id) }, name };
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    aria-label={name}
                    title={name}
                    className={`bne-bgc${id === "transparent" ? " is-clear" : ""}`}
                    style={id === "transparent" ? undefined : { background: gradient(colorsForBackgroundPreset(id)) }}
                    disabled={readOnly && !checked}
                    onMouseEnter={hover(preview)}
                    onFocus={hover(preview)}
                    onBlur={hover(null)}
                    onClick={() => {
                      onPreview(null);
                      if (!checked) updateStyle({ backgroundPreset: id });
                    }}
                  />
                );
              })}
            </div>
            <div className="bne-swrow">
              <span id={`${tuneId}-motion`}>{t("Gently moving background")}</span>
              <button
                type="button"
                role="switch"
                className="bne-tg"
                aria-checked={style.backgroundMotion && !clear}
                aria-labelledby={`${tuneId}-motion`}
                title={clear ? t("A transparent background has nothing to move") : undefined}
                disabled={readOnly || clear}
                onClick={() => updateStyle({ backgroundMotion: !style.backgroundMotion })}
              />
            </div>
            {reducedMotion && style.backgroundMotion && !clear && (
              <p className="bne-note">{t("Your computer is set to reduce motion, so this preview stays still.")}</p>
            )}
          </div>
        )}
        {!short && (
          <div className="bne-blk">
            <div className="bne-gt">{t("Text")}</div>
            {textControls}
          </div>
        )}
        <div className="bne-blk">
          <div className="bne-gt">{t("On each card")}</div>
          <SwitchRow
            label={t("Show gift name")}
            checked={style.showGiftName}
            disabled={readOnly}
            onToggle={() => updateStyle({ showGiftName: !style.showGiftName })}
          />
          <SwitchRow
            label={t("Show coin value")}
            checked={style.showCoinValue}
            disabled={readOnly}
            onToggle={() => updateStyle({ showCoinValue: !style.showCoinValue })}
          />
        </div>
        <div className="bne-blk">
          <div className="bne-gt">
            <span>{t("When a gift is sent")}</span>
            <span className="bne-sp" />
            <button
              type="button"
              className="bne-btn bne-btn--ghost bne-btn--xs"
              title={t("Plays it on the preview's first card")}
              disabled={style.triggerEffect === "none"}
              onClick={onTryEffect}
            >
              <BneIcon name="play" />
              {t("Try it")}
            </button>
          </div>
          <Segmented
            label={t("When a gift is sent")}
            value={style.triggerEffect}
            disabled={readOnly}
            options={["pulse", "glow", "none"].map((effect) => ({
              value: effect,
              label: t(EFFECT_NAMES[effect]),
            }))}
            onChange={(effect) => updateStyle({ triggerEffect: effect })}
          />
          <SwitchRow
            label={t("Pulse the likes heart")}
            checked={style.likePulse}
            disabled={readOnly}
            onToggle={() => updateStyle({ likePulse: !style.likePulse })}
          />
          {reducedMotion && (style.triggerEffect !== "none" || style.likePulse) && (
            <p className="bne-note">{t("Your computer is set to reduce motion, so this preview stays still.")}</p>
          )}
        </div>
        <div className="bne-blk">
          {tuneOpen ? (
            <div className="bne-tune" id={`${tuneId}-tune`}>
              <div className="bne-th">
                <b>{t("Fine-tune")}</b>
                <span className="bne-th-l">{t("{layout} layout", { layout: t(LAYOUT_COPY[layout].name) })}</span>
                <span className="bne-sp" />
                {!confirming && (
                  <button
                    ref={resetRef}
                    type="button"
                    className="bne-btn bne-btn--ghost bne-btn--xs"
                    title={t("Puts the Look back to the defaults, for all your games. Asks first.")}
                    disabled={readOnly}
                    onClick={() => setConfirming(true)}
                  >
                    {t("Reset look…")}
                  </button>
                )}
                <button
                  type="button"
                  className="bne-iconbtn bne-iconbtn--sm"
                  aria-label={t("Close fine-tune")}
                  aria-expanded="true"
                  aria-controls={`${tuneId}-tune`}
                  onClick={() => onTune(false)}
                >
                  <BneIcon name="up" />
                </button>
              </div>
              {confirming ? (
                <div
                  className="bne-rconfirm"
                  role="alertdialog"
                  aria-labelledby={`${tuneId}-rc-t`}
                  aria-describedby={`${tuneId}-rc-d`}
                  onKeyDown={(e) => {
                    if (e.key !== "Escape") return;
                    e.stopPropagation();
                    closeConfirm();
                  }}
                >
                  <b id={`${tuneId}-rc-t`}>{t("Reset the look for all your games?")}</b>
                  <p id={`${tuneId}-rc-d`}>
                    {t("Background, text, sizes, effects and timing go back to the defaults. Your layout stays.")}
                  </p>
                  <div className="bne-rc-btns">
                    <button
                      ref={cancelRef}
                      type="button"
                      className="bne-btn bne-btn--sec bne-btn--sm"
                      onClick={closeConfirm}
                    >
                      {t("Cancel")}
                    </button>
                    <button
                      type="button"
                      className="bne-btn bne-btn--pri bne-btn--sm"
                      onClick={() => {
                        updateStyle(resetLookStyle(style));
                        closeConfirm();
                      }}
                    >
                      {t("Reset look")}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {short && <div className="bne-ttext">{textControls}</div>}
                  <div className="bne-tgrid">
                    {TUNE_ROWS[layout].map((row) => {
                      const value = style[row.key];
                      const pct = ((value - row.min) / (row.max - row.min)) * 100;
                      const shown =
                        row.unit === "%"
                          ? t("{value}%", { value: formatValue(row, value) })
                          : t("{value} px", { value: formatValue(row, value) });
                      return (
                        <label key={row.key} className="bne-sl">
                          <span>{t(row.label)}</span>
                          <input
                            type="range"
                            min={row.min}
                            max={row.max}
                            step={row.step ?? 1}
                            value={value}
                            aria-label={t(row.label)}
                            aria-valuetext={shown}
                            disabled={readOnly}
                            style={{ "--p": `${pct}%` }}
                            onChange={(e) => updateStyle({ [row.key]: Number(e.target.value) })}
                          />
                          <output className="ql-num">{shown}</output>
                        </label>
                      );
                    })}
                  </div>
                  {vertical && <Positions style={style} onStyle={updateStyle} disabled={readOnly} />}
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="bne-tunebtn"
              aria-expanded="false"
              onClick={() => {
                onPreview(null);
                onTune(true);
              }}
            >
              <BneIcon name="sliders" />
              <b>{t("Fine-tune")}</b>
              <span>
                {vertical ? t("Sizes, gaps and positions") : short ? t("Font, sizes and gaps") : t("Sizes and gaps")}
              </span>
              <BneIcon name="down" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
