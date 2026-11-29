import { DEFAULT_WEBHOOK_PROFILE_ID } from "@hms/api-contract";

// ---- out/main/index.js 25410-25456 ----
const DEFAULT_ATTEMPTS = 3;
const DEFAULT_DELAYS_MS = [250, 750];
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

export async function loadWebhookRuntimeConfig(getRequest, options = {}) {
  const [mappingsResult, settingsResult] = await Promise.all([
    getWithRetry(getRequest, "/api/webhook-mappings", options),
    getWithRetry(getRequest, "/api/webhook-settings", options),
  ]);
  if (!mappingsResult.ok) {
    return {
      ...mappingsResult,
      message: `Failed to load webhook mappings: ${mappingsResult.message}`,
    };
  }
  if (!settingsResult.ok) {
    return {
      ...settingsResult,
      message: `Failed to load webhook settings: ${settingsResult.message}`,
    };
  }
  const activeProfileId = settingsResult.data.settings.activeProfile ?? DEFAULT_WEBHOOK_PROFILE_ID;
  return {
    ok: true,
    data: {
      enabled: settingsResult.data.settings.enabled !== "false",
      activeProfileId,
      mappings: mappingsResult.data.mappings.filter((m) => inWebhookProfile(m, activeProfileId)),
    },
  };
}

// ---- out/main/index.js 25458-25460 ----
function inWebhookProfile(m, profileId) {
  return (m.profileId ?? DEFAULT_WEBHOOK_PROFILE_ID) === profileId;
}
