import { CommandConfigFields } from "./CommandConfigFields";
import { FOLLOWER_ALERT_FONTS, getFontLabel } from "./follower-alert-styles";
import { Field } from "./launcher/entry/fields";
import { CELEBRATE_OPTIONS, CELEBRATE_HINTS } from "./likes-goal-celebrate";
import { Section, COLOR_SWATCH, BG_KIND_LABEL_KEYS } from "./overlay-fields";
import { useT } from "@hms/i18n/react";

const COLOR_FIELDS = [
  ["Fill", "fillColor"],
  ["Track", "trackColor"],
  ["Text", "textColor"],
];

export function LikesGoalForm({ draft, onChange, disabled = false, activeGameId = null, onCelebratePreview }) {
  const t = useT();
  const update = (key, value) => {
    onChange({ ...draft, [key]: value });
  };
  const handleBackgroundKind = (kind) => {
    if (kind === "solid") {
      const existing = draft.background.kind === "solid" ? draft.background.color : "#000000";
      update("background", { kind: "solid", color: existing });
    } else {
      update("background", { kind });
    }
  };
  const toggleTrigger = () => {
    const next = !draft.trigger.enabled;
    update("trigger", {
      ...draft.trigger,
      enabled: next,
      gameId: next ? (draft.trigger.gameId ?? activeGameId) : draft.trigger.gameId,
    });
  };
  const setDisplay = (mode) => {
    onChange({ ...draft, showNumbers: mode === "numbers", showPercent: mode === "percent" });
  };
  const radiusMax = Math.max(1, Math.round(draft.barHeight / 2));
  const radiusValue = Math.min(draft.cornerRadius, radiusMax);
  const radiusLabel = draft.cornerRadius >= radiusMax ? t("Pill") : `${radiusValue}px`;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Section title={t("Label")} icon="🏷️" accent="blue">
        <Field label={t("Text")} wide>
          <input
            type="text"
            className="input"
            value={draft.label}
            maxLength={200}
            onChange={(e) => update("label", e.target.value)}
            placeholder="{current} / {target} likes"
            disabled={disabled}
          />
          <span style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 4 }}>
            {t("Use {current}, {target}, {percent}.")}
          </span>
        </Field>
        <Field label={t("Position")}>
          <select
            className="input"
            value={draft.labelPosition}
            disabled={disabled}
            onChange={(e) => update("labelPosition", e.target.value)}
          >
            <option value="above">{t("Above bar")}</option>
            <option value="on">{t("On bar")}</option>
            <option value="below">{t("Below bar")}</option>
          </select>
        </Field>
        <Field label={t("Align")}>
          <select
            className="input"
            value={draft.labelAlign}
            disabled={disabled}
            onChange={(e) => update("labelAlign", e.target.value)}
          >
            <option value="left">{t("Left")}</option>
            <option value="center">{t("Center")}</option>
            <option value="right">{t("Right")}</option>
          </select>
        </Field>
      </Section>
      <Section title={t("Goal")} icon="🎯" accent="orange">
        <Field label={t("First goal (likes)")}>
          <input
            type="number"
            min={1}
            className="input"
            value={draft.baseTarget}
            disabled={disabled}
            onChange={(e) => update("baseTarget", Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
          />
        </Field>
        <Field label={t("Increment")}>
          <select
            className="input"
            value={draft.incrementMode}
            disabled={disabled}
            onChange={(e) => update("incrementMode", e.target.value)}
          >
            <option value="add">{t("Add a fixed amount each time")}</option>
            <option value="double">{t("Double each time")}</option>
          </select>
        </Field>
        {draft.incrementMode === "add" && (
          <Field label={t("Increment amount (likes)")}>
            <input
              type="number"
              min={1}
              className="input"
              value={draft.incrementValue}
              disabled={disabled}
              onChange={(e) => update("incrementValue", Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
            />
          </Field>
        )}
      </Section>
      <Section title={t("Bar style")} icon="🎨" accent="pink" defaultOpen={false}>
        <Field label={t("Width — {px}px", { px: draft.barWidth })}>
          <input
            type="range"
            min={40}
            max={1080}
            value={draft.barWidth}
            onChange={(e) => update("barWidth", Number(e.target.value))}
            disabled={disabled}
            style={{ accentColor: "var(--accent)" }}
          />
        </Field>
        <Field label={t("Height — {px}px", { px: draft.barHeight })}>
          <input
            type="range"
            min={8}
            max={400}
            value={draft.barHeight}
            onChange={(e) => update("barHeight", Number(e.target.value))}
            disabled={disabled}
            style={{ accentColor: "var(--accent)" }}
          />
        </Field>
        <Field label={t("Corner radius — {value}", { value: radiusLabel })}>
          <input
            type="range"
            min={0}
            max={radiusMax}
            value={radiusValue}
            onChange={(e) => {
              const v = Number(e.target.value);
              update("cornerRadius", v >= radiusMax ? 9999 : v);
            }}
            disabled={disabled}
            style={{ accentColor: "var(--accent)" }}
          />
          <span style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 4 }}>
            {t("0 = square · max = pill.")}
          </span>
        </Field>
        <Field
          label={t("Border — {value}", {
            value: draft.borderWidth === 0 ? t("none") : `${draft.borderWidth}px`,
          })}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <input
              type="range"
              min={0}
              max={20}
              value={draft.borderWidth}
              onChange={(e) => update("borderWidth", Number(e.target.value))}
              disabled={disabled}
              style={{ accentColor: "var(--accent)", flex: 1 }}
            />
            <input
              type="color"
              value={draft.borderColor}
              onChange={(e) => update("borderColor", e.target.value)}
              disabled={disabled || draft.borderWidth === 0}
              style={COLOR_SWATCH}
              title={t("Border color")}
            />
          </div>
        </Field>
        <Field label={t("Colors")} wide>
          <div className="lg-color-row">
            {COLOR_FIELDS.map(([labelKey, key]) => (
              <label key={key} className="lg-color-tile">
                <input
                  type="color"
                  value={draft[key]}
                  onChange={(e) => update(key, e.target.value)}
                  disabled={disabled}
                  style={COLOR_SWATCH}
                />
                <span>{t(labelKey)}</span>
              </label>
            ))}
          </div>
        </Field>
        <Field label={t("Font")}>
          <select
            className="input"
            value={draft.fontFamily}
            onChange={(e) => update("fontFamily", e.target.value)}
            disabled={disabled}
          >
            {FOLLOWER_ALERT_FONTS.map((font) => (
              <option key={font.key} value={font.key} style={{ fontFamily: font.css }}>
                {getFontLabel(font, t)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("Font size — {px}px", { px: draft.fontSize })}>
          <input
            type="range"
            min={12}
            max={120}
            value={draft.fontSize}
            onChange={(e) => update("fontSize", Number(e.target.value))}
            disabled={disabled}
            style={{ accentColor: "var(--accent)" }}
          />
        </Field>
        <Field label={t("Bold")}>
          <label
            style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-secondary)" }}
          >
            <input
              type="checkbox"
              checked={draft.bold}
              onChange={(e) => update("bold", e.target.checked)}
              disabled={disabled}
            />
            {t("Bold label text")}
          </label>
        </Field>
        <Field label={t("Background")} wide>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 6 }}>
              {["gradient", "solid", "transparent"].map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className={`btn btn--small ${draft.background.kind === kind ? "btn--primary" : "btn--secondary"}`}
                  onClick={() => handleBackgroundKind(kind)}
                  disabled={disabled}
                  style={{ flex: 1, textTransform: "capitalize" }}
                >
                  {t(BG_KIND_LABEL_KEYS[kind])}
                </button>
              ))}
            </div>
            {draft.background.kind === "solid" && (
              <label className="lg-color-tile" style={{ alignSelf: "flex-start" }}>
                <input
                  type="color"
                  value={draft.background.color}
                  onChange={(e) => update("background", { kind: "solid", color: e.target.value })}
                  disabled={disabled}
                  style={COLOR_SWATCH}
                />
                <span style={{ fontFamily: "monospace" }}>{draft.background.color}</span>
              </label>
            )}
          </div>
        </Field>
        <Field label={t("Display")} wide>
          <div style={{ display: "flex", gap: 6 }}>
            {["numbers", "percent"].map((mode) => {
              const selected = (draft.showPercent && !draft.showNumbers ? "percent" : "numbers") === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  className={`btn btn--small ${selected ? "btn--primary" : "btn--secondary"}`}
                  onClick={() => setDisplay(mode)}
                  disabled={disabled}
                  style={{ flex: 1, textTransform: "capitalize" }}
                >
                  {t(mode === "numbers" ? "Numbers" : "Percent")}
                </button>
              );
            })}
          </div>
          <span style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 4 }}>
            {t("Numbers shows your label text; Percent shows the goal % filled.")}
          </span>
        </Field>
      </Section>
      <Section title={t("Celebrate")} icon="🎉" accent="green" columns="single" defaultOpen={false}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            className={`toggle ${draft.celebrateOnGoal ? "toggle--on" : "toggle--off"}`}
            onClick={() => update("celebrateOnGoal", !draft.celebrateOnGoal)}
            disabled={disabled}
            aria-pressed={draft.celebrateOnGoal}
            aria-label={t("Play an animation when a goal is hit")}
          >
            <span className="toggle-knob" style={{ left: draft.celebrateOnGoal ? 20 : 2 }} />
          </button>
          <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {t("Play an animation when a goal is hit?")}
          </span>
        </div>
        {draft.celebrateOnGoal && (
          <>
            <div className="lg-style-grid">
              {CELEBRATE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`btn btn--small ${draft.celebrateStyle === opt.value ? "btn--primary" : "btn--secondary"}`}
                  onClick={() => {
                    update("celebrateStyle", opt.value);
                    onCelebratePreview?.();
                  }}
                  disabled={disabled}
                >
                  {t(opt.label)}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
              {t("Fires once when the bar fills a goal — {hint}. Use Play celebrate to preview.", {
                hint: t(CELEBRATE_HINTS[draft.celebrateStyle]),
              })}
            </span>
          </>
        )}
      </Section>
      <Section title={t("Trigger")} icon="⚡" accent="purple" columns="single" defaultOpen={false}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            className={`toggle ${draft.trigger.enabled ? "toggle--on" : "toggle--off"}`}
            onClick={toggleTrigger}
            disabled={disabled}
            aria-pressed={draft.trigger.enabled}
            aria-label={t("Run a game event when this goal is hit")}
          >
            <span className="toggle-knob" style={{ left: draft.trigger.enabled ? 20 : 2 }} />
          </button>
          <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {t("Run a game event when this goal is hit?")}
          </span>
        </div>
        {draft.trigger.enabled && (
          <CommandConfigFields
            value={{
              gameId: draft.trigger.gameId ?? activeGameId,
              commandId: draft.trigger.commandId,
              commandParams: draft.trigger.commandParams,
              recurrence: draft.trigger.recurrence,
              delayMs: draft.trigger.delayMs,
              keyboardKeys: draft.trigger.keyboardKeys,
              keyboardDurationMs: draft.trigger.keyboardDurationMs,
            }}
            onChange={(v) => update("trigger", { ...draft.trigger, ...v })}
            gameOptions="library"
            activeGameId={activeGameId}
            showGamePicker
            showRecurrenceDelay
            disabled={disabled}
          />
        )}
      </Section>
    </div>
  );
}
