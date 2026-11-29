const PATHS = {
  more: "M5.5 12h.01 M12 12h.01 M18.5 12h.01",
  restart: "M20 12a8 8 0 1 1-2.3-5.6 M20 4.5v4h-4",
  trash: "M4.5 6.5h15 M9.5 6.5V4.5h5v2 M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13",
  copy: "M10.5 8.5h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3",
  edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  import: "M12 4v11 M7.5 10.5L12 15l4.5-4.5 M4.5 19.5h15",
  keyboard:
    "M4.5 6h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M6 10h.01 M10 10h.01 M14 10h.01 M18 10h.01 M7 14h10",
  wrench: "M14.7 6.3a4 4 0 0 0 5 5L21 12.6a6 6 0 0 1-7.6 1.5L6 21.5a2.1 2.1 0 0 1-3-3l7.4-7.4A6 6 0 0 1 11.9 3.5z",
  folder: "M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z",
  pin: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z M12 12.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z",
  wand: "M4 20L15 9 M14 4v3 M18.5 5.5l-2 2 M20 10h-3 M15 9l1 1",
  broom: "M14 4l-4.5 9 M7 13h7l2.5 7.5h-12z M9.5 16.5v4 M12.5 16.5v4",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  nodes:
    "M18 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M6 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M8.2 10.8l7.6-4.1 M8.2 13.2l7.6 4.1",
  stop: "M7.5 6h9A1.5 1.5 0 0 1 18 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 16.5v-9A1.5 1.5 0 0 1 7.5 6z",
  x: "M6 6l12 12 M18 6L6 18",
  air: "M12 12h.01 M8.6 8.6a4.8 4.8 0 0 0 0 6.8 M15.4 8.6a4.8 4.8 0 0 1 0 6.8 M5.6 5.6a9 9 0 0 0 0 12.8 M18.4 5.6a9 9 0 0 1 0 12.8",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11.2v5 M12 7.8h.01",
  bulb: "M9.5 18h5 M10.5 21h3 M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z",
};

export function QgIcon({ name: name2, size: size2 = 18, className }) {
  return (
    <svg
      className={`ql-i${name2 === "more" ? " qg-i-dots" : ""}${className ? ` ${className}` : ""}`}
      viewBox="0 0 24 24"
      width={size2}
      height={size2}
      aria-hidden="true"
    >
      <path d={PATHS[name2]} />
    </svg>
  );
}

export function PlayGlyph({ size: size2 = 12 }) {
  return (
    <svg className="qg-fill" viewBox="0 0 24 24" width={size2} height={size2} aria-hidden="true">
      <path d="M7 4.8v14.4a1 1 0 0 0 1.5.9l11.3-7.2a1 1 0 0 0 0-1.7L8.5 3.9A1 1 0 0 0 7 4.8z" />
    </svg>
  );
}

export function GripGlyph() {
  return (
    <svg className="qg-fill" viewBox="0 0 14 18" width={14} height={18} aria-hidden="true">
      <circle cx="4" cy="3" r="1.5" />
      <circle cx="10" cy="3" r="1.5" />
      <circle cx="4" cy="9" r="1.5" />
      <circle cx="10" cy="9" r="1.5" />
      <circle cx="4" cy="15" r="1.5" />
      <circle cx="10" cy="15" r="1.5" />
    </svg>
  );
}

export function CoinGlyph() {
  return (
    <svg className="qg-coin" viewBox="0 0 24 24" width={14} height={14} aria-hidden="true">
      <path d="M3 10.6v3.2c0 2.6 4 4.7 9 4.7s9-2.1 9-4.7v-3.2" fill="currentColor" fillOpacity=".5" stroke="none" />
      <ellipse cx="12" cy="10.6" rx="9" ry="4.7" fill="currentColor" stroke="none" />
      <ellipse cx="12" cy="10.6" rx="5.4" ry="2.6" fill="none" stroke="#17181B" strokeOpacity=".5" strokeWidth="1.5" />
    </svg>
  );
}
