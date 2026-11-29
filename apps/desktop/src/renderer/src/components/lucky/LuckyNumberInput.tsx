import { useState, useEffect } from "react";

export function LuckyNumberInput({ value, min, max, integer = true, onChange, onBlur, ...rest }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <input
      {...rest}
      type="number"
      min={min}
      max={max}
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        const parsed = Number.parseFloat(raw);
        if (raw.trim() === "" || !Number.isFinite(parsed)) {
          setText(raw);
          return;
        }
        const next = Math.max(min, Math.min(max, integer ? Math.round(parsed) : parsed));
        setText(next === parsed ? raw : String(next));
        if (next !== value) onChange(next);
      }}
      onBlur={(e) => {
        setText(String(value));
        onBlur?.(e);
      }}
    />
  );
}
