import { useState, useEffect } from "react";
import { LuckySwitch } from "./LuckyStylePanel";
import { useT } from "@hms/i18n/react";
import { LUCKY_PLAY_CONFIG_BOUNDS } from "@hms/lucky";

const B = LUCKY_PLAY_CONFIG_BOUNDS;
function clampInt(raw, min, max) {
  if (!Number.isFinite(raw)) return min;
  return Math.max(min, Math.min(max, Math.round(raw)));
}
function BoundedNumber({ id, value, min, max, step = 1, onCommit }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const parsed = Number.parseFloat(text);
    const next = Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : value;
    setText(String(next));
    if (next !== value) onCommit(next);
  };
  return (
    <input
      id={id}
      type="number"
      className="lucky-weight-input lucky-weight-input--wide"
      min={min}
      max={max}
      step={step}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
      }}
    />
  );
}

export function LuckyBehaviourPanel({ config, onChange }) {
  const t = useT();
  return (
    <div className="lucky-settings">
      <div className="lucky-setting">
        <div className="lucky-setting__copy">
          <label className="lucky-setting__title" htmlFor="lucky-max-queue">
            {t("Max queue")}
          </label>
          <span className="lucky-setting__hint">
            {t("Plays that can wait their turn ({min} to {max}).", { min: B.maxQueue.min, max: B.maxQueue.max })}
          </span>
        </div>
        <BoundedNumber
          id="lucky-max-queue"
          value={config.maxQueue}
          min={B.maxQueue.min}
          max={B.maxQueue.max}
          onCommit={(value) => onChange({ maxQueue: clampInt(value, B.maxQueue.min, B.maxQueue.max) })}
        />
      </div>
      <div className="lucky-setting-block">
        <span className="lucky-setting-block__label">{t("When the queue is full")}</span>
        <div className="lucky-tabs" role="tablist" aria-label={t("When the queue is full")}>
          <button
            type="button"
            role="tab"
            aria-selected={config.overflow === "instant"}
            className={`lucky-tab${config.overflow === "instant" ? " lucky-tab--active" : ""}`}
            onClick={() => onChange({ overflow: "instant" })}
          >
            {t("Fire instantly")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={config.overflow === "drop"}
            className={`lucky-tab${config.overflow === "drop" ? " lucky-tab--active" : ""}`}
            onClick={() => onChange({ overflow: "drop" })}
          >
            {t("Drop")}
          </button>
        </div>
        <p className="lucky-field__hint">
          {config.overflow === "instant"
            ? t("Extra gift plays fire their event without the animation. Follows, shares and likes are dropped.")
            : t("Extra plays are dropped and logged.")}
        </p>
      </div>
      {config.overflow === "instant" && (
        <div className="lucky-setting">
          <div className="lucky-setting__copy">
            <label className="lucky-setting__title" htmlFor="lucky-max-backlog">
              {t("Max instant backlog")}
            </label>
            <span className="lucky-setting__hint">
              {t("Instant fires waiting at once ({min} to {max}).", {
                min: B.maxInstantBacklog.min,
                max: B.maxInstantBacklog.max,
              })}
            </span>
          </div>
          <BoundedNumber
            id="lucky-max-backlog"
            value={config.maxInstantBacklog}
            min={B.maxInstantBacklog.min}
            max={B.maxInstantBacklog.max}
            onCommit={(value) =>
              onChange({ maxInstantBacklog: clampInt(value, B.maxInstantBacklog.min, B.maxInstantBacklog.max) })
            }
          />
        </div>
      )}
      <div className="lucky-setting">
        <div className="lucky-setting__copy">
          <label className="lucky-setting__title" htmlFor="lucky-gap">
            {t("Gap between plays")}
          </label>
          <span className="lucky-setting__hint">
            {t("Seconds, {min} to {max}.", { min: B.gapMs.min / 1000, max: B.gapMs.max / 1000 })}
          </span>
        </div>
        <BoundedNumber
          id="lucky-gap"
          value={config.gapMs / 1000}
          min={B.gapMs.min / 1000}
          max={B.gapMs.max / 1000}
          step={0.1}
          onCommit={(seconds) => onChange({ gapMs: clampInt(seconds * 1000, B.gapMs.min, B.gapMs.max) })}
        />
      </div>
      <div className="lucky-setting-block">
        <span className="lucky-setting-block__label">{t("Fire the event")}</span>
        <div className="lucky-tabs" role="tablist" aria-label={t("Fire the event")}>
          <button
            type="button"
            role="tab"
            aria-selected={config.fireOn === "land"}
            className={`lucky-tab${config.fireOn === "land" ? " lucky-tab--active" : ""}`}
            onClick={() => onChange({ fireOn: "land" })}
          >
            {t("When it lands")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={config.fireOn === "start"}
            className={`lucky-tab${config.fireOn === "start" ? " lucky-tab--active" : ""}`}
            onClick={() => onChange({ fireOn: "start" })}
          >
            {t("Immediately")}
          </button>
        </div>
      </div>
      <div className="lucky-setting">
        <div className="lucky-setting__copy">
          <span className="lucky-setting__title">{t("Fast mode")}</span>
          <span className="lucky-setting__hint">{t("Speeds plays up when the queue gets long.")}</span>
        </div>
        <LuckySwitch checked={config.fastMode} onChange={(fastMode) => onChange({ fastMode })} label={t("Fast mode")} />
      </div>
    </div>
  );
}
