import { useState, useEffect, useId, useMemo } from "react";
import { LuckyDesignThumb } from "./LuckyDesignThumb";
import { useT, useLocale } from "@hms/i18n/react";
import { LUCKY_STYLE_BOUNDS, getLuckyTheme, LUCKY_DESIGNS, LUCKY_THEMES } from "@hms/lucky";

const DESIGN_LABELS = {
  classic: { label: "Classic wheel", hint: "A round wheel with slices sized by chance." },
  reel: { label: "Event reel", hint: "A strip of event tiles slides under a marker." },
  carousel: {
    label: "Vertical reel",
    hint: "Event rows scroll from the top of the screen to the bottom and stop in the window.",
  },
  orbit: {
    label: "Orbit",
    hint: "Events sit in a ring. A light circles them and stops; the result shows in the middle.",
  },
  spotlight: { label: "Spotlight", hint: "Cards are dealt, a frame glides between them and settles." },
  topcard: { label: "Top Card", hint: "The top card slides off the pile and flips. The quickest." },
  fan: { label: "Fan", hint: "A hand of face-down cards. A marker swings across, one card rises and flips." },
  tiles: { label: "Mystery tiles", hint: "Face-down tiles swap places, one flips, then the rest turn over." },
};
const THEME_LABELS = {
  "midnight-gold": "Midnight Gold",
  "neon-arcade": "Neon Arcade",
  "clean-glass": "Clean Glass",
};
const { holdMs: HOLD, titleMaxLength: TITLE_MAX } = LUCKY_STYLE_BOUNDS;

export function LuckySwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle ${checked ? "toggle--on" : "toggle--off"}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" style={{ left: checked ? 20 : 2 }} />
    </button>
  );
}

function TitleInput({ id, value, placeholder, onChange }) {
  const [text, setText] = useState(value);
  useEffect(() => {
    setText((current) => (current.trim() === value.trim() ? current : value));
  }, [value]);
  return (
    <input
      id={id}
      type="text"
      className="mapping-modal-select"
      value={text}
      maxLength={TITLE_MAX}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value);
      }}
    />
  );
}

