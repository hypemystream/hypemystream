import { unwrapIpc, IpcError } from "@hms/query-client";

export async function loginRequest(input) {
  return unwrapIpc(await window.api.login(input)).user;
}

export async function signupRequest(input) {
  return unwrapIpc(await window.api.signUp(input)).user;
}

export async function forgotRequest(email) {
  unwrapIpc(await window.api.forgotPassword({ email }));
}

export async function resetRequest(input) {
  unwrapIpc(await window.api.resetPassword(input));
}

const TRANSPORT_RE = /ERR_|fetch failed|failed to fetch|network|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|timed? out/i;

export function toAuthFailure(err) {
  const message = err instanceof Error ? err.message : String(err);
  const code = err instanceof IpcError ? err.code : null;
  const base = { message, waitSeconds: null };
  switch (code) {
    case "INVALID_CREDENTIALS":
      return { ...base, kind: "cred" };
    case "NETWORK_ERROR":
      return { ...base, kind: "offline" };
    case "SERVER_ERROR":
      return { ...base, kind: "server" };
    case "VALIDATION_ERROR":
      return { ...base, kind: "validation" };
    case "RESET_FAILED":
      return { ...base, kind: "reset-link" };
    case "RATE_LIMITED": {
      const m2 = /(\d+)\s*sec/i.exec(message);
      return { ...base, kind: "rate", waitSeconds: m2 ? Number(m2[1]) : null };
    }
    default:
      if (!code && TRANSPORT_RE.test(message)) return { ...base, kind: "offline" };
      return { ...base, kind: "other" };
  }
}
