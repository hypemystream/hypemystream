import { DAY_MS } from "../QuietHome";

export function nameHue(name) {
  let h = 0;
  for (const c of name) h = (h * 31 + (c.codePointAt(0) ?? 0)) % 360;
  return h;
}

export function initials(name) {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  return (
    words
      .slice(0, 2)
      .map((w) => Array.from(w)[0] ?? "")
      .join("")
      .toLocaleUpperCase() || "?"
  );
}

export function shortName(name) {
  const cut = name.replace(/\s*[:–—-]\s.*$/, "").trim();
  return cut || name;
}

export function fmtDay(time, locale, now) {
  if (!time) return "";
  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  }).format(time);
}

export function fmtMonth(key, locale, now) {
  const [y, m] = key.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, 1);
  const sameYear = y === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(locale, { month: "long", year: sameYear ? undefined : "numeric" }).format(date);
}

function startOfDay(t) {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function fmtAgo(time, locale, now) {
  if (!time) return "";
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const days = Math.round((startOfDay(time) - startOfDay(now)) / DAY_MS);
  const abs = Math.abs(days);
  if (abs < 7) return rtf.format(days, "day");
  if (abs < 30) return rtf.format(Math.round(days / 7), "week");
  if (abs < 365) return rtf.format(Math.round(days / 30.44), "month");
  return rtf.format(Math.round(days / 365.25), "year");
}
