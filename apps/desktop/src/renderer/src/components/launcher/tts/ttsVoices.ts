import { TTS_VOICES, RANDOM_MODE_VOICE_IDS, findVoiceById, TTS_LANGUAGES } from "../../../../../shared/tts-voices";
import { giftMarketFlagUrl } from "../../../lib/gift-flags";

export const VOICE_KINDS = ["Standard", "Character", "Disney", "Seasonal", "Singing", "Other"];

const KIND_ICONS = {
  Standard: "one",
  Character: "mask",
  Disney: "sparkle",
  Seasonal: "snow",
  Singing: "note",
  Other: "mic",
};

export function kindIcon(kind) {
  return KIND_ICONS[kind] ?? "mic";
}

const LANGUAGE_FLAGS = {
  en: "US",
  fr: "FR",
  de: "DE",
  es: "ES",
  pt: "BR",
  id: "ID",
  jp: "JP",
  kr: "KR",
};

export function languageFlag(code) {
  return giftMarketFlagUrl(LANGUAGE_FLAGS[code] ?? "");
}

const VOICE_FLAG_PREFIXES = [
  ["en_us_", "US"],
  ["en_au_", "AU"],
  ["en_uk_", "GB"],
  ["es_mx_", "MX"],
  ["es_", "ES"],
  ["fr_", "FR"],
  ["de_", "DE"],
  ["br_", "BR"],
  ["id_", "ID"],
  ["jp_", "JP"],
  ["kr_", "KR"],
];

export function voiceFlag(voice) {
  if (voice.category !== "Standard") return null;
  const hit = VOICE_FLAG_PREFIXES.find(([prefix]) => voice.id.startsWith(prefix));
  return hit ? giftMarketFlagUrl(hit[1]) || null : null;
}

export function voiceInitials(label) {
  const words = label
    .replace(/[()]/g, "")
    .split(/[\s-]+/)
    .filter(Boolean);
  if (words.length === 0) return "?";
  const pair = words.length > 1 && /^[A-Z0-9]/.test(words[1]);
  return (pair ? words[0][0] + words[1][0] : Array.from(words[0])[0]).toUpperCase();
}

const INITIAL_VOICES = TTS_VOICES.filter((v) => !voiceFlag(v));

export function voiceTone(voice) {
  const at = INITIAL_VOICES.findIndex((v) => v.id === voice.id);
  return ((at < 0 ? 0 : at) % 4) + 1;
}

export function nameTone(name) {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return (h % 4) + 1;
}

export const RANDOM_POOL = RANDOM_MODE_VOICE_IDS.map((id) => findVoiceById(id)).filter((v) => Boolean(v));

export function isInRandomPool(voiceId) {
  return RANDOM_MODE_VOICE_IDS.includes(voiceId);
}

export function languageLabel(code) {
  return TTS_LANGUAGES.find((l) => l.code === code)?.label ?? "English";
}

export const LANGUAGES_BY_SIZE = TTS_LANGUAGES.map((l) => ({
  code: l.code,
  label: l.label,
  count: TTS_VOICES.filter((v) => v.language === l.code).length,
})).sort((a, b) => b.count - a.count);

export const VOICE_TOTAL = TTS_VOICES.length;

export function voiceChoiceTier(tiers) {
  for (const tier of tiers ?? []) {
    if (tier.roleKey === "everyone") continue;
    const cap = tier.limits.ttsVoices;
    if (cap === null || (typeof cap === "number" && cap > 1)) return tier.label;
  }
  return null;
}

export function hideLockedVoices(settings, upgrade) {
  return settings.voiceLocked && !(upgrade?.paymentsEnabled ?? false);
}

export function pickRandom(list, random = Math.random) {
  if (list.length === 0) return undefined;
  return list[Math.floor(random() * list.length)];
}
