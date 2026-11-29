import { hasMention, findBlockedWord, compileBlockedWords } from "../../../../../shared/tts-filters";

const LETTER_SPAM = /(.)\1{4,}/;

export function checkMessage(input, s) {
  let raw = input.trim();
  if (!raw) return { kind: "empty" };
  if (s.requirePrefix) {
    const prefix = s.commandPrefix;
    if (!prefix || !raw.startsWith(prefix))
      return { kind: "fail", failure: { step: 1, reason: "no-prefix", prefix }, spoken: raw };
    raw = raw.slice(prefix.length).trimStart();
    if (!raw) return { kind: "fail", failure: { step: 1, reason: "empty-after-prefix", prefix }, spoken: raw };
  }
  if (raw.length < s.minMessageLength)
    return { kind: "fail", failure: { step: 2, reason: "too-short", limit: s.minMessageLength }, spoken: raw };
  if (raw.length > s.maxCommentLength)
    return { kind: "fail", failure: { step: 2, reason: "too-long", limit: s.maxCommentLength }, spoken: raw };
  if (s.blockLetterSpam && LETTER_SPAM.test(raw))
    return { kind: "fail", failure: { step: 3, reason: "letter-spam" }, spoken: raw };
  if (s.blockMentions && hasMention(raw)) return { kind: "fail", failure: { step: 3, reason: "mention" }, spoken: raw };
  const word = findBlockedWord(raw, compileBlockedWords(s.blockedWords));
  if (word !== null) return { kind: "fail", failure: { step: 3, reason: "blocked-word", word }, spoken: raw };
  return { kind: "pass", spoken: raw };
}

export function stepStates(result) {
  if (result.kind === "empty") return ["none", "none", "none"];
  const failedAt = result.kind === "fail" ? result.failure.step : 4;
  return [1, 2, 3].map((n) => (n < failedAt ? "pass" : n === failedAt ? "fail" : "none"));
}

export function formatSeconds(ms) {
  return String(Math.round((ms / 1000) * 100) / 100);
}
