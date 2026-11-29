import { useT, useTCatalog } from "@hms/i18n/react";

export function ManifestFieldControl({ field, value, onChange, disabled = false, style }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const label2 = field.label ? tCatalog(field.label) : field.name;
  const suffix = field.ui?.suffix ? tCatalog(field.ui.suffix) : "";
  const control = field.ui?.control;
  if (control === "slider" && field.minimum !== undefined && field.maximum !== undefined) {
    return (
      <div className="manifest-field-slider" style={style}>
        <input
          aria-label={label2}
          title={label2}
          type="range"
          min={field.minimum}
          max={field.maximum}
          step={field.step}
          value={value}
          disabled={disabled}
          onChange={(event2) => onChange(event2.target.value)}
        />
        <output>
          {value}
          {suffix ? ` ${suffix}` : ""}
        </output>
      </div>
    );
  }
  if (control === "segmented" && field.options) {
    return (
      <fieldset className="manifest-field-segmented" aria-label={label2} style={style}>
        {field.options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={
              value === option.value ? "manifest-field-segmented__option is-active" : "manifest-field-segmented__option"
            }
            aria-pressed={value === option.value}
            title={tCatalog(option.label)}
            disabled={disabled}
            onClick={() => onChange(option.value)}
          >
            {tCatalog(option.label)}
          </button>
        ))}
      </fieldset>
    );
  }
  if (field.type === "select" && field.options) {
    return (
      <div className="cmd-extra-input-wrap" style={style}>
        <select
          aria-label={label2}
          title={label2}
          className="cmd-extra-input"
          value={value}
          disabled={disabled}
          onChange={(event2) => onChange(event2.target.value)}
        >
          {!field.defaultValue && <option value="">{t2("— Select —")}</option>}
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {tCatalog(option.label)}
            </option>
          ))}
        </select>
      </div>
    );
  }
  return (
    <div className="cmd-extra-input-wrap" style={style}>
      <input
        aria-label={label2}
        title={label2}
        type={field.type === "number" ? "number" : "text"}
        min={field.minimum}
        max={field.maximum}
        step={field.step}
        className="cmd-extra-input"
        placeholder={field.exampleValue ?? field.defaultValue ?? ""}
        value={value}
        disabled={disabled}
        onChange={(event2) => onChange(event2.target.value)}
      />
      {suffix && <span className="cmd-extra-unit">{suffix}</span>}
    </div>
  );
}
