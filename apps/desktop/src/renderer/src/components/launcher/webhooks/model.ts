import { useSyncExternalStore } from "react";
import { WEBHOOK_MAPPING_LIMITS } from "@hms/api-contract";

export const TOKEN_NAMES = ["nickname", "username", "userPicture"];

export const SAMPLE_VIEWER = {
  nickname: "Pixel Panda",
  username: "pixelpanda",
  userPicture: "https://example.com/pixelpanda.jpg",
};

export const TEST_VIEWER = {
  nickname: "Test User",
  username: "test_user",
  userPicture: "https://api.dicebear.com/9.x/initials/png?seed=Test%20User",
};

const TOKEN_RE = /\{(nickname|username|userPicture)\}/gi;
function tokenOf(raw) {
  const lower = raw.toLowerCase();
  return lower === "userpicture" ? "userPicture" : lower;
}

export function applyUrlTokens(url, viewer) {
  return url.replace(TOKEN_RE, (_m, token) => {
    const name = tokenOf(token);
    return encodeURIComponent(name === "userPicture" ? (viewer.userPicture ?? "") : viewer[name]);
  });
}

export function splitUrlTokens(url) {
  const parts = [];
  let last = 0;
  for (const m of url.matchAll(TOKEN_RE)) {
    const at = m.index ?? 0;
    if (at > last) parts.push({ text: url.slice(last, at), token: null, at: last });
    parts.push({ text: m[0], token: tokenOf(m[1] ?? ""), at });
    last = at + m[0].length;
  }
  if (last < url.length) parts.push({ text: url.slice(last), token: null, at: last });
  return parts;
}

export function usedTokens(url) {
  return new Set(splitUrlTokens(url).flatMap((p) => (p.token ? [p.token] : [])));
}

function isPrivateIPv4(host) {
  const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}
function whereOf(host) {
  if (host === "localhost" || host === "::1" || host === "[::1]" || host.endsWith(".localhost")) return "pc";
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return "pc";
  if (isPrivateIPv4(host) || /\.(local|lan|home|internal|home\.arpa)$/.test(host) || !host.includes(".")) {
    return "network";
  }
  return "online";
}
const PC_TOOLS = { "7474": "Streamer.bot", "9450": "SAMMI", "8911": "Mix It Up" };

