// ---- out/renderer/assets/index-_s79SbiJ.js 189904-189920 ----
const RENDERER_CRASH_HASH_KEY = "qs-crash";

export function decodeRendererCrash(hash) {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const prefix = `${RENDERER_CRASH_HASH_KEY}=`;
  if (!raw.startsWith(prefix)) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw.slice(prefix.length)));
    if (typeof parsed.reason !== "string" || typeof parsed.at !== "number") return null;
    return {
      reason: parsed.reason.slice(0, 64),
      exitCode: typeof parsed.exitCode === "number" ? parsed.exitCode : null,
      at: parsed.at,
    };
  } catch {
    return null;
  }
}

// ---- out/main/index.js 31910-31913 ----
// (declarations present only in out/main/index.js copy)
export function encodeRendererCrash(info) {
  return `${RENDERER_CRASH_HASH_KEY}=${encodeURIComponent(JSON.stringify(info))}`;
}
