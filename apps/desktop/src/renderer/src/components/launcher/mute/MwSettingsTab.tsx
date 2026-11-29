import { useId } from "react";
import { RangeField, SwitchRow } from "./MwDesignTab";
import { MUTE_WHEEL_LIMITS, MUTE_WHEEL_STACKING, formatMuteSeconds } from "@hms/api-contract";
import { useT } from "@hms/i18n/react";

const STACKING_NAMES = {
  add: "Add time",
  longest: "Keep the longest",
  replace: "Restart the timer",
};
const STACKING_NOTES = {
  add: "A new result is added to the time left.",
  longest: "The timer keeps whichever is longer.",
  replace: "The timer starts again at the new result.",
};

export function MwSettingsTab({ config, onEdit, disabled }) {
  const t = useT();
  const name = useId();
  const play = config.play;
  const L = MUTE_WHEEL_LIMITS;
  const set = (patch) => onEdit({ play: patch });
  return (
    <fieldset className="qmu-tabbody" disabled={disabled}>
      <div className="qmu-sec">
        <div className="qmu-sec-h">
          <h3>{t("Spins")}</h3>
        </div>
        <RangeField
          label={t("Spin length")}
          value={play.spinMs}
          min={L.spinMs.min}
          max={L.spinMs.max}
          step={500}
          shown={`${(play.spinMs / 1000).toFixed(1)}s`}
          onChange={(spinMs) => set({ spinMs })}
        />
        <RangeField
          label={t("Pause between spins")}
          hint={t("So each result can be read before the next spin.")}
          value={play.gapMs}
          min={L.gapMs.min}
          max={L.gapMs.max}
          step={250}
          shown={`${(play.gapMs / 1000).toFixed(1)}s`}
          onChange={(gapMs) => set({ gapMs })}
        />
        <RangeField
          label={t("Most spins waiting")}
          hint={t("Past this, new spins are skipped until the queue moves.")}
          value={play.queueMax}
          min={L.queueMax.min}
          max={L.queueMax.max}
          step={1}
          shown={String(play.queueMax)}
          onChange={(queueMax) => set({ queueMax })}
        />
      </div>
      <div className="qmu-sec">
        <div className="qmu-sec-h">
          <h3>{t("When you're already muted")}</h3>
        </div>
        <div className="qmu-acts" role="radiogroup" aria-label={t("When you're already muted")}>
          {MUTE_WHEEL_STACKING.map((value) => (
            <label key={value} className={`qmu-actcard${play.stacking === value ? " is-on" : ""}`}>
              <input
                type="radio"
                className="qmu-rin"
                name={name}
                checked={play.stacking === value}
                onChange={() => set({ stacking: value })}
              />
              <span className="qmu-actcard-n">{t(STACKING_NAMES[value])}</span>
              <span className="qmu-hint">{t(STACKING_NOTES[value])}</span>
            </label>
          ))}
        </div>
        <RangeField
          label={t("Longest mute")}
          hint={t("The timer never goes past this.")}
          value={play.maxMuteSeconds}
          min={L.maxMuteSeconds.min}
          max={L.maxMuteSeconds.max}
          step={10}
          shown={formatMuteSeconds(play.maxMuteSeconds)}
          onChange={(maxMuteSeconds) => set({ maxMuteSeconds })}
        />
      </div>
      <div className="qmu-sec">
        <div className="qmu-sec-h">
          <h3>{t("Sound")}</h3>
        </div>
        <SwitchRow
          label={t("Spin sounds")}
          hint={t("Soft ticks and a chime, played by the browser source.")}
          on={play.sound.enabled}
          onChange={(enabled) => set({ sound: { enabled } })}
          disabled={disabled}
        />
        <RangeField
          label={t("Volume")}
          value={Math.round(play.sound.volume * 100)}
          min={0}
          max={100}
          step={5}
          shown={`${Math.round(play.sound.volume * 100)}%`}
          onChange={(v) => set({ sound: { volume: v / 100 } })}
        />
      </div>
    </fieldset>
  );
}
