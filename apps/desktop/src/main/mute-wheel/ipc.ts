import { ipcMain } from "electron";
import { IpcChannels } from "../../shared/ipc-channels";
import { get, post, put } from "../api-client";
import { log } from "../log-collector";
import { sendToMainWindow } from "../windows";
import { getMuteWheelEngine } from "./engine";
import { createMuteWheelConfigLoader } from "./loader";
import { muteWheelLivePushSchema } from "@hms/api-contract";

const LIVE_FRAME_TIMEOUT_MS = 5000;

export function registerMuteWheelIpcHandlers() {
  const engine = getMuteWheelEngine();
  const loader = createMuteWheelConfigLoader({
    get,
    apply: (dto) => engine.applyDto(dto),
    setUnavailable: (unavailable) => engine.setUnavailable(unavailable),
    isLive: () => engine.isLive(),
    log,
  });
  engine.configure({
    postFrame: async (frame) => {
      const result = await post(
        "/api/mute-wheel/live",
        { frame },
        {
          timeoutMs: LIVE_FRAME_TIMEOUT_MS,
        },
      );
      if (result.ok) return result.data;
      log("warn", "Mute Wheel: live frame not delivered", { code: result.code });
      return null;
    },
    pushState: (state) => sendToMainWindow(IpcChannels.MUTE_WHEEL_STATE, state),
    pushFrame: (frame) => sendToMainWindow(IpcChannels.MUTE_WHEEL_FRAME, frame),
    now: () => Date.now(),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (timer) => clearTimeout(timer),
    random: Math.random,
    log,
    onSessionStart: () => {
      loader.load().catch(() => {});
    },
  });
  const afterWrite = (result) => {
    if (result.ok) {
      engine.applyDto(result.data);
      if (engine.isLive()) loader.load().catch(() => {});
    }
    return result;
  };
  ipcMain.handle(IpcChannels.MUTE_WHEEL_GET, async () => {
    const result = await get("/api/mute-wheel");
    if (result.ok && !engine.isLive()) engine.applyDto(result.data);
    return result;
  });
  ipcMain.handle(IpcChannels.MUTE_WHEEL_UPDATE, async (_e, input) =>
    afterWrite(await put("/api/mute-wheel", input ?? {})),
  );
  ipcMain.handle(IpcChannels.MUTE_WHEEL_REGENERATE_URL, async () =>
    afterWrite(await post("/api/mute-wheel/regenerate-url")),
  );
  ipcMain.handle(IpcChannels.MUTE_WHEEL_GET_STATE, async () => ({ ok: true, data: engine.state() }));
  ipcMain.handle(IpcChannels.MUTE_WHEEL_CONTROL, async (_e, input) => {
    if (input?.op === "spin") {
      if (input.action !== "mute" && input.action !== "demute" && input.action !== "unmute") {
        return { ok: false, code: "VALIDATION_ERROR", message: "Unknown Mute Wheel spin." };
      }
      if (!engine.isRunning()) {
        return { ok: false, code: "VALIDATION_ERROR", message: "The Mute Wheel isn't running." };
      }
    } else if (input?.op !== "unmute" && input?.op !== "clear-queue") {
      return { ok: false, code: "VALIDATION_ERROR", message: "Unknown Mute Wheel control." };
    }
    return { ok: true, data: engine.control(input) };
  });
  ipcMain.handle(IpcChannels.MUTE_WHEEL_TEST_FRAME, async (_e, input) => {
    const parsed = muteWheelLivePushSchema.safeParse({ frame: input ?? null });
    if (!parsed.success) return { ok: false, code: "VALIDATION_ERROR", message: "Invalid Mute Wheel test frame." };
    return { ok: true, data: { status: engine.testFrame(parsed.data.frame) } };
  });
}