export function describeAddress(url) {
  const raw = url.trim();
  const schemeMatch = /^(https?):\/\//i.exec(raw);
  const scheme = schemeMatch ? `${schemeMatch[1]?.toLowerCase()}://` : "";
  const afterScheme = schemeMatch ? raw.slice(schemeMatch[0].length) : raw;
  const cut = afterScheme.search(/[/?#]/);
  const authority = cut < 0 ? afterScheme : afterScheme.slice(0, cut);
  const rest = cut < 0 ? "/" : afterScheme.slice(cut);
  let hostname = authority.replace(/^[^@]*@/, "").toLowerCase();
  let port = "";
  let valid = false;
  try {
    const parsed = new URL(raw);
    valid = (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname.length > 0;
    if (valid) {
      hostname = parsed.hostname.toLowerCase();
      port = parsed.port;
    }
  } catch {
    const m = /^(.*?)(?::(\d+))?$/.exec(hostname);
    hostname = m?.[1] ?? hostname;
    port = m?.[2] ?? "";
  }
  const where = whereOf(hostname);
  const path = rest.toLowerCase();
  let helper = null;
  let tool = null;
  if (/(^|\.)discord(app)?\.com$/.test(hostname) && path.startsWith("/api/webhooks")) {
    helper = "discord";
    tool = "Discord";
  } else if (port === "8123" || hostname.includes("homeassistant") || hostname.includes("home-assistant")) {
    helper = "ha";
    tool = "Home Assistant";
  } else if (hostname === "hooks.zapier.com") {
    helper = "zap";
    tool = "Zapier";
  } else if (/(^|\.)make\.com$/.test(hostname) || hostname.endsWith("integromat.com")) {
    helper = "zap";
    tool = "Make";
  } else if (hostname.includes("n8n")) {
    helper = "zap";
    tool = "n8n";
  } else if (hostname === "maker.ifttt.com") {
    helper = "zap";
    tool = "IFTTT";
  } else if (where === "pc") {
    helper = "tool";
    tool = PC_TOOLS[port] ?? null;
  }
  return { valid, scheme, hostname, port, rest, where, helper, tool };
}

export function hostLabel(info) {
  return info.port ? `${info.hostname}:${info.port}` : info.hostname;
}

export const FALLBACK_GIFT = { id: "5655", name: "Rose" };
const GIFT_ONLY = "gifts only";

export function livePayload(trigger, gift, now) {
  const isGift = trigger === "gift";
  return [
    { key: "trigger", value: trigger, note: "what happened" },
    { key: "sender", value: SAMPLE_VIEWER.username, note: "who did it" },
    { key: "giftId", value: isGift ? (gift ?? FALLBACK_GIFT).id : null, note: isGift ? "the gift's id" : GIFT_ONLY },
    { key: "giftName", value: isGift ? (gift ?? FALLBACK_GIFT).name : null, note: isGift ? "which gift" : GIFT_ONLY },
    { key: "giftCount", value: isGift ? 5 : null, note: isGift ? "combo count so far" : GIFT_ONLY },
    { key: "timestamp", value: now, note: "when" },
  ];
}

export function testPayload(trigger, now) {
  const isGift = trigger === "gift";
  return [
    { key: "trigger", value: trigger, note: "what happened" },
    { key: "test", value: true, note: "marks a test" },
    { key: "timestamp", value: now, note: "when" },
    { key: "sender", value: TEST_VIEWER.username, note: "who did it" },
    { key: "giftId", value: isGift ? "test_gift" : null, note: isGift ? "the gift's id" : GIFT_ONLY },
    { key: "giftName", value: isGift ? "Test Gift" : null, note: isGift ? "which gift" : GIFT_ONLY },
    { key: "giftCount", value: isGift ? 1 : null, note: isGift ? "combo count so far" : GIFT_ONLY },
  ];
}

export function requestUrl(url, method, viewer, fields2) {
  const filled = applyUrlTokens(url.trim(), viewer);
  if (method === "POST") return filled;
  try {
    const u = new URL(filled);
    for (const f of fields2) if (f.value !== null) u.searchParams.set(f.key, String(f.value));
    return u.toString();
  } catch {
    return null;
  }
}

const MAX_WAIT_MS = WEBHOOK_MAPPING_LIMITS.cooldownMs.max;
const WAIT_STEPS = [
  0,
  500,
  1000,
  2000,
  3000,
  5000,
  10000,
  15000,
  30000,
  60000,
  120000,
  300000,
  600000,
  900000,
  1800000,
  3600000,
  7200000,
  21600000,
  43200000,
  MAX_WAIT_MS,
];

export function stepWait(ms, dir) {
  if (dir === 1) return WAIT_STEPS.find((s) => s > ms) ?? MAX_WAIT_MS;
  return [...WAIT_STEPS].reverse().find((s) => s < ms) ?? 0;
}

function clampWait(ms) {
  if (!Number.isFinite(ms)) return 0;
  return Math.min(MAX_WAIT_MS, Math.max(0, Math.round(ms)));
}

export function formatWait(ms, t, locale) {
  const num = (n) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n);
  const s = ms / 1000;
  if (s < 60) return t("{n} s", { n: num(s) });
  if (s < 3600) {
    const m = Math.floor(s / 60);
    const rest2 = Math.round(s - m * 60);
    return rest2 ? `${t("{n} min", { n: num(m) })} ${t("{n} s", { n: num(rest2) })}` : t("{n} min", { n: num(m) });
  }
  const h = Math.floor(s / 3600);
  const rest = Math.round((s - h * 3600) / 60);
  return rest ? `${t("{n} h", { n: num(h) })} ${t("{n} min", { n: num(rest) })}` : t("{n} h", { n: num(h) });
}

export function parseWait(text) {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hrs|hours?)?\s*$/i.exec(text);
  if (!m) return null;
  const n = Number((m[1] ?? "").replace(",", "."));
  const unit = (m[2] ?? "s").toLowerCase();
  const factor = unit.startsWith("h") ? 3600000 : unit.startsWith("m") ? 60000 : 1000;
  return clampWait(n * factor);
}

const results = new Map();
const listeners = new Set();
let snapshot = new Map();
function emit() {
  snapshot = new Map(results);
  for (const l of listeners) l();
}

export function setTestOutcome(id, outcome) {
  if (outcome) results.set(id, outcome);
  else results.delete(id);
  emit();
}

export function useTestOutcomes() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
  );
}

export function outcomeWords(o) {
  if (o.ok) return { label: "Test worked" };
  if (o.status === null) {
    const e = (o.error ?? "").toUpperCase();
    if (e.includes("ERR_CONNECTION_REFUSED")) return { label: "Nothing answered" };
    if (e.includes("ERR_NAME_NOT_RESOLVED") || e.includes("ERR_ADDRESS_UNREACHABLE")) {
      return { label: "Address not found" };
    }
    if (e.includes("TIMED_OUT") || e.includes("TIMEOUT")) return { label: "No answer" };
    if (e.includes("ERR_CERT")) return { label: "Certificate problem" };
    if (e.includes("URL MUST BE HTTP") || e.includes("INVALID URL")) return { label: "Not a valid address" };
    return { label: "Couldn't reach it" };
  }
  const s = o.status;
  if (s === 404) return { label: "Address not found ({status})", params: { status: s } };
  if (s === 401 || s === 403) return { label: "Not allowed ({status})", params: { status: s } };
  if (s === 405) return { label: "Wrong way to send ({status})", params: { status: s } };
  if (s === 400 || s === 422) return { label: "Your tool said no ({status})", params: { status: s } };
  if (s >= 500) return { label: "Your tool had a problem ({status})", params: { status: s } };
  return { label: "Answered {status}", params: { status: s } };
}

export function outcomeDetail(o) {
  if (o.status === null) return o.error ?? "";
  return `${o.status}${o.statusText ? ` ${o.statusText}` : ""}`;
}

export function platformOf(m) {
  return m.platform ?? "tiktok";
}

export function splitExt(name) {
  const at = name.lastIndexOf(".");
  if (at <= 0) return { base: name, ext: "" };
  return { base: name.slice(0, at), ext: name.slice(at) };
}

export function formatBytes(bytes, locale) {
  const num = (n) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n);
  if (bytes < 1024) return `${num(bytes)} B`;
  if (bytes < 1024 * 1024) return `${num(Math.round(bytes / 1024))} KB`;
  return `${num(bytes / (1024 * 1024))} MB`;
}

export const DEFAULT_PROFILE_ID = "default";

export function profileOf(m) {
  return m.profileId ?? DEFAULT_PROFILE_ID;
}
