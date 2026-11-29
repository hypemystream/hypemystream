import { getEngineHost } from "../host";
import type { GtaToolLatest } from "../shared/gta-types";

const DEV_C_PAGE_URL = "https://www.dev-c.com/gtav/scripthookv/";
const DEV_C_BASE = "https://www.dev-c.com";

export type ShvSourceErrorCode = "UNREACHABLE" | "PARSE_FAILED";

export class ShvSourceError extends Error {
  readonly code: ShvSourceErrorCode;
  constructor(code: ShvSourceErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = "ShvSourceError";
  }
}

/**
 * Scrape dev-c.com for the latest ScriptHookV download.
 *
 * dev-c.com has no API. We fetch the page, find the first link to a
 * `ScriptHookV_<version>.zip` and treat that as the latest release.
 * If the page is unreachable or the link can't be found, we fail loudly —
 * no fallback to a mirror.
 */
export async function fetchLatestShv(): Promise<GtaToolLatest> {
  let html: string;
  try {
    const res = await getEngineHost().fetch(DEV_C_PAGE_URL, {
      headers: { "User-Agent": "hms-desktop" },
    });
    if (!res.ok) {
      throw new ShvSourceError("UNREACHABLE", `dev-c.com returned ${res.status}`);
    }
    html = await res.text();
  } catch (err) {
    if (err instanceof ShvSourceError) throw err;
    throw new ShvSourceError("UNREACHABLE", err instanceof Error ? err.message : String(err));
  }

  // dev-c.com publishes the main archive at /files/ScriptHookV_<game>_<shv>.zip and a
  // separate SDK at /files/ScriptHookV_SDK_<version>.zip. We want the former — the
  // (?!SDK_) negative lookahead skips the SDK archive. The version capture is whatever
  // dev-c.com puts between the prefix and `.zip`; we treat it as an opaque string for
  // exact-equality comparisons against the on-disk manifest.
  const match = html.match(/href="([^"]*?ScriptHookV_(?!SDK_)([^"]+?)\.zip)"/);
  if (!match) {
    throw new ShvSourceError("PARSE_FAILED", "No ScriptHookV download link found on dev-c.com");
  }
  const href = match[1];
  const version = match[2];
  const rawUrl = href.startsWith("http") ? href : `${DEV_C_BASE}${href.startsWith("/") ? href : `/${href}`}`;
  // Force HTTPS on the final download URL even if the scraped href is an absolute http:// link
  // (dev-c.com supports https) — the archive must not be fetched over plaintext.
  const downloadUrl = rawUrl.replace(/^http:\/\//i, "https://");
  return { version, downloadUrl };
}
