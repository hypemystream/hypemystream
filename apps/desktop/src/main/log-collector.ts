import { randomUUID } from "node:crypto";
import path from "node:path";
import { app } from "electron";
import fs from "node:fs";
import { decode, encode } from "@msgpack/msgpack";
import { writeFile } from "node:fs/promises";
import { post } from "./api-client";

const MAX_ENTRIES = 200;
const FLUSH_INTERVAL_MS = 5000;
const MAX_MESSAGE_LEN = 2000;
let sessionId;
let sessionsDir;
let sessionFilePath;
let buffer = [];
let flushTimer = null;
let initialized = false;
let dirty = true;
let flushInFlight = null;
let currentUserId = null;
let currentStreamingSessionId = null;
const sessionDistributors = new Set();

export function initLogCollector() {
  if (initialized) return;
  initialized = true;
  sessionId = randomUUID();
  sessionsDir = path.join(app.getPath("userData"), "sessions");
  sessionFilePath = path.join(sessionsDir, `session-${sessionId}.bin`);
  if (!fs.existsSync(sessionsDir)) {
    fs.mkdirSync(sessionsDir, { recursive: true });
  }
  flushToDisk();
  flushTimer = setInterval(flushToDisk, FLUSH_INTERVAL_MS);
  log("info", "Log collector initialized");
}

export function setUserContext(userId, streamingSessionId) {
  currentUserId = userId;
  if (streamingSessionId !== undefined) {
    currentStreamingSessionId = streamingSessionId;
  }
}

export function setStreamingSession(streamingSessionId) {
  currentStreamingSessionId = streamingSessionId;
}

export function log(level, message, meta) {
  const entry = {
    level,
    message: message.length > MAX_MESSAGE_LEN ? message.slice(0, MAX_MESSAGE_LEN) : message,
    timestamp: new Date().toISOString(),
    meta,
  };
  buffer.push(entry);
  dirty = true;
  if (buffer.length > MAX_ENTRIES) {
    buffer = buffer.slice(buffer.length - MAX_ENTRIES);
  }
}

export function getRecentLogs(limit = 40) {
  if (!initialized) return { sessionId: null, entries: [] };
  return { sessionId, entries: buffer.slice(-limit) };
}

export function noteSessionDistributor(distributor) {
  if (sessionDistributors.has(distributor)) return;
  sessionDistributors.add(distributor);
  dirty = true;
}

export async function flushAndUpload() {
  if (!initialized) return;
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  log("info", "Clean shutdown");
  await flushToDisk();
  await flushToDisk();
  const data = buildSessionData(true);
  await uploadSession(data).catch(() => {});
  try {
    fs.unlinkSync(sessionFilePath);
  } catch {}
}

export function hadUncleanShutdown() {
  const dir2 = path.join(app.getPath("userData"), "sessions");
  try {
    if (!fs.existsSync(dir2)) return false;
    return fs.readdirSync(dir2).some((f) => f.endsWith(".bin"));
  } catch {
    return false;
  }
}

export async function drainCrashedSessions() {
  const dir2 = path.join(app.getPath("userData"), "sessions");
  if (!fs.existsSync(dir2)) return;
  let files;
  try {
    files = fs.readdirSync(dir2).filter((f) => f.endsWith(".bin"));
  } catch {
    return;
  }
  for (const file of files) {
    const filePath2 = path.join(dir2, file);
    try {
      const raw = fs.readFileSync(filePath2);
      const data = decode(raw);
      data.clean = false;
      const result = await uploadSession(data);
      if (result.ok) {
        fs.unlinkSync(filePath2);
        continue;
      }
      const isTransient = result.code === "NETWORK_ERROR" || result.code === "INTERNAL_ERROR";
      if (!isTransient) {
        try {
          fs.unlinkSync(filePath2);
        } catch {}
      }
    } catch {
      try {
        fs.unlinkSync(filePath2);
      } catch {}
    }
  }
}

function buildSessionData(clean) {
  return {
    sessionId,
    appVersion: app.getVersion(),
    platform: `${process.platform}-${process.arch}`,
    clean,
    userId: currentUserId,
    streamingSessionId: currentStreamingSessionId,
    distributors: sessionDistributors.size > 0 ? [...sessionDistributors].sort() : undefined,
    entries: [...buffer],
  };
}
function flushToDisk() {
  if (flushInFlight) return flushInFlight;
  if (!dirty) return Promise.resolve();
  dirty = false;
  const promise = (async () => {
    try {
      const data = buildSessionData(false);
      const encoded = encode(data);
      await writeFile(sessionFilePath, Buffer.from(encoded.buffer, encoded.byteOffset, encoded.byteLength));
    } catch {
      dirty = true;
    } finally {
      flushInFlight = null;
    }
  })();
  flushInFlight = promise;
  return promise;
}

export function flushToDiskSync() {
  if (!initialized) return;
  try {
    const data = buildSessionData(false);
    const encoded = encode(data);
    fs.writeFileSync(sessionFilePath, Buffer.from(encoded.buffer, encoded.byteOffset, encoded.byteLength));
    dirty = false;
  } catch {}
}

async function uploadSession(data) {
  return post("/api/desktop/logs", {
    sessionId: data.sessionId,
    appVersion: data.appVersion,
    platform: data.platform,
    crashed: !data.clean,
    userId: data.userId,
    streamingSessionId: data.streamingSessionId,
    distributors: data.distributors ?? null,
    entries: data.entries,
  });
}
