import { FLAGS, coerceFlagValue } from "@hms/feature-flags";

const DEFAULT_ATTEMPTS = 3;
const DEFAULT_DELAYS_MS = [250, 750];
let snapshot = null;
const listeners = new Set();
let sessionUserId = null;
let sessionGeneration = 0;
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function overrides() {
  return {};
}

export function getFlag(key) {
  const definition = FLAGS[key];
  const override = overrides()[key];
  if (override !== undefined) return override;
  const served = snapshot?.flags[key];
  const value = served === undefined ? null : coerceFlagValue(definition, served);
  return value ?? definition.default;
}

export function isEnabled(key) {
  return getFlag(key) === true;
}

function notify() {
  for (const listener of listeners) listener(snapshot);
}
function sameFlags(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if (a[key] !== b[key]) return false;
  return true;
}
async function getWithRetry(getRequest, path, options) {
  const attempts = Math.max(1, options.attempts ?? DEFAULT_ATTEMPTS);
  const delaysMs = options.delaysMs ?? DEFAULT_DELAYS_MS;
  let result = await getRequest(path);
  for (let attempt = 1; attempt < attempts && !result.ok; attempt++) {
    if (result.code === "UNAUTHORIZED" || result.code === "FORBIDDEN") return result;
    await delay(delaysMs[Math.min(attempt - 1, delaysMs.length - 1)] ?? 0);
    result = await getRequest(path);
  }
  return result;
}

export async function loadFeatureFlags(getRequest, options = {}) {
  const generation = sessionGeneration;
  const result = await getWithRetry(getRequest, "/api/feature-flags", options);
  if (generation !== sessionGeneration) {
    return {
      ok: false,
      code: "SESSION_CHANGED",
      message: "Feature flags response discarded: the session changed while the request was in flight.",
    };
  }
  if (!result.ok) return { ...result, message: `Failed to load feature flags: ${result.message}` };
  const next = {
    flags: { ...result.data.flags },
    revision: result.data.revision,
    fetchedAt: new Date().toISOString(),
  };
  const changed = snapshot === null || snapshot.revision !== next.revision || !sameFlags(snapshot.flags, next.flags);
  snapshot = next;
  if (changed) notify();
  return { ok: true, data: next };
}

export function getFeatureFlagsRevision() {
  return snapshot?.revision ?? null;
}

export function setFeatureFlagUser(userId) {
  if (userId !== null && userId === sessionUserId) return;
  sessionUserId = userId;
  sessionGeneration += 1;
  if (snapshot === null) return;
  snapshot = null;
  notify();
}

export function clearFeatureFlags() {
  setFeatureFlagUser(null);
}

export function onFeatureFlagsChanged(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getRendererFlagSnapshot() {
  const flags = {};
  for (const key of Object.keys(FLAGS)) flags[key] = getFlag(key);
  return { flags, revision: snapshot?.revision ?? "defaults" };
}
