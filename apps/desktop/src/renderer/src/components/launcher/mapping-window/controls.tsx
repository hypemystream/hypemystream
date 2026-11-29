import { useState, useId } from "react";
import { MwIcon } from "./MwIcons";
import { useT, useTCatalog } from "@hms/i18n/react";

export function EditedTag({ on: on2 }) {
  const t2 = useT();
  if (!on2) return null;
  return (
    <span className="qmw-tag is-ed" aria-hidden="true">
      {t2("Edited")}
    </span>
  );
}

export function Switch({ checked, onChange, label: label2, disabled, id: id2 }) {
  return (
    <button
      id={id2}
      type="button"
      role="switch"
      className="qg-tg"
      aria-checked={checked}
      aria-label={label2}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  );
}

function decimalsOf(n) {
  const s2 = String(n);
  const dot = s2.indexOf(".");
  return dot < 0 || s2.includes("e") ? 0 : s2.length - dot - 1;
}
const MAX_PLACES = 3;

export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  scale = 1,
  unit,
  label: label2,
  disabled,
  id: id2,
  describedBy,
}) {
  const t2 = useT();
  const shown = value / scale;
  const unitPlaces = scale > 1 ? Math.round(Math.log10(scale)) : 0;
  const places = Math.min(Math.max(decimalsOf(step), decimalsOf(shown)), Math.max(MAX_PLACES, decimalsOf(step)));
  const fmt = (n) => (places > 0 ? String(Number(n.toFixed(places))) : String(Math.round(n)));
  const [text2, setText] = useState(null);
  const hi = max ?? Number.POSITIVE_INFINITY;
  const clamp = (n) => Math.min(hi, Math.max(min, n));
  const out = (n) => (scale === 1 ? n : Math.round(n * scale));
  const commit = (raw) => {
    setText(null);
    const n = Number(raw.replace(",", "."));
    if (raw.trim() === "" || !Number.isFinite(n)) return;
    onChange(out(clamp(scale === 1 ? Number(n.toFixed(places)) : n)));
  };
  const bump = (dir) => {
    const next = clamp(Number((shown + dir * step).toFixed(Math.max(places, unitPlaces))));
    onChange(out(next));
  };
  return (
    <div className={`qmw-step${disabled ? " is-disabled" : ""}`}>
      <button
        type="button"
        aria-label={t2("Less")}
        onClick={() => bump(-1)}
        disabled={disabled || shown <= min}
        tabIndex={-1}
      >
        <MwIcon name="minus" size={16} />
      </button>
      <input
        id={id2}
        className="ql-num"
        inputMode={places > 0 ? "decimal" : "numeric"}
        aria-label={label2}
        aria-describedby={describedBy}
        value={text2 ?? fmt(shown)}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text2 !== null) commit(text2);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (text2 !== null) commit(text2);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            bump(1);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            bump(-1);
          }
        }}
      />
      {unit && <span className="qmw-step-u">{unit}</span>}
      <button
        type="button"
        aria-label={t2("More")}
        onClick={() => bump(1)}
        disabled={disabled || shown >= hi}
        tabIndex={-1}
      >
        <MwIcon name="plus" size={16} />
      </button>
    </div>
  );
}

const CHIP_LIMIT = 8;

export function FieldControl({ field, value, onChange, id: id2 }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const label2 = field.label ? tCatalog(field.label) : field.name;
  const suffix = field.ui?.suffix ? tCatalog(field.ui.suffix) : "";
  const control = field.ui?.control;
  if (control === "slider" && field.minimum !== undefined && field.maximum !== undefined) {
    const n = value === "" ? field.minimum : Number(value);
    return (
      <div className="qmw-rng">
        <input
          id={id2}
          type="range"
          aria-label={label2}
          min={field.minimum}
          max={field.maximum}
          step={field.step}
          value={Number.isFinite(n) ? n : field.minimum}
          onChange={(e) => onChange(e.target.value)}
        />
        <output htmlFor={id2} className="ql-num">
          {value}
          {suffix ? ` ${suffix}` : ""}
        </output>
      </div>
    );
  }
  if (field.options && (field.type === "select" || control === "segmented")) {
    if (control === "segmented") {
      return (
        <fieldset className="qmw-seg qmw-seg-fit" aria-label={label2}>
          {field.options.map((o) => (
            <button
              key={o.value}
              type="button"
              className={value === o.value ? "is-on" : undefined}
              aria-pressed={value === o.value}
              onClick={() => onChange(o.value)}
            >
              {tCatalog(o.label)}
            </button>
          ))}
        </fieldset>
      );
    }
    if (field.options.length <= CHIP_LIMIT) {
      return (
        <fieldset className="qmw-chips" aria-label={label2}>
          {field.options.map((o) => (
            <button
              key={o.value}
              type="button"
              className={`qmw-ch qmw-ch-c${value === o.value ? " is-on" : ""}`}
              aria-pressed={value === o.value}
              onClick={() => onChange(o.value)}
            >
              {tCatalog(o.label)}
            </button>
          ))}
        </fieldset>
      );
    }
    return (
      <span className="qmw-inp qmw-select">
        <select id={id2} aria-label={label2} value={value} onChange={(e) => onChange(e.target.value)}>
          {!field.defaultValue && <option value="">{t2("— Select —")}</option>}
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {tCatalog(o.label)}
            </option>
          ))}
        </select>
        <MwIcon name="down" size={15} />
      </span>
    );
  }
  if (field.type === "boolean") {
    return (
      <Switch id={id2} checked={value === "true"} onChange={(v) => onChange(v ? "true" : "false")} label={label2} />
    );
  }
  if (field.type === "number") {
    const n = Number(value === "" ? (field.defaultValue ?? field.minimum ?? 0) : value);
    return (
      <Stepper
        id={id2}
        label={label2}
        value={Number.isFinite(n) ? n : 0}
        min={field.minimum ?? Number.NEGATIVE_INFINITY}
        max={field.maximum}
        step={field.step ?? 1}
        unit={suffix || undefined}
        onChange={(next) => onChange(String(next))}
      />
    );
  }
  return (
    <label className="qmw-inp qmw-inp-text">
      <input
        id={id2}
        aria-label={label2}
        value={value}
        placeholder={field.exampleValue ?? field.defaultValue ?? ""}
        onChange={(e) => onChange(e.target.value)}
      />
      {suffix && <span className="qmw-suf">{suffix}</span>}
    </label>
  );
}

export function useFieldHint() {
  const t2 = useT();
  const tCatalog = useTCatalog();
  return (field) => {
    if (field.type !== "number") return null;
    const suffix = field.ui?.suffix ? ` ${tCatalog(field.ui.suffix)}` : "";
    if (field.minimum !== undefined && field.maximum !== undefined)
      return t2("{min} to {max}", { min: field.minimum, max: `${field.maximum}${suffix}` });
    if (field.minimum !== undefined) return t2("At least {min}", { min: field.minimum });
    if (field.maximum !== undefined) return t2("At most {max}", { max: `${field.maximum}${suffix}` });
    return null;
  };
}

export function useStableId(prefix) {
  return `${prefix}-${useId().replace(/:/g, "")}`;
}
