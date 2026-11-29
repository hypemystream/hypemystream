import { useId, useState } from "react";
import { SIcon } from "./SndIcons";
import { useT } from "@hms/i18n/react";

export function Switch({ on, label, onChange, disabled, small, className }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={`snd-tg${small ? " is-sm" : ""}${className ? ` ${className}` : ""}`}
      onClick={() => onChange(!on)}
    />
  );
}

export function Choice({ legend, value, options, onChange, className, disabled }) {
  const name = useId();
  return (
    <fieldset className={className} disabled={disabled}>
      <legend className="snd-sr">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className={`snd-opt${o.value === value ? " is-on" : ""}`} title={o.title}>
          <input
            type="radio"
            className="snd-sr"
            name={name}
            value={o.value}
            checked={o.value === value}
            disabled={o.disabled}
            onChange={() => onChange(o.value)}
          />
          {o.icon && <SIcon name={o.icon} />}
          <span className="snd-optl">{o.label}</span>
          {o.count != null && <span className="snd-optn">{o.count}</span>}
        </label>
      ))}
    </fieldset>
  );
}

export function Range({ value, min, max, step = 1, label, onChange, disabled }) {
  const p = max > min ? ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100 : 0;
  return (
    <input
      type="range"
      className="snd-range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={label}
      disabled={disabled}
      style={{ "--p": `${p}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

export function GiftArt({ src, className }) {
  const [failed, setFailed] = useState(null);
  if (!src || failed === src) return <SIcon name="gift" className={className} />;
  return <img className={className} src={src} alt="" draggable={false} onError={() => setFailed(src)} />;
}

export function Unit({ platform }) {
  return platform === "youtube" ? (
    <SIcon name="dia" className="snd-jw" />
  ) : (
    <span className="snd-coin" aria-hidden="true" />
  );
}

export function SoundDrop({ className, busy, disabled, onFiles, children }) {
  const [dragging, setDragging] = useState(false);
  const hasFiles = (e) => Array.from(e.dataTransfer.types ?? []).includes("Files");
  return (
    <div
      className={`${className}${dragging ? " is-over" : ""}${busy ? " is-busy" : ""}${disabled ? " is-off" : ""}`}
      onDragEnter={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragOver={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
      }}
      onDrop={(e) => {
        if (disabled) return;
        e.preventDefault();
        setDragging(false);
        const files = Array.from(e.dataTransfer.files ?? []);
        if (files.length > 0 && !busy) onFiles(files);
      }}
    >
      {children(dragging)}
    </div>
  );
}

export function ChooseLine({ text, choose, onChoose, disabled }) {
  const [before, after = ""] = text.split("{choose}");
  return (
    <>
      {before}
      <button type="button" className="snd-lnk" onClick={onChoose} disabled={disabled}>
        {choose}
      </button>
      {after}
    </>
  );
}

export function EscHint() {
  const t = useT();
  return (
    <span className="snd-esc">
      <kbd>{t("Esc")}</kbd>
      {t("to close")}
    </span>
  );
}
