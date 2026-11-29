import { useSyncExternalStore } from "react";

export const MEASURED_KINDS = [
  "off",
  "connecting",
  "err-offline",
  "err-notfound",
  "err-generic",
  "live",
  "reconnecting",
];

export function capsuleKind(live, handle2, error2) {
  if (live.state === "connected") return "live";
  if (live.state === "reconnecting") return "reconnecting";
  if (live.isConnecting) return "connecting";
  if (error2) return errorKind(error2);
  return handle2 ? "off" : "nohandle";
}

function errorKind(message) {
  if (/not online|isn't online|not live\b/i.test(message)) return "err-offline";
  if (/user not found|invalid tiktok username|twitch channel not found/i.test(message)) return "err-notfound";
  return "err-generic";
}

export function formatDuration(ms2) {
  const total = Math.max(0, Math.floor(ms2 / 1000));
  const h = Math.floor(total / 3600);
  const m2 = Math.floor((total % 3600) / 60);
  const s2 = total % 60;
  const mm = String(m2).padStart(h > 0 ? 2 : 1, "0");
  return h > 0 ? `${h}:${mm}:${String(s2).padStart(2, "0")}` : `${mm}:${String(s2).padStart(2, "0")}`;
}

export function giftUnitKey(unit) {
  switch (unit) {
    case "jewels":
      return "Jewels this stream";
    case "bits":
      return "Bits this stream";
    case "kicks":
      return "Kicks this stream";
    case "currency":
      return "Gift value this stream";
    default:
      return "Diamonds this stream";
  }
}

const TIKTOK_HANDLE = /^[a-zA-Z0-9_.]{2,24}$/;

export function cleanHandle(raw) {
  return raw.trim().replace(/^@/, "");
}

export function isValidHandle(platform, raw) {
  const handle2 = cleanHandle(raw);
  if (!handle2) return false;
  return platform === "tiktok" ? TIKTOK_HANDLE.test(handle2) : !/\s/.test(handle2);
}

export function updateView(state2) {
  switch (state2?.state) {
    case "available":
      return { kind: "downloading", version: state2.info.version, percent: 0 };
    case "downloading":
      return {
        kind: "downloading",
        version: state2.info.version,
        percent: Math.max(0, Math.min(100, Math.round(state2.info.percent))),
      };
    case "downloaded":
      return { kind: "ready", version: state2.info.version };
    case "error":
      return { kind: "failed", message: state2.message };
    default:
      return null;
  }
}

export function bannerTone(type2) {
  return type2 === "critical" || type2 === "warning" ? type2 : "info";
}

export function pickNotice(update, banner, state) {
  let updateRank = null;
  if (update?.kind === "failed" && state.failDismissed !== update.message) updateRank = 1;
  if (update?.kind === "ready" && state.laterVersion !== update.version) updateRank = 2;
  if (update?.kind === "downloading" && !state.downloadHidden) updateRank = 5;
  if (updateRank !== null && state.promoted) updateRank = -1;
  let bannerRank = null;
  if (banner?.message.trim() && !state.dismissedBanners.includes(banner.message)) {
    const tone = bannerTone(banner.type);
    bannerRank = tone === "critical" ? 0 : tone === "warning" ? 3 : 4;
  }
  let rail = null;
  if (updateRank !== null && (bannerRank === null || updateRank < bannerRank)) rail = "update";
  else if (bannerRank !== null) rail = "banner";
  const failClosed = update?.kind === "failed" && state.failDismissed === update.message;
  const chip = update && rail !== "update" && !failClosed ? update : null;
  return { rail, chip };
}

const DISMISSED_KEY = "hms:dismissedNotices";
function readDismissed() {
  try {
    const raw = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}
let noticeState = {
  laterVersion: null,
  downloadHidden: false,
  failDismissed: null,
  promoted: false,
  dismissedBanners: readDismissed(),
  bars: 0,
};
const listeners = new Set();
function setNoticeState(patch) {
  noticeState = { ...noticeState, ...patch };
  for (const listener of listeners) listener();
}
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNoticeState() {
  return useSyncExternalStore(subscribe, () => noticeState);
}

export const noticeActions = {
  later: (version) => setNoticeState({ laterVersion: version, promoted: false }),
  hideDownload: () => setNoticeState({ downloadHidden: true, promoted: false }),
  closeFailure: (message) => setNoticeState({ failDismissed: message, promoted: false }),
  /** The bar chip: bring the update notice back, in front of anything else. */
  promote: () => setNoticeState({ laterVersion: null, downloadHidden: false, failDismissed: null, promoted: true }),
  dismissBanner: (message) => {
    const dismissedBanners = [message, ...noticeState.dismissedBanners.filter((m2) => m2 !== message)].slice(0, 20);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(dismissedBanners));
    } catch {}
    setNoticeState({ dismissedBanners });
  },
  barMounted: () => {
    setNoticeState({ bars: noticeState.bars + 1 });
    return () => setNoticeState({ bars: noticeState.bars - 1 });
  },
};

export function splitBannerLink(message) {
  const match = message.match(
    /(?:^|\s)((?:https?:\/\/)[^\s]+|(?:[a-z0-9-]+\.)+(?:com|gg|net|org|io|app|tv|co)(?:\/[^\s]*)?)/i,
  );
  if (!match || match.index === undefined) return { text: message, url: null, label: null };
  const raw = match[1].replace(/[).,!?]+$/, "");
  const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return { text: message, url: null, label: null };
  }
  const start = match.index + match[0].indexOf(match[1]);
  const before = message
    .slice(0, start)
    .replace(/[\s:–—-]+$/, "")
    .trimEnd();
  const after = message.slice(start + raw.length).trim();
  const label2 = /discord/i.test(host) ? "discord" : host;
  if (after && !/^[.!?]*$/.test(after)) {
    return {
      text: `${message.slice(0, start)}${raw.replace(/^https?:\/\//i, "")}${message.slice(start + raw.length)}`,
      url,
      label: label2,
    };
  }
  const text2 = before && !/[.!?]$/.test(before) ? `${before}.` : before;
  return { text: text2 || host, url, label: label2 };
}
