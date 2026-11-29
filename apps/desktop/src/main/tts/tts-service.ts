import { net } from "electron";
import { log } from "../log-collector";
import { newRequestId, REQUEST_ID_HEADER } from "../request-id";
import { reportTtsGeneration } from "../telemetry/usage-reporter";
import { isLocalUnlimitedEnabled } from "../local-dev-api";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const REQUEST_TIMEOUT_MS = 15000;
const BUILD_TIME_TTS_URL = "https://tts.hypemystream.com";
// Cloud mode only (HMS_CLOUD=1): the service token is supplied at runtime, never committed.
const TTS_TOKEN = process.env.HMS_TTS_TOKEN ?? "";
function resolveTtsBaseUrl() {
  const runtimeOverride = process.env.RARVIBE_TTS_URL;
  if (runtimeOverride) return runtimeOverride;
  return BUILD_TIME_TTS_URL;
}

// Windows SAPI via PowerShell; the text and output path go through env vars so nothing is interpolated into the script.
const WINDOWS_TTS_SCRIPT =
  "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; " +
  "if ($env:HMS_LOCAL_TTS_VOICE) { $s.SelectVoice($env:HMS_LOCAL_TTS_VOICE) }; " +
  "$s.SetOutputToWaveFile($env:HMS_TTS_OUT); $s.Speak($env:HMS_TTS_TEXT); $s.Dispose()";

/**
 * Arguments for macOS `say`. The text is read from a file (`-f`), never passed as an argument: chat messages come
 * from viewers, and one starting with "-" would otherwise be parsed as an option (`-f/some/file`, `--output-file=`).
 */
export function macSayArgs(output, textFile, voice) {
  const args = ["-o", output, "--data-format=LEI16@22050"];
  if (voice) args.push("-v", voice);
  args.push("-f", textFile);
  return args;
}

/** Offline TTS with the operating system's own voices: macOS `say`, Windows SAPI. */
async function generateLocalTts(rawText, record) {
  const directory = await mkdtemp(path.join(tmpdir(), "hms-local-tts-"));
  const output = path.join(directory, "speech.wav");
  try {
    if (process.platform === "win32") {
      await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", WINDOWS_TTS_SCRIPT], {
        timeout: REQUEST_TIMEOUT_MS,
        windowsHide: true,
        env: { ...process.env, HMS_TTS_OUT: output, HMS_TTS_TEXT: rawText },
      });
    } else {
      const textFile = path.join(directory, "speech.txt");
      await writeFile(textFile, rawText, "utf8");
      const args = macSayArgs(output, textFile, process.env.HMS_LOCAL_TTS_VOICE);
      await execFileAsync("/usr/bin/say", args, { timeout: REQUEST_TIMEOUT_MS, maxBuffer: 1024 * 1024 });
    }
    const wav = await readFile(output);
    record(true);
    return { ok: true, base64: wav.toString("base64") };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log("warn", "Local TTS failed", { error: message });
    record(false, message);
    return { ok: false, error: "Local TTS generation failed" };
  } finally {
    await rm(directory, { recursive: true, force: true }).catch(() => {});
  }
}

export async function generateTts(rawText, voice) {
  if (!rawText) return { ok: false, error: "Empty text" };
  const record = (success, error) => {
    reportTtsGeneration({ voice, charCount: rawText.length, success, error: error ?? null });
  };
  if (isLocalUnlimitedEnabled()) {
    if (process.platform === "darwin" || process.platform === "win32") return generateLocalTts(rawText, record);
    record(false, "Local TTS is only available on macOS and Windows");
    return { ok: false, error: "Local TTS is only available on macOS and Windows" };
  }
  let baseUrl;
  try {
    baseUrl = resolveTtsBaseUrl();
  } catch (err) {
    log("error", "TTS: misconfigured", { error: err instanceof Error ? err.message : String(err) });
    return { ok: false, error: "TTS not configured" };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const requestId = newRequestId();
  try {
    const response = await net.fetch(`${baseUrl}/api/generation`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(TTS_TOKEN ? { Authorization: `Bearer ${TTS_TOKEN}` } : {}),
        [REQUEST_ID_HEADER]: requestId,
      },
      body: JSON.stringify({ text: rawText, voice }),
      signal: controller.signal,
    });
    if (!response.ok) {
      log("warn", "TTS: endpoint returned non-OK", { status: response.status, requestId });
      record(false, `HTTP ${response.status}`);
      return { ok: false, error: `TTS generation failed (HTTP ${response.status})` };
    }
    const json = await response.json();
    if (!json.data) {
      log("warn", "TTS: endpoint returned no data", { requestId });
      record(false, "Empty response");
      return { ok: false, error: "TTS generation failed" };
    }
    record(true);
    return { ok: true, base64: json.data };
  } catch (err) {
    log("warn", "TTS: fetch failed", { error: err instanceof Error ? err.message : String(err), requestId });
    record(false, err instanceof Error ? err.message : String(err));
    return { ok: false, error: "TTS generation failed" };
  } finally {
    clearTimeout(timer);
  }
}
