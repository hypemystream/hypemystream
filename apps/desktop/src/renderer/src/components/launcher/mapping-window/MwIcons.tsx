const PATHS = {
  x: "M6 6l12 12 M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-3.5-3.5",
  plus: "M12 5v14 M5 12h14",
  minus: "M5 12h14",
  arrow: "M4.5 12h15 M13.5 6l6 6-6 6",
  left: "M14.5 6l-6 6 6 6",
  right: "M9.5 6l6 6-6 6",
  down: "M6 9l6 6 6-6",
  up: "M6 15l6-6 6 6",
  note: "M9 18V5.5l11-2V16 M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  mute: "M4 9.5h3.5L12 5.5v13l-4.5-4H4z M16 9.5l5 5 M21 9.5l-5 5",
  vol: "M4 9.5h3.5L12 5.5v13l-4.5-4H4z M15.5 9a4.5 4.5 0 0 1 0 6 M18.5 6.5a8 8 0 0 1 0 11",
  trash: "M4.5 6.5h15 M9.5 6.5V4.5h5v2 M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13",
  out: "M7 17L17 7 M8 7h9v9",
  upload: "M12 15V4 M7.5 8.5L12 4l4.5 4.5 M4.5 19.5h15",
  key: "M4.5 6h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M6.5 10h.01 M10 10h.01 M13.5 10h.01 M17 10h.01 M7.5 14h9",
  gift: "M3.5 8.5h17v4h-17z M5 12.5v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7 M12 8.5v12 M12 8.5H8.2a2.3 2.3 0 1 1 0-4.6c2.6 0 3.8 4.6 3.8 4.6z M12 8.5h3.8a2.3 2.3 0 1 0 0-4.6c-2.6 0-3.8 4.6-3.8 4.6z",
  like: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z",
  follow:
    "M15.5 20.5v-1.8a4 4 0 0 0-4-4h-5a4 4 0 0 0-4 4v1.8 M9 11.3a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6z M19.5 8v6 M22.5 11h-6",
  share:
    "M18 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M6 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M8.2 10.8l7.6-4.1 M8.2 13.2l7.6 4.1",
  chat: "M20.5 14.5a2 2 0 0 1-2 2H8l-4.5 4v-14a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z",
  bolt: "M13 2.5L4.5 13.5h6.5l-1 8 8.5-11H12z",
  dice: "M6.5 3.5h11a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3z M7.5 8.6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0 M14.3 8.6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0 M10.9 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0 M7.5 15.4a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0 M14.3 15.4a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0",
  warn: "M12 4L2.8 19.5h18.4z M12 10v4.5 M12 17.2v.1",
  banner: "M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M7 15h10",
  bannerOff: "M7 5h11a3 3 0 0 1 3 3v8 M17 19H6a3 3 0 0 1-3-3V8 M3.5 3.5l17 17",
  info: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z M12 11v5.5 M12 7.8v.1",
  sort: "M7 4v16 M3.5 16.5L7 20l3.5-3.5 M14 6h7 M14 12h5 M14 18h3",
  edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  more: "M5.5 12h.01 M12 12h.01 M18.5 12h.01",
  lock: "M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-7A1.5 1.5 0 0 1 6.5 11z M8 11V7.5a4 4 0 0 1 8 0V11",
};

export function MwIcon({ name: name2, size: size2 = 18, className }) {
  return (
    <svg
      className={`ql-i${name2 === "more" ? " qmw-i-dots" : ""}${className ? ` ${className}` : ""}`}
      viewBox="0 0 24 24"
      width={size2}
      height={size2}
      aria-hidden="true"
    >
      <path d={PATHS[name2]} />
    </svg>
  );
}

export function MwPlay({ size: size2 = 14 }) {
  return (
    <svg className="qmw-fill" viewBox="0 0 24 24" width={size2} height={size2} aria-hidden="true">
      <path d="M7 4.8v14.4a1 1 0 0 0 1.5.9l11.3-7.2a1 1 0 0 0 0-1.7L8.5 3.9A1 1 0 0 0 7 4.8z" />
    </svg>
  );
}

export function MwStop({ size: size2 = 14 }) {
  return (
    <svg className="qmw-fill" viewBox="0 0 24 24" width={size2} height={size2} aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </svg>
  );
}

export function MwCoin({ size: size2 = 14 }) {
  return (
    <svg className="qmw-coin" viewBox="0 0 24 24" width={size2} height={size2} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#F2C46D" />
      <circle cx="12" cy="12" r="6.4" fill="none" stroke="#9A6A1E" strokeOpacity=".75" strokeWidth="1.8" />
    </svg>
  );
}

export function MwGem({ size: size2 = 14 }) {
  return (
    <svg className="qmw-coin" viewBox="0 0 24 24" width={size2} height={size2} aria-hidden="true">
      <path d="M6.5 4h11l4 5.5L12 20.5 2.5 9.5z" fill="#7FB2FF" />
      <path
        d="M2.5 9.5h19M9 4l-1.5 5.5L12 20.5l4.5-11L15 4"
        fill="none"
        stroke="#2F5FA8"
        strokeOpacity=".7"
        strokeWidth="1.2"
      />
    </svg>
  );
}
