import { formatMuteSeconds } from "@hms/api-contract";

const MUTE_NOTICE_JUMP_MS = 500;
function agedRemaining(prev, at2) {
  return Math.max(0, prev.muteRemainingMs - Math.max(0, at2 - prev.at));
}

export function muteNoticeFor(prev, next) {
  if (!prev || !next.live) return null;
  const before = prev.live ? agedRemaining(prev, next.at) : 0;
  const hadMute = prev.live && prev.muteRemainingMs > 0;
  if (next.muteRemainingMs > before + MUTE_NOTICE_JUMP_MS) return { kind: "mute", remainingMs: next.muteRemainingMs };
  if (hadMute && next.muteRemainingMs <= 0) return { kind: "finished" };
  return null;
}

export function formatMuteNoticeTime(remainingMs) {
  return formatMuteSeconds(Math.ceil(Math.max(0, remainingMs) / 1000));
}
