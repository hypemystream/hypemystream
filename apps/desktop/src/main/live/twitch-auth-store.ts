import * as path from "node:path";
import { app, safeStorage } from "electron";
import * as fs from "node:fs";
import * as twitchAuth from "./twitch-auth";

export const FILE_NAME = "twitch-auth.json";

export class EncryptedFileTokenStorage {
  memoryFallback = null;
  file() {
    return path.join(app.getPath("userData"), FILE_NAME);
  }
  // PERF TODO (when Twitch is revived — dormant as of 2026-10): every call re-reads the file and runs
  // a synchronous DPAPI decrypt on the main thread (first decrypt can take 10-50ms), and twurple calls
  // this per token request — EventSub fires a burst at connect. Memoize the decrypted record here and
  // invalidate it in save()/clear().
  load() {
    if (!safeStorage.isEncryptionAvailable()) return this.memoryFallback;
    try {
      const raw = JSON.parse(fs.readFileSync(this.file(), "utf8"));
      if (!raw.encrypted) return null;
      return JSON.parse(safeStorage.decryptString(Buffer.from(raw.encrypted, "base64")));
    } catch {
      return null;
    }
  }
  save(record) {
    if (!safeStorage.isEncryptionAvailable()) {
      this.memoryFallback = record;
      return;
    }
    const encrypted = safeStorage.encryptString(JSON.stringify(record)).toString("base64");
    fs.writeFileSync(this.file(), JSON.stringify({ encrypted }));
  }
  clear() {
    this.memoryFallback = null;
    try {
      fs.rmSync(this.file(), { force: true });
    } catch {}
  }
}

export let storage = null;
export let session = null;

export function getTwitchTokenStorage() {
  storage ??= new EncryptedFileTokenStorage();
  return storage;
}

export function getTwitchAuthSession() {
  session ??= new twitchAuth.TwitchDeviceAuthSession(getTwitchTokenStorage());
  return session;
}
