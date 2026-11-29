import { useId, useMemo } from "react";
import { QlSelect } from "../QlSelect";
import { MwIcon } from "./MwIcons";
import {
  muteWheelStageSegments,
  isMuteWheelLuckyDesign,
  MUTE_WHEEL_DESIGNS,
  MUTE_WHEEL_THEMES,
  MUTE_WHEEL_FONTS,
  MUTE_WHEEL_LIMITS,
} from "@hms/api-contract";
import { useT } from "@hms/i18n/react";
import { getLuckyTheme } from "@hms/lucky";
import { muteWheelFontHrefs, muteWheelFontStack } from "@hms/mute-wheel";
import { MuteWheelStage } from "@hms/mute-wheel/stage";

const DESIGN_NAMES = {
  "classic-wheel": "Classic wheel",
  "time-reel": "Time reel",
  "time-stack": "Time stack",
  orbit: "Orbit",
  "card-pick": "Card pick",
  "mystery-tiles": "Mystery tiles",
  "card-fan": "Card fan",
  "prime-time": "Prime time",
  "sticker-bomb": "Sticker bomb",
  "mini-pill": "Mini pill",
};
const DESIGN_NOTES = {
  "classic-wheel": "The Lucky Wheel look: a foil-rimmed wheel lands on the pointer.",
  "time-reel": "Time tiles slide under the markers and stop on one.",
  "time-stack": "Rows of times roll up to the selector.",
  orbit: "A ring hops round the times and settles on one.",
  "card-pick": "Cards shuffle, then one lifts and flips to show the time.",
  "mystery-tiles": "A glow hops over face-down tiles, then one flips.",
  "card-fan": "A hand of cards: one is drawn and flipped.",
  "prime-time": "A game-show wheel with bulbs, a ticking flapper and a big reveal.",
  "sticker-bomb": "Cartoon stickers slide past and a stamp lands on the result.",
  "mini-pill": "One small pill with a ticker. Least space.",
};
const THEME_NAMES = {
  "midnight-gold": "Midnight Gold",
  "neon-arcade": "Neon Arcade",
  "clean-glass": "Clean Glass",
};
const FROZEN_AT = 1000000000000000;
function thumbFrame(config) {
  const segments = muteWheelStageSegments(config.muteSegments, config.style.colors.segments);
  return {
    v: 1,
    seq: 1,
    spin: {
      id: "thumb",
      action: "mute",
      segments,
      winner: Math.min(3, segments.length - 1),
      seed: 7,
      durationMs: 1000,
      elapsedMs: 600,
      viewer: null,
    },
    result: null,
    mute: { remainingMs: 45000, totalMs: 60000 },
    queued: 0,
    sound: { enabled: false, volume: 0 },
  };
}

export function MwFontLinks({ style, designs = [style.design] }) {
  const hrefs = [...new Set(designs.flatMap((design) => muteWheelFontHrefs({ ...style, design })))];
  return hrefs.map((href) => <link key={href} rel="stylesheet" href={href} precedence="default" />);
}

