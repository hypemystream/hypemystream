import { useState, Suspense } from "react";
import { CommandConfigFields } from "../CommandConfigFields";
import { isSensitiveCommand } from "../launcher/overlays/EventPicker";
import { LuckyModalFrame, LuckyModalError, LuckyModalButton } from "./LuckyModalFrame";
import { LuckyNumberInput } from "./LuckyNumberInput";
import { resolveEntryCommand, newLuckyEntryId } from "./lucky-helpers";
import { useT, useTCatalog } from "@hms/i18n/react";
import {
  LUCKY_ENTRY_BOUNDS,
  fitWheelLabel,
  fitReelLabel,
  fitCarouselLabel,
  fitOrbitLabel,
  fitCardLabel,
  createLuckyChallengeEntry,
} from "@hms/lucky";

const B = LUCKY_ENTRY_BOUNDS;
function clampInt(raw, min, max) {
  if (!Number.isFinite(raw)) return min;
  return Math.max(min, Math.min(max, Math.round(raw)));
}
function stageLabelFit(design, label, fraction) {
  if (design === "classic") return fitWheelLabel(label, (fraction ?? 0.25) * 360);
  if (design === "reel") return fitReelLabel(label);
  if (design === "carousel") return fitCarouselLabel(label, false);
  if (design === "orbit") return fitOrbitLabel(label, 12);
  return fitCardLabel(label, design);
}

export function LuckyEntryModal(props) {
  const { mode } = props;
  if (mode.type === "new-challenge" || mode.entry.type === "challenge") {
    return <ChallengeForm {...props} entry={mode.type === "edit" ? mode.entry : null} />;
  }
  return <CommandForm {...props} entry={mode.entry} />;
}

