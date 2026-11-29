import { Fragment } from "react";
import { useLocale } from "@hms/i18n/react";
import { StreamOverlayStyles, useStreamOverlayFont, LikeGoalBar } from "@hms/stream-overlays/designs";

function Rich({ text: text2 }) {
  const parts = [];
  let at = 0;
  let bold = false;
  for (const piece of text2.split("**")) {
    parts.push({ at, bold, text: piece });
    at += piece.length + 2;
    bold = !bold;
  }
  return (
    <>
      {parts.map((part) =>
        part.bold ? <b key={part.at}>{part.text}</b> : <Fragment key={part.at}>{part.text}</Fragment>,
      )}
    </>
  );
}
export function withSlots(text2, slots) {
  const out = [];
  const re = /\{(\w+)\}/g;
  let last = 0;
  for (let m = re.exec(text2); m; m = re.exec(text2)) {
    if (m.index > last) out.push(text2.slice(last, m.index));
    const name = m[1];
    out.push(<Fragment key={`${name}@${m.index}`}>{slots[name] ?? m[0]}</Fragment>);
    last = m.index + m[0].length;
  }
  if (last < text2.length) out.push(text2.slice(last));
  return <>{out}</>;
}

export function OvlDesignStyles() {
  return <StreamOverlayStyles />;
}

export function LikeGoalDraw({ style, state, celebrateKey, fontSizePx, variant, template, still, toGo, icon }) {
  const locale = useLocale();
  useStreamOverlayFont(style.font);
  return (
    <LikeGoalBar
      style={style}
      state={state}
      locale={locale}
      celebrateKey={celebrateKey}
      fontSizePx={fontSizePx}
      variant={variant}
      template={template}
      still={still}
      toGoText={toGo}
      icon={icon}
    />
  );
}

export function OvlSwitch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      className="ovl-tog"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  );
}
