import { DEFAULT_TTS_VOICE_ID, DEFAULT_TTS_LANGUAGE } from "./tts-voices";

export const DEFAULT_TTS_SETTINGS = {
  enabled: false,
  voice: DEFAULT_TTS_VOICE_ID,
  voiceLocked: false,
  effectiveVoice: DEFAULT_TTS_VOICE_ID,
  language: DEFAULT_TTS_LANGUAGE,
  minMessageLength: 2,
  volume: 0.8,
  allowedUsers: "all",
  fanClubMinLevel: 1,
  allowModerators: false,
  userCooldownMs: 5000,
  maxCommentLength: 280,
  blockLetterSpam: false,
  blockMentions: false,
  blockedWords: [],
  randomMode: false,
  playbackGapMs: 1000,
  requirePrefix: false,
  commandPrefix: "!",
};