export function MwDesignTab({ config, onEdit, disabled }) {
  const t = useT();
  const style = config.style;
  const name = useId();
  const frame = useMemo(() => thumbFrame(config), [config]);
  const setStyle = (patch) => onEdit({ style: patch });
  const setColors = (patch) => setStyle({ colors: patch });
  const lucky = isMuteWheelLuckyDesign(style.design);
  const pill = style.design === "mini-pill";
  const theme = getLuckyTheme(style.theme);
  return (
    <fieldset className="qmu-tabbody" disabled={disabled}>
      <MwFontLinks style={style} designs={MUTE_WHEEL_DESIGNS} />
      <div className="qmu-sec">
        <div className="qmu-sec-h">
          <h3>{t("Design")}</h3>
          <span>{t(DESIGN_NOTES[style.design])}</span>
        </div>
        <div className="qmu-gal" role="radiogroup" aria-label={t("Design")}>
          {MUTE_WHEEL_DESIGNS.map((design) => {
            const on = style.design === design;
            return (
              <label key={design} className={`qmu-tile${on ? " is-on" : ""}`}>
                <input
                  type="radio"
                  className="qmu-rin"
                  name={name}
                  checked={on}
                  onChange={() => setStyle({ design })}
                />
                <span className="qmu-thumb" aria-hidden="true">
                  <MuteWheelStage
                    style={{ ...style, design }}
                    frame={frame}
                    receivedAt={FROZEN_AT}
                    mode="preview"
                    silent
                    className="qmu-thumb-stage"
                  />
                </span>
                <span className="qmu-tile-n">
                  {t(DESIGN_NAMES[design])}
                  {on && <MwIcon name="check" />}
                </span>
              </label>
            );
          })}
        </div>
        <p className="qmu-hint">{t("After a spin lands, only the time box stays on stream.")}</p>
      </div>
      {lucky && (
        <div className="qmu-sec">
          <div className="qmu-sec-h">
            <h3>{t("Theme")}</h3>
            <span>{t("The same themes as your Lucky widgets.")}</span>
          </div>
          <div className="qmu-themes" role="radiogroup" aria-label={t("Theme")}>
            {MUTE_WHEEL_THEMES.map((id) => {
              const tokens = getLuckyTheme(id);
              const on = style.theme === id;
              return (
                <label key={id} className={`qmu-theme${on ? " is-on" : ""}`}>
                  <input
                    type="radio"
                    className="qmu-rin"
                    name={`${name}-theme`}
                    checked={on}
                    onChange={() => setStyle({ theme: id })}
                  />
                  <span
                    className="qmu-theme-chip"
                    aria-hidden="true"
                    style={{
                      background: `linear-gradient(135deg, ${tokens.surface[0]} 0 45%, ${tokens.accent} 45% 72%, ${tokens.win} 72%)`,
                    }}
                  />
                  <span className="qmu-theme-n">{t(THEME_NAMES[id])}</span>
                </label>
              );
            })}
          </div>
          <div className="qmu-row2">
            <span className="qmu-lab">{t("Accent colour")}</span>
            <span className="qmu-accent">
              <span className="qmu-hint">
                {style.themeAccent ? style.themeAccent.toUpperCase() : t("Theme default")}
              </span>
              {style.themeAccent && (
                <button type="button" className="qmu-linkbtn" onClick={() => setStyle({ themeAccent: null })}>
                  {t("Reset")}
                </button>
              )}
              <span className="qmu-sw qmu-sw--sm" style={{ background: style.themeAccent ?? theme.accent }}>
                <input
                  type="color"
                  value={style.themeAccent ?? theme.accent}
                  aria-label={t("Accent colour")}
                  onChange={(e) => setStyle({ themeAccent: e.target.value.toLowerCase() })}
                />
              </span>
            </span>
          </div>
        </div>
      )}
      {!lucky && (
        <div className="qmu-sec">
          <div className="qmu-sec-h">
            <h3>{t("Colours")}</h3>
            <span>{t("Match your stream's theme.")}</span>
          </div>
          {pill ? (
            <>
              <div className="qmu-colors">
                <ColorField
                  label={t("Accent")}
                  value={style.colors.accent}
                  onChange={(accent) => setColors({ accent })}
                />
                <ColorField label={t("Panel")} value={style.colors.panel} onChange={(panel) => setColors({ panel })} />
                <ColorField label={t("Text")} value={style.colors.text} onChange={(text) => setColors({ text })} />
              </div>
              <RangeField
                label={t("Panel")}
                value={Math.round(style.panelOpacity * 100)}
                min={0}
                max={100}
                step={5}
                shown={style.panelOpacity === 0 ? t("None") : `${Math.round(style.panelOpacity * 100)}%`}
                onChange={(v) => setStyle({ panelOpacity: v / 100 })}
              />
            </>
          ) : (
            <>
              <Palette
                label={t("Mute wheel segments")}
                colors={style.colors.segments}
                onChange={(segments) => setColors({ segments })}
              />
              <Palette
                label={t("Demute wheel segments")}
                colors={style.colors.demuteSegments}
                onChange={(demuteSegments) => setColors({ demuteSegments })}
              />
            </>
          )}
        </div>
      )}
      <div className="qmu-sec">
        <div className="qmu-sec-h">
          <h3>{t("Text and size")}</h3>
        </div>
        {pill && (
          <>
            <div className="qmu-row2">
              <span className="qmu-lab">{t("Font")}</span>
              <QlSelect
                value={style.font}
                onChange={(font) => setStyle({ font })}
                options={MUTE_WHEEL_FONTS.map((font) => ({ value: font, label: font }))}
                label={t("Font")}
                className="qmu-sel"
                align="right"
                disabled={disabled}
              />
            </div>
            <p className="qmu-fontsample" style={{ fontFamily: muteWheelFontStack(style.font) }}>
              {style.text.mutedLabel}
              {" 1:30"}
            </p>
          </>
        )}
        <RangeField
          label={t("Size")}
          value={Math.round(style.scale * 100)}
          min={MUTE_WHEEL_LIMITS.scale.min * 100}
          max={MUTE_WHEEL_LIMITS.scale.max * 100}
          step={5}
          shown={`${Math.round(style.scale * 100)}%`}
          onChange={(v) => setStyle({ scale: v / 100 })}
        />
        {pill && (
          <div className="qmu-row2">
            <span className="qmu-lab">{t("Corners")}</span>
            <div className="qmu-seg" role="radiogroup" aria-label={t("Corners")}>
              {["soft", "sharp"].map((corners) => (
                <label key={corners} className={`qmu-seg-o${style.corners === corners ? " is-on" : ""}`}>
                  <input
                    type="radio"
                    className="qmu-rin"
                    name={`${name}-corners`}
                    checked={style.corners === corners}
                    onChange={() => setStyle({ corners })}
                  />
                  {corners === "soft" ? t("Rounded") : t("Square")}
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="qmu-sec">
        <div className="qmu-sec-h">
          <h3>{t("Words on stream")}</h3>
          <span>{t("Shown to viewers exactly as you write them.")}</span>
        </div>
        <WordField
          label={t("Mute wheel title")}
          value={style.text.muteTitle}
          onChange={(muteTitle) => setStyle({ text: { muteTitle } })}
        />
        <WordField
          label={t("Demute wheel title")}
          value={style.text.demuteTitle}
          onChange={(demuteTitle) => setStyle({ text: { demuteTitle } })}
        />
        <WordField
          label={t("Next to the timer")}
          value={style.text.mutedLabel}
          onChange={(mutedLabel) => setStyle({ text: { mutedLabel } })}
        />
        <WordField
          label={t("When the mute ends")}
          value={style.text.unmutedLabel}
          onChange={(unmutedLabel) => setStyle({ text: { unmutedLabel } })}
        />
        <WordField
          label={t("A 0 second segment")}
          value={style.text.nothingLabel}
          onChange={(nothingLabel) => setStyle({ text: { nothingLabel } })}
        />
        <SwitchRow
          label={t("Show who spun it")}
          hint={t("The viewer's name under the title.")}
          on={style.showViewer}
          onChange={(showViewer) => setStyle({ showViewer })}
        />
      </div>
    </fieldset>
  );
}

function ColorField({ label, value, onChange }) {
  return (
    <label className="qmu-color">
      <span className="qmu-sw" style={{ background: value }}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      </span>
      <span className="qmu-color-l">{label}</span>
      <span className="qmu-color-v ql-num">{value.toUpperCase()}</span>
    </label>
  );
}
function Palette({ label, colors, onChange }) {
  const t = useT();
  return (
    <div className="qmu-pal">
      <span className="qmu-lab">{label}</span>
      <div className="qmu-pal-row">
        {colors.map((color, i) => (
          <span key={`${i}-${color}`} className="qmu-sw qmu-sw--sm" style={{ background: color }}>
            <input
              type="color"
              value={color}
              aria-label={t("{name} colour {n}", { name: label, n: i + 1 })}
              onChange={(e) => onChange(colors.map((c, j) => (j === i ? e.target.value : c)))}
            />
          </span>
        ))}
        {colors.length < MUTE_WHEEL_LIMITS.segments.max && (
          <button
            type="button"
            className="qmu-sw qmu-sw--sm qmu-sw--add"
            aria-label={t("Add a colour")}
            onClick={() => onChange([...colors, colors[colors.length - 1] ?? "#64748b"])}
          >
            <MwIcon name="plus" />
          </button>
        )}
        {colors.length > 1 && (
          <button
            type="button"
            className="qmu-sw qmu-sw--sm qmu-sw--add"
            aria-label={t("Remove the last colour")}
            onClick={() => onChange(colors.slice(0, -1))}
          >
            <MwIcon name="x" />
          </button>
        )}
      </div>
    </div>
  );
}

export function RangeField({ label, value, min, max, step, shown, onChange, hint }) {
  return (
    <label className="qmu-range">
      <span className="qmu-range-h">
        <span className="qmu-lab">{label}</span>
        <span className="qmu-range-v ql-num">{shown}</span>
      </span>
      {hint && <span className="qmu-hint">{hint}</span>}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--qmu-fill": `${((value - min) / Math.max(1, max - min)) * 100}%` }}
      />
    </label>
  );
}

function WordField({ label, value, onChange }) {
  return (
    <label className="qmu-word">
      <span className="qmu-lab">{label}</span>
      <input
        className="qmu-input"
        value={value}
        maxLength={MUTE_WHEEL_LIMITS.text}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function SwitchRow({ label, hint, on, onChange, disabled }) {
  return (
    <div className="qmu-swrow">
      <span className="qmu-swrow-tx">
        <span className="qmu-lab">{label}</span>
        {hint && <span className="qmu-hint">{hint}</span>}
      </span>
      <button
        type="button"
        className="qmu-tg"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!on)}
      />
    </div>
  );
}
