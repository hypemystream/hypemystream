import { useState, useEffect, useLayoutEffect, Fragment } from "react";
import { TtsIcon } from "./TtsIcons";
import { voiceFlag, voiceTone, voiceInitials, kindIcon } from "./ttsVoices";

function rich(template, parts) {
  const out = [];
  const re = /\{(\w+)\}/g;
  let last = 0;
  let m = re.exec(template);
  while (m) {
    if (m.index > last) out.push(template.slice(last, m.index));
    out.push(m[1] in parts ? <Fragment key={`${m[1]}-${m.index}`}>{parts[m[1]]}</Fragment> : m[0]);
    last = m.index + m[0].length;
    m = re.exec(template);
  }
  if (last < template.length) out.push(template.slice(last));
  return out;
}
export function Switch({ on, onChange, label, disabled, className }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`qt-tg${className ? ` ${className}` : ""}`}
      disabled={disabled}
      onClick={() => onChange(!on)}
    />
  );
}
export function Stepper({
  value,
  display,
  onCommit,
  step,
  min,
  label,
  lessLabel,
  moreLabel,
  unit,
  width = "n3",
  decimal = false,
}) {
  const shown = display ? display(value) : String(value);
  const [draft, setDraft] = useState(shown);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(shown);
  }, [shown, editing]);
  const commit = () => {
    setEditing(false);
    if (draft === shown) return;
    const n = decimal ? Number.parseFloat(draft) : Number.parseInt(draft, 10);
    onCommit(Number.isFinite(n) ? n : Number.NaN);
  };
  const bump = (dir) => {
    const base = decimal ? Number.parseFloat(shown) : Number.parseInt(shown, 10);
    const next = Math.max(min, Math.round(((Number.isFinite(base) ? base : min) + dir * step) * 100) / 100);
    onCommit(next);
  };
  return (
    <div className="qt-stp">
      <button type="button" aria-label={lessLabel} onClick={() => bump(-1)}>
        <TtsIcon name="minus" />
      </button>
      <span className="qt-stp-v">
        <input
          className={width === "n4" ? "qt-n4" : undefined}
          inputMode={decimal ? "decimal" : "numeric"}
          value={draft}
          aria-label={label}
          onFocus={() => setEditing(true)}
          onChange={(e) => {
            const raw = e.currentTarget.value.replace(",", ".");
            setDraft(decimal ? raw.replace(/[^0-9.]/g, "") : raw.replace(/[^0-9]/g, ""));
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
        {unit && <span>{unit}</span>}
      </span>
      <button type="button" aria-label={moreLabel} onClick={() => bump(1)}>
        <TtsIcon name="plus" />
      </button>
    </div>
  );
}

export function VoiceAvatar({ voice, size = "md" }) {
  const flag = voiceFlag(voice);
  if (flag) {
    return (
      <span className={`qt-va qt-va--${size}`} aria-hidden="true">
        <img src={flag} alt="" draggable={false} />
      </span>
    );
  }
  return (
    <span className={`qt-va qt-va--${size} qt-tone${voiceTone(voice)}`} aria-hidden="true">
      {voiceInitials(voice.label)}
    </span>
  );
}

export function KindIcon({ kind }) {
  return <TtsIcon name={kindIcon(kind)} />;
}

export function Count({ n, label }) {
  return (
    <span className="qt-count ql-num" aria-label={label}>
      {n}
    </span>
  );
}

export function useBoxSize(el) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      setSize((s) => (s.width === r.width && s.height === r.height ? s : { width: r.width, height: r.height }));
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return size;
}

export function Wave({ bars, dim = 0 }) {
  return (
    <span className="qt-wave" aria-hidden="true">
      {bars.map((h, i) => (
        <i key={`${i}-${h}`} className={i >= bars.length - dim ? "is-dim" : undefined} style={{ height: h }} />
      ))}
    </span>
  );
}
