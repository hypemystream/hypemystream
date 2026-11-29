import { useId, useState } from "react";
import { platformLabel } from "../../../data/live";
import { PlatformMark, CxIcon } from "./icons";
import { cleanHandle, isValidHandle } from "./model";
import { useT } from "@hms/i18n/react";

export function HandleForm({
  platform: savedPlatform,
  handle: savedHandle,
  locked,
  onSave,
  onDone,
  onCancel,
  onOpenSettings,
  initialValue,
}) {
  const t2 = useT();
  const inputId = useId();
  const errorId = useId();
  const [platform, setPlatform] = useState(savedPlatform);
  const [value, setValue] = useState(initialValue ?? savedHandle ?? "");
  const [error2, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const p = platformLabel(platform);
  const handle2 = cleanHandle(value);
  const isCurrent =
    platform === savedPlatform && handle2 !== "" && handle2.toLowerCase() === savedHandle?.toLowerCase();
  const invalid = handle2 !== "" && !isValidHandle(platform, value);
  const canSave = !locked && !saving && !invalid && handle2 !== "" && !isCurrent;
  const rule =
    platform === "tiktok" ? t2("2–24 letters, numbers, _ or . — no spaces") : t2("No spaces in the username");
  const shownError = error2 ?? (invalid ? rule : null);
  const submit = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    setError(null);
    setSaving(true);
    try {
      await onSave({ platform, handle: handle2 });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : t2("Failed to update username"));
      setSaving(false);
    }
  };
  return (
    <form className="qlc-hform" onSubmit={submit}>
      <div className="qlc-ph2">
        <PlatformMark platform={platform} large />
        <div>
          <b>{t2("Your {platform} username", { platform: p })}</b>
          <span>{t2("Gifts sent on this account fire your game events.")}</span>
        </div>
      </div>
      {false}
      <div className="qlc-fld">
        <label htmlFor={inputId}>{t2("Username")}</label>
        <div className={`qlc-inp${shownError ? " is-bad" : ""}`}>
          <span className="qlc-at" aria-hidden="true">
            @
          </span>
          <input
            id={inputId}
            data-autofocus
            type="text"
            value={value}
            spellCheck={false}
            autoComplete="off"
            disabled={saving || locked}
            placeholder={t2("username")}
            aria-invalid={Boolean(shownError) || undefined}
            aria-describedby={shownError ? errorId : undefined}
            onChange={(e) => {
              setValue(e.target.value.replace(/^@/, ""));
              setError(null);
            }}
          />
          {isCurrent && (
            <span className="qlc-ok">
              <CxIcon name="check" size={13} />
              {t2("Current")}
            </span>
          )}
        </div>
        {shownError && (
          <div className="qlc-ferr" id={errorId} role="alert">
            <CxIcon name="alert" size={16} />
            <span>{shownError}</span>
          </div>
        )}
      </div>
      <div className="qlc-hint">
        <CxIcon name={locked ? "lock" : "info"} size={17} />
        <span>
          {locked
            ? t2("Locked while you're LIVE. End LIVE to change it.")
            : t2(
                "Use the name on your {platform} profile, the part after the @. You can change it any time you're not LIVE.",
                {
                  platform: p,
                },
              )}
        </span>
      </div>
      <div className="qlc-pf">
        <button type="button" className="qlc-lk2" onClick={onOpenSettings}>
          {t2("More in Settings")}
          <CxIcon name="right" size={15} />
        </button>
        <span className="qlc-sp" />
        <button type="button" className="qlc-btn is-sm is-ghost" disabled={saving} onClick={onCancel}>
          {t2("Cancel")}
        </button>
        <button
          type="submit"
          className="qlc-btn is-sm is-pri"
          disabled={!canSave}
          title={!canSave && !saving && isCurrent ? t2("Change the username to save") : undefined}
        >
          {saving && <span className="qlc-spin" aria-hidden="true" />}
          {saving ? t2("Saving…") : t2("Save")}
        </button>
      </div>
    </form>
  );
}
