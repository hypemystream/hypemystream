import { useState } from "react";
import { useT } from "@hms/i18n/react";

export function KeyComboInput({
  id: id2,
  value,
  onChange,
  placeholder,
  className,
  armOn = "focus",
  "aria-describedby": describedBy,
}) {
  const t2 = useT();
  const [recording, setRecording] = useState(false);
  const [pressed, setPressed] = useState(new Set());
  const styled = className === undefined;
  const normalize = (e) => {
    const raw = e.key.toLowerCase();
    const alias = {
      " ": "space",
      control: "ctrl",
      arrowleft: "left",
      arrowright: "right",
      arrowup: "up",
      arrowdown: "down",
      escape: "escape",
    };
    return alias[raw] ?? raw;
  };
  const handleKeyDown = (e) => {
    if (!recording) {
      if (armOn === "activate" && (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
        e.preventDefault();
        setRecording(true);
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const key = normalize(e);
    if (!key) return;
    setPressed((prev) => new Set(prev).add(key));
  };
  const handleKeyUp = (e) => {
    if (!recording) return;
    e.preventDefault();
    if (pressed.size > 0) {
      onChange([...pressed]);
      setPressed(new Set());
      setRecording(false);
    }
  };
  const displayed = recording ? [...pressed] : value;
  return (
    <div
      id={id2}
      className={className}
      data-recording={recording ? "true" : undefined}
      role="textbox"
      tabIndex={0}
      aria-label={t2("Keybind capture")}
      aria-describedby={describedBy}
      onFocus={() => {
        if (armOn === "focus") setRecording(true);
      }}
      onMouseDown={(e) => {
        if (armOn === "activate" && !e.target.closest("button")) setRecording(true);
      }}
      onBlur={() => {
        if (pressed.size > 0) onChange([...pressed]);
        setPressed(new Set());
        setRecording(false);
      }}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      style={
        styled
          ? {
              display: "flex",
              alignItems: "center",
              gap: 6,
              minHeight: 40,
              padding: "8px 12px",
              borderRadius: 8,
              border: `1px solid ${recording ? "var(--accent)" : "var(--card-border)"}`,
              background: "var(--card-bg)",
              cursor: "text",
              outline: "none",
              boxShadow: recording ? "0 0 0 2px var(--accent-soft)" : undefined,
            }
          : undefined
      }
    >
      {displayed.length === 0 ? (
        <span
          className={styled ? undefined : "kci-empty"}
          style={styled ? { fontSize: 13, color: "var(--text-tertiary)" } : undefined}
        >
          {recording ? t2("Press key(s)…") : (placeholder ?? t2("Click to record…"))}
        </span>
      ) : (
        displayed.map((k) => (
          <span
            key={k}
            className={styled ? undefined : "kci-key"}
            style={
              styled
                ? {
                    fontFamily: "monospace",
                    fontSize: 12,
                    padding: "3px 8px",
                    borderRadius: 4,
                    background: "var(--accent-soft)",
                    color: "var(--accent)",
                  }
                : undefined
            }
          >
            {k}
          </span>
        ))
      )}
      {value.length > 0 && !recording && (
        <button
          type="button"
          className={styled ? undefined : "kci-clear"}
          onMouseDown={(e) => {
            e.preventDefault();
            onChange([]);
          }}
          style={
            styled
              ? {
                  marginLeft: "auto",
                  fontSize: 11,
                  color: "var(--text-tertiary)",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                }
              : undefined
          }
        >
          {t2("Clear")}
        </button>
      )}
    </div>
  );
}
