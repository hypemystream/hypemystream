import { EventEmitter } from "node:events";
import { LIVE_CAPABILITIES } from "../../shared/game-types";

/** Offline connector: no provider, socket or retry loop. Test events are injected via IPC. */
export class LocalLiveConnector {
  platform = "tiktok";
  capabilities = LIVE_CAPABILITIES.tiktok;
  emitter = new EventEmitter();

  on(event, handler) {
    this.emitter.on(event, handler);
  }

  async connect() {
    if (!this.handle || !this.sessionId) throw new Error("Local simulation session is missing");
  }

  disconnect() {
    this.emitter.removeAllListeners();
  }

  removeAllListeners() {
    this.emitter.removeAllListeners();
  }

  classifyError(error) {
    return error instanceof Error ? error.message : String(error);
  }

  constructor(handle, sessionId) {
    this.handle = handle;
    this.sessionId = sessionId;
  }
}