function ModalFrame({ title, wide, icon, onClose, footer, children }) {
  return (
    <LuckyModalFrame
      title={title}
      legacyClassName={`mapping-modal lucky-modal${wide ? " mapping-modal--command-config lucky-modal--wide" : ""}`}
      size={wide ? "l" : "m"}
      icon={icon}
      sheetClassName={wide ? "lkq-sheet--entry" : "lkq-sheet--challenge"}
      onClose={onClose}
      footer={footer}
    >
      {children}
    </LuckyModalFrame>
  );
}
function WeightField({ value, onChange }) {
  const t = useT();
  return (
    <div className="lucky-field">
      <label className="lucky-field__label" htmlFor="lucky-entry-weight">
        {t("Weight")}
      </label>
      <div className="lucky-field__row">
        <input
          type="range"
          className="lucky-range"
          min={B.weight.min}
          max={B.weight.max}
          value={value}
          aria-label={t("Weight")}
          onChange={(e) => onChange(clampInt(Number(e.target.value), B.weight.min, B.weight.max))}
        />
        <LuckyNumberInput
          id="lucky-entry-weight"
          className="lucky-weight-input"
          min={B.weight.min}
          max={B.weight.max}
          value={value}
          onChange={onChange}
        />
      </div>
      <p className="lucky-field__hint">{t("0 to 100. Higher means likelier. 0 leaves it out.")}</p>
    </div>
  );
}
function CommandForm({ entry, gameId, commands, index, design, fraction, isRoblox, onSave, onClose }) {
  const t = useT();
  const tCatalog = useTCatalog();
  const original = resolveEntryCommand(entry, index);
  const [commandId, setCommandId] = useState(original?.id ?? entry.commandId);
  const [params, setParams] = useState(entry.commandParams);
  const [label, setLabel] = useState(entry.label ?? "");
  const [weight, setWeight] = useState(entry.weight);
  const [recurrence, setRecurrence] = useState(entry.recurrence);
  const [delaySeconds, setDelaySeconds] = useState(entry.delayMs / 1000);
  const [error, setError] = useState(null);
  const [confirmSensitive, setConfirmSensitive] = useState(false);
  const command = commands.find((c) => c.id === commandId && c.enabled) ?? null;
  const sensitive = command ? isSensitiveCommand(command) : false;
  const changedToSensitive = sensitive && command?.code !== entry.commandCode;
  const shownLabel = label.trim() || (command ? (command.name ? tCatalog(command.name) : command.code) : "");
  const fit = shownLabel ? stageLabelFit(design, shownLabel, fraction) : null;
  const save = () => {
    if (!command) {
      setError(t("Choose an event first."));
      return;
    }
    if (changedToSensitive && !confirmSensitive) {
      setConfirmSensitive(true);
      return;
    }
    onSave({
      ...entry,
      commandId: command.id,
      commandCode: command.code,
      commandParams: params,
      label: label.trim() ? label.trim().slice(0, B.labelMaxLength) : null,
      weight: clampInt(weight, B.weight.min, B.weight.max),
      recurrence: clampInt(recurrence, B.recurrence.min, B.recurrence.max),
      delayMs: clampInt(delaySeconds * 1000, B.delayMs.min, B.delayMs.max),
    });
  };
  return (
    <ModalFrame
      title={t("Edit event")}
      wide
      icon="edit"
      onClose={onClose}
      footer={
        confirmSensitive ? (
          <>
            <LuckyModalError>{t("This is a harsh event. Keep it on the list?")}</LuckyModalError>
            <LuckyModalButton variant="cancel" onClick={() => setConfirmSensitive(false)}>
              {t("Back")}
            </LuckyModalButton>
            <LuckyModalButton variant="save" onClick={save}>
              {t("Add anyway")}
            </LuckyModalButton>
          </>
        ) : (
          <>
            {error && <LuckyModalError>{error}</LuckyModalError>}
            <LuckyModalButton variant="cancel" onClick={onClose}>
              {t("Cancel")}
            </LuckyModalButton>
            <LuckyModalButton variant="save" onClick={save}>
              {t("Done")}
            </LuckyModalButton>
          </>
        )
      }
    >
      <div className="mapping-modal-body mapping-modal-body--columns">
        <div className="mapping-modal-column lucky-modal-command">
          <Suspense fallback={<div className="lucky-empty-note">{t("Loading…")}</div>}>
            <CommandConfigFields
              key={entry.id}
              value={{ gameId, commandId, commandParams: params, recurrence: 1, delayMs: 0 }}
              onChange={(next) => {
                setCommandId(next.commandId);
                setParams(next.commandParams);
                setError(null);
              }}
              gameOptions="active-only"
              showGamePicker={false}
              showRecurrenceDelay={false}
              collapsibleBrowser
            />
          </Suspense>
        </div>
        <div className="mapping-modal-column lucky-modal-side">
          <div className="lucky-field">
            <label className="lucky-field__label" htmlFor="lucky-entry-label">
              {t("Name on stream")}
            </label>
            <input
              id="lucky-entry-label"
              type="text"
              className="mapping-modal-select"
              value={label}
              maxLength={B.labelMaxLength}
              placeholder={command ? (command.name ? tCatalog(command.name) : command.code) : ""}
              onChange={(e) => setLabel(e.target.value)}
            />
            {fit && (
              <p className="lucky-field__hint">
                {fit.hidden
                  ? t("Hidden on this slice: it is too small for a label.")
                  : t("On stream: {label}", { label: fit.text })}
              </p>
            )}
          </div>
          <WeightField value={weight} onChange={setWeight} />
          {!isRoblox && (
            <div className="lucky-field">
              <label className="lucky-field__label" htmlFor="lucky-entry-repeat">
                {t("Repeat")}
              </label>
              <div className="lucky-field__row">
                <LuckyNumberInput
                  id="lucky-entry-repeat"
                  className="lucky-weight-input"
                  min={B.recurrence.min}
                  max={B.recurrence.max}
                  value={recurrence}
                  onChange={setRecurrence}
                />
                <span className="lucky-field__unit">×</span>
              </div>
              <p className="lucky-field__hint">{t("How many times the event fires (1 to 10).")}</p>
            </div>
          )}
          <div className="lucky-field">
            <label className="lucky-field__label" htmlFor="lucky-entry-delay">
              {t("Delay after landing")}
            </label>
            <div className="lucky-field__row">
              <LuckyNumberInput
                id="lucky-entry-delay"
                className="lucky-weight-input"
                min={B.delayMs.min / 1000}
                max={B.delayMs.max / 1000}
                step={0.5}
                integer={false}
                value={delaySeconds}
                onChange={setDelaySeconds}
              />
              <span className="lucky-field__unit">{t("seconds")}</span>
            </div>
          </div>
          {sensitive && (
            <p className="lucky-callout lucky-callout--warn">
              {t("Harsh event: it never fires without the animation, and it rests for 10 minutes after it plays.")}
            </p>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}
function ChallengeForm({ entry, onSave, onClose }) {
  const t = useT();
  const [label, setLabel] = useState(entry?.label ?? "");
  const [weight, setWeight] = useState(entry?.weight ?? B.weight.default);
  const [error, setError] = useState(null);
  const save = () => {
    const text = label.trim();
    if (!text) {
      setError(t("Describe the challenge first."));
      return;
    }
    const base = entry ?? createLuckyChallengeEntry({ id: newLuckyEntryId(), label: text });
    onSave({
      ...base,
      label: text.slice(0, B.labelMaxLength),
      weight: clampInt(weight, B.weight.min, B.weight.max),
    });
  };
  return (
    <ModalFrame
      title={entry ? t("Edit challenge") : t("Add challenge")}
      icon="spark"
      onClose={onClose}
      footer={
        <>
          {error && <LuckyModalError>{error}</LuckyModalError>}
          <LuckyModalButton variant="cancel" onClick={onClose}>
            {t("Cancel")}
          </LuckyModalButton>
          <LuckyModalButton variant="save" onClick={save}>
            {entry ? t("Done") : t("Add challenge")}
          </LuckyModalButton>
        </>
      }
    >
      <div className="mapping-modal-body">
        <div className="lucky-field">
          <label className="lucky-field__label" htmlFor="lucky-challenge-label">
            {t("Challenge")}
          </label>
          <input
            id="lucky-challenge-label"
            type="text"
            className="mapping-modal-select"
            value={label}
            maxLength={B.labelMaxLength}
            placeholder={t("10 star jumps")}
            onChange={(e) => {
              setLabel(e.target.value);
              setError(null);
            }}
          />
          <p className="lucky-field__hint">{t("Something you do on stream. Never a reward for a viewer.")}</p>
        </div>
        <WeightField value={weight} onChange={setWeight} />
      </div>
    </ModalFrame>
  );
}