export function LuckyStylePanel({ kind, style, onChange }) {
  const t = useT();
  const locale = useLocale();
  const theme = getLuckyTheme(style.theme);
  const designs = LUCKY_DESIGNS[kind];
  const designGroup = useId();
  const secondsFormat = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "unit",
        unit: "second",
        unitDisplay: "narrow",
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [locale],
  );
  const percentFormat = useMemo(
    () => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }),
    [locale],
  );
  return (
    <div className="lucky-settings">
      <fieldset className="lucky-setting-block lucky-designs">
        <legend className="lucky-setting-block__label">{t("Design")}</legend>
        <div className="lucky-designs__grid">
          {designs.map((design) => (
            <label key={design} className={`lucky-design-opt${style.design === design ? " is-on" : ""}`}>
              <input
                type="radio"
                className="lucky-design-opt__input"
                name={designGroup}
                value={design}
                checked={style.design === design}
                onChange={() => onChange({ design })}
              />
              <LuckyDesignThumb design={design} theme={theme} />
              <span className="lucky-design-opt__name">{t(DESIGN_LABELS[design].label)}</span>
            </label>
          ))}
        </div>
        <p className="lucky-field__hint">{t(DESIGN_LABELS[style.design]?.hint ?? DESIGN_LABELS.classic.hint)}</p>
      </fieldset>
      <div className="lucky-setting-block">
        <span className="lucky-setting-block__label">{t("Theme")}</span>
        <div className="lucky-swatches">
          {LUCKY_THEMES.map((id) => {
            const tokens = getLuckyTheme(id);
            return (
              <button
                key={id}
                type="button"
                className={`lucky-swatch${style.theme === id ? " lucky-swatch--active" : ""}`}
                aria-pressed={style.theme === id}
                onClick={() => onChange({ theme: id })}
              >
                <span
                  className="lucky-swatch__chip"
                  aria-hidden="true"
                  style={{
                    background: `linear-gradient(135deg, ${tokens.surface[0]} 0 45%, ${tokens.accent} 45% 72%, ${tokens.win} 72%)`,
                  }}
                />
                <span className="lucky-swatch__name">{t(THEME_LABELS[id])}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="lucky-setting">
        <div className="lucky-setting__copy">
          <span className="lucky-setting__title">{t("Accent colour")}</span>
          <span className="lucky-setting__hint">{style.accent ? style.accent.toUpperCase() : t("Theme default")}</span>
        </div>
        <div className="lucky-setting__control">
          {style.accent && (
            <button type="button" className="lucky-link-btn" onClick={() => onChange({ accent: null })}>
              {t("Reset")}
            </button>
          )}
          <input
            type="color"
            className="lucky-color"
            aria-label={t("Accent colour")}
            value={style.accent ?? theme.accent}
            onChange={(e) => onChange({ accent: e.target.value.toLowerCase() })}
          />
        </div>
      </div>
      <div className="lucky-field">
        <label className="lucky-field__label" htmlFor={`lucky-title-${kind}`}>
          {t("Title on stream")}
        </label>
        <TitleInput
          id={`lucky-title-${kind}`}
          value={style.title}
          placeholder={t("No title")}
          onChange={(title) => onChange({ title })}
        />
      </div>
      <div className="lucky-setting">
        <div className="lucky-setting__copy">
          <span className="lucky-setting__title">{t("Show who triggered")}</span>
          <span className="lucky-setting__hint">{t("The viewer's name under the result.")}</span>
        </div>
        <LuckySwitch
          checked={style.showAttribution}
          onChange={(showAttribution) => onChange({ showAttribution })}
          label={t("Show who triggered")}
        />
      </div>
      <div className="lucky-setting">
        <div className="lucky-setting__copy">
          <span className="lucky-setting__title">{t("Show chances on stream")}</span>
          <span className="lucky-setting__hint">{t("A small percent on every slice, tile or card.")}</span>
        </div>
        <LuckySwitch
          checked={style.showOdds}
          onChange={(showOdds) => onChange({ showOdds })}
          label={t("Show chances on stream")}
        />
      </div>
      <div className="lucky-field">
        <label className="lucky-field__label lucky-field__label--split" htmlFor={`lucky-hold-${kind}`}>
          {t("Result hold time")}
          <span className="lucky-field__value">{secondsFormat.format(style.holdMs / 1000)}</span>
        </label>
        <input
          id={`lucky-hold-${kind}`}
          type="range"
          className="lucky-range lucky-range--full"
          min={HOLD.min}
          max={HOLD.max}
          step={100}
          value={style.holdMs}
          onChange={(e) => onChange({ holdMs: Number(e.target.value) })}
        />
      </div>
      <div className="lucky-setting">
        <div className="lucky-setting__copy">
          <span className="lucky-setting__title">{t("Sound")}</span>
          <span className="lucky-setting__hint">{t("Soft ticks and a chime, made in the browser source.")}</span>
        </div>
        <LuckySwitch
          checked={style.sound.enabled}
          onChange={(enabled) => onChange({ sound: { ...style.sound, enabled } })}
          label={t("Sound")}
        />
      </div>
      {style.sound.enabled && (
        <div className="lucky-field">
          <label className="lucky-field__label lucky-field__label--split" htmlFor={`lucky-volume-${kind}`}>
            {t("Volume")}
            <span className="lucky-field__value">{percentFormat.format(style.sound.volume)}</span>
          </label>
          <input
            id={`lucky-volume-${kind}`}
            type="range"
            className="lucky-range lucky-range--full"
            min={0}
            max={100}
            value={Math.round(style.sound.volume * 100)}
            onChange={(e) => onChange({ sound: { ...style.sound, volume: Number(e.target.value) / 100 } })}
          />
        </div>
      )}
    </div>
  );
}
