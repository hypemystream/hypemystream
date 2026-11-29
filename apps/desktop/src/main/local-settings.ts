import * as path from "node:path";
import { app } from "electron";
import * as fs from "node:fs";
import { isTikTokRegion } from "../shared/tiktok-region";
import { isLocale } from "@hms/i18n";

const DEFAULTS = {
  jumpscareDisplayMode: "overlay",
  audioOutputDeviceId: null,
  audioOutputDeviceLabel: null,
  language: null,
  tiktokRegion: null,
  normalizeNicknames: true,
  stripEmoji: true,
  tiktokSignApiKey: null,
  tiktokLiveSimulation: false,
};
function settingsFile() {
  return path.join(app.getPath("userData"), "local-settings.json");
}
let cache = null;
function read() {
  const file = settingsFile();
  if (cache?.file === file) return structuredClone(cache.data);
  let data;
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    data = { ...DEFAULTS, ...raw };
  } catch {
    data = { ...DEFAULTS };
  }
  cache = { file, data };
  return structuredClone(data);
}
function write(data) {
  const file = settingsFile();
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  cache = { file, data: { ...data } };
}

export function getJumpscareDisplayMode() {
  return read().jumpscareDisplayMode;
}

export function setJumpscareDisplayMode(mode) {
  const current = read();
  write({ ...current, jumpscareDisplayMode: mode });
}

export function getAudioOutputPreference() {
  const current = read();
  return {
    deviceId: typeof current.audioOutputDeviceId === "string" ? current.audioOutputDeviceId : null,
    label: typeof current.audioOutputDeviceLabel === "string" ? current.audioOutputDeviceLabel : null,
  };
}

export function setAudioOutputPreference(deviceId, label) {
  const current = read();
  write({ ...current, audioOutputDeviceId: deviceId, audioOutputDeviceLabel: label });
}

export function getAppLanguage() {
  const stored = read().language;
  if (isLocale(stored)) return stored;
  const osPrefix = app.getLocale().toLowerCase().split(/[-_]/)[0];
  return isLocale(osPrefix) ? osPrefix : "en";
}

export function setAppLanguage(language) {
  const current = read();
  write({ ...current, language });
}

export function getTikTokRegion() {
  const stored = read().tiktokRegion;
  return isTikTokRegion(stored) ? stored : null;
}

export function setTikTokRegion(region) {
  const current = read();
  write({ ...current, tiktokRegion: region });
}

export function getNicknameSettings() {
  const current = read();
  return {
    // A persisted non-boolean (hand-edited file, older schema) falls back to the default.
    normalizeNicknames:
      typeof current.normalizeNicknames === "boolean" ? current.normalizeNicknames : DEFAULTS.normalizeNicknames,
    stripEmoji: typeof current.stripEmoji === "boolean" ? current.stripEmoji : DEFAULTS.stripEmoji,
  };
}

export function setNormalizeNicknames(value) {
  const current = read();
  write({ ...current, normalizeNicknames: value });
}

export function setStripEmoji(value) {
  const current = read();
  write({ ...current, stripEmoji: value });
}

/** Direct TikTok LIVE (local mode): the streamer's own Euler Stream sign key and the offline simulation switch. */
export function getTikTokLiveSettings() {
  const current = read();
  const key = typeof current.tiktokSignApiKey === "string" ? current.tiktokSignApiKey.trim() : "";
  return { signApiKey: key || null, simulation: current.tiktokLiveSimulation === true };
}

export function setTikTokSignApiKey(key) {
  const current = read();
  write({ ...current, tiktokSignApiKey: key });
}

export function setTikTokLiveSimulation(value) {
  const current = read();
  write({ ...current, tiktokLiveSimulation: value });
}
