import { app, net, session } from "electron";
import { newRequestId, REQUEST_ID_HEADER } from "./request-id";
import { handleLocalApiRequest, isLocalUnlimitedEnabled } from "./local-dev-api";

function resolveApiBaseUrl() {
  const runtimeOverride = process.env.RARVIBE_API_URL;
  if (runtimeOverride) return runtimeOverride;
  const buildTimeUrl = "https://api.hypemystream.com";
  return buildTimeUrl;
}
export const API_BASE_URL = resolveApiBaseUrl();
const APP_VERSION_HEADER = "x-app-version";
export const PROTOCOL_SCHEME = API_BASE_URL.includes("staging") ? "hypemystream-staging" : "hypemystream";
async function request(method, path, body, opts) {
  const controller = opts?.timeoutMs ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), opts?.timeoutMs) : undefined;
  const requestId = newRequestId();
  try {
    if (isLocalUnlimitedEnabled()) {
      const result = await handleLocalApiRequest(method, path, body);
      return result.ok ? result : { ...result, requestId };
    }
    const options = {
      method,
      // App version on every request: the server evaluates feature-flag `minAppVersion` rules from it
      // (apps/api/lib/feature-flags/resolve.ts), so any endpoint can gate on the running desktop build.
      headers: {
        "Content-Type": "application/json",
        [REQUEST_ID_HEADER]: requestId,
        [APP_VERSION_HEADER]: app.getVersion(),
      },
      signal: controller?.signal,
    };
    if (body !== undefined) {
      options.body = JSON.stringify(body);
    }
    const response = await net.fetch(`${API_BASE_URL}${path}`, options);
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      return {
        ok: false,
        code: "SERVER_ERROR",
        message: `Server error: ${response.status} ${response.statusText}`,
        requestId,
      };
    }
    const json = await response.json();
    if (json.ok && json.data !== undefined) {
      return { ok: true, data: json.data };
    }
    return {
      ok: false,
      code: json.error?.code ?? "UNKNOWN",
      message: json.error?.message || "Unknown error",
      requestId,
    };
  } catch (err) {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message: err instanceof Error ? err.message || "Network request failed" : "Network request failed",
      requestId,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
const SESSION_COOKIE_NAME = "rv_session";

export async function hasSessionCookie() {
  try {
    const cookies = await session.defaultSession.cookies.get({ url: API_BASE_URL, name: SESSION_COOKIE_NAME });
    return cookies.length > 0;
  } catch {
    return true;
  }
}

export async function clearSessionCookie() {
  try {
    await session.defaultSession.cookies.remove(API_BASE_URL, SESSION_COOKIE_NAME);
  } catch {}
}

export function post(path, body, opts) {
  return request("POST", path, body, opts);
}

export function get(path, opts) {
  return request("GET", path, undefined, opts);
}

export function put(path, body) {
  return request("PUT", path, body);
}

export function del(path) {
  return request("DELETE", path);
}

export function patch(path, body) {
  return request("PATCH", path, body);
}

export const apiClient = Object.freeze(
  Object.defineProperty(
    {
      __proto__: null,
      API_BASE_URL,
      APP_VERSION_HEADER,
      PROTOCOL_SCHEME,
      clearSessionCookie,
      del,
      get,
      hasSessionCookie,
      patch,
      post,
      put,
    },
    Symbol.toStringTag,
    { value: "Module" },
  ),
);
