import { memo, useMemo, useState } from "react";
import { ManifestFieldControl } from "../ManifestFieldControl";
import { useT, useTCatalog } from "@hms/i18n/react";

memo(function CommandRow({ cmd, ts, isExpanded, fieldValuesRef, onFieldChange, onTest, onToggleExpanded }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const parsedFields = useMemo(() => {
    try {
      const raw = cmd.fields ? JSON.parse(cmd.fields) : [];
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }, [cmd.fields]);
  const [fieldValues, setFieldValues] = useState(() => ({
    ...(fieldValuesRef.current[cmd.id] ?? {}),
  }));
  const useExpandable =
    parsedFields.length >= 3 || parsedFields.some((field) => ["slider", "segmented"].includes(field.ui?.control ?? ""));
  const renderFieldInput = (f, style) => {
    const value = fieldValues[f.name] ?? f.defaultValue ?? "";
    const handleChange = (next) => {
      setFieldValues((prev) => ({ ...prev, [f.name]: next }));
      onFieldChange(cmd.id, f.name, next);
    };
    const fieldLabel = f.label ? tCatalog(f.label) : f.name;
    if (f.ui) {
      return <ManifestFieldControl key={f.name} field={f} value={value} onChange={handleChange} style={style} />;
    }
    return f.type === "select" && f.options ? (
      <select
        key={f.name}
        aria-label={fieldLabel}
        title={fieldLabel}
        className="cmd-extra-input"
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        style={style}
      >
        {!f.defaultValue && <option value="">—</option>}
        {f.options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {tCatalog(opt.label)}
          </option>
        ))}
      </select>
    ) : (
      <input
        key={f.name}
        aria-label={fieldLabel}
        title={fieldLabel}
        type={f.type === "number" ? "number" : "text"}
        min={f.minimum}
        max={f.maximum}
        step={f.step}
        className="cmd-extra-input"
        placeholder={fieldLabel}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        style={style}
      />
    );
  };
  return (
    <div className="game-info-command-row">
      <div className="game-info-command-row-top">
        <div className="game-info-command-row-left">
          <span className="game-info-command-status-dot game-info-command-status-dot--on" />
          {cmd.name ? (
            <span className="game-info-command-name">{tCatalog(cmd.name)}</span>
          ) : (
            <code className="game-info-command-code">{cmd.code}</code>
          )}
          {cmd.description && <span className="game-info-command-desc">{tCatalog(cmd.description)}</span>}
        </div>
        <div className="game-info-command-row-right">
          {!useExpandable &&
            parsedFields.map((f) =>
              renderFieldInput(f, {
                width: f.type === "select" ? 120 : 70,
                marginRight: 4,
              }),
            )}
          {ts?.result && (
            <span
              className={`game-info-command-result${ts.result.ok ? " game-info-command-result--ok" : " game-info-command-result--err"}`}
            >
              {ts.result.ok ? `✓ ${t2("Sent")}` : `✗ ${ts.result.message}`}
            </span>
          )}
          <button
            type="button"
            className="game-info-command-test-btn"
            onClick={() => onTest(cmd)}
            disabled={ts?.loading}
            title={t2("Test: {name}", { name: cmd.name ? tCatalog(cmd.name) : cmd.code })}
          >
            {ts?.loading ? "..." : t2("Test")}
          </button>
          {useExpandable && (
            <button
              type="button"
              className="game-info-command-expand-btn"
              onClick={() => onToggleExpanded(cmd.id)}
              title={isExpanded ? t2("Collapse fields") : t2("Expand fields")}
            >
              {isExpanded ? "▲" : "▼"}
            </button>
          )}
        </div>
      </div>
      {useExpandable && isExpanded && (
        <div className="game-info-command-fields-grid">
          {parsedFields.map((f) => (
            <div key={f.name} className="game-info-command-field-item">
              <span className="game-info-command-field-label">{f.label ? tCatalog(f.label) : f.name}</span>
              {renderFieldInput(f)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
