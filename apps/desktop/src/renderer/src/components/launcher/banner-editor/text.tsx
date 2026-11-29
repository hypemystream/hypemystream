import { Fragment } from "react";

const SLOT = "\0";

export function withSlot(translated, node) {
  const index = translated.indexOf(SLOT);
  if (index < 0) return translated;
  return (
    <>
      {translated.slice(0, index)}
      {node}
      {translated.slice(index + SLOT.length)}
    </>
  );
}

export const SLOT_MARK = SLOT;

export function Rich({ text }) {
  const parts = [];
  let at = 0;
  for (const part of text.split("**")) {
    parts.push({ at, text: part, bold: parts.length % 2 === 1 });
    at += part.length + 2;
  }
  return (
    <span>
      {parts.map((part) =>
        part.bold ? <b key={part.at}>{part.text}</b> : <Fragment key={part.at}>{part.text}</Fragment>,
      )}
    </span>
  );
}
