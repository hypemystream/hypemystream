const MENTION = /[@＠]\s?[\p{L}\p{N}_.]/u;

export function hasMention(text2) {
  return MENTION.test(text2);
}

const MAX_BLOCKED_WORDS = 200;
const MAX_BLOCKED_WORD_LENGTH = 60;
function normalize(text2) {
  return text2.normalize("NFKC").toLocaleLowerCase();
}

export function parseBlockedWords(text2) {
  const seen = new Set();
  for (const part of text2.split(/[\n,]/)) {
    const entry = normalize(part).replace(/\s+/g, " ").trim().slice(0, MAX_BLOCKED_WORD_LENGTH).trim();
    if (entry) seen.add(entry);
    if (seen.size >= MAX_BLOCKED_WORDS) break;
  }
  return [...seen];
}

export function serializeBlockedWords(words) {
  return words.join("\n");
}

const LETTER_OR_DIGIT = "[\\p{L}\\p{N}]";
function escapeRegExp(text2) {
  return text2.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function compileBlockedWords(words) {
  const parts = words.map((word) => escapeRegExp(word).replace(/ /g, "\\s+")).filter(Boolean);
  if (parts.length === 0) return null;
  parts.sort((a, b) => b.length - a.length);
  return new RegExp(`(?<!${LETTER_OR_DIGIT})(?:${parts.join("|")})(?!${LETTER_OR_DIGIT})`, "iu");
}

export function findBlockedWord(text2, pattern) {
  if (!pattern) return null;
  const match = pattern.exec(normalize(text2));
  return match ? match[0] : null;
}
