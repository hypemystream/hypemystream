import { useState, useEffect } from "react";
import { readShowcase } from "./showcase";
import { t } from "@hms/i18n";
import { IpcError, ApiError } from "@hms/query-client";

const NO_VERSION = { version: null, dev: false, label: null };
let versionCache = null;

export function useAppVersionInfo() {
  const [info, setInfo] = useState(versionCache ?? NO_VERSION);
  useEffect(() => {
    if (versionCache) return;
    let alive = true;
    try {
      window.api
        .getAppVersion()
        .then((v) => {
          versionCache = { version: v.version, dev: v.dev, label: v.dev ? t("DEV MODE") : `v${v.version}` };
          if (alive) setInfo(versionCache);
        })
        .catch(() => undefined);
    } catch {}
    return () => {
      alive = false;
    };
  }, []);
  return info;
}

export function platformLabel() {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const arch = /\b(x64|Win64|x86_64|amd64)\b/i.test(ua) ? "x64" : /\barm64|aarch64\b/i.test(ua) ? "arm64" : "";
  const os = /Windows/i.test(ua)
    ? "Windows"
    : /Mac OS X|Macintosh/i.test(ua)
      ? "macOS"
      : /Linux/i.test(ua)
        ? "Linux"
        : "";
  return [os, arch].filter(Boolean).join(" ");
}

const OFF = { state: "disconnected", gameId: null, startedAt: null };

export function isLiveOn(snapshot) {
  return snapshot.state !== "disconnected";
}

export function useLiveSnapshot() {
  const [snap, setSnap] = useState(OFF);
  useEffect(() => {
    let alive = true;
    const cleanups = [];
    const merge = (next) => {
      if (alive) setSnap((prev) => ({ ...prev, ...next }));
    };
    try {
      window.api
        .getLiveStatus()
        .then((r) => {
          if (r.ok) merge({ state: r.data.state, gameId: r.data.gameId ?? null });
        })
        .catch(() => undefined);
      cleanups.push(window.api.onLiveStatus((s2) => merge({ state: s2.state, gameId: s2.gameId ?? null })));
      window.api
        .getLiveStats()
        .then((r) => {
          if (r.ok) merge({ startedAt: r.data.startedAt ?? null });
        })
        .catch(() => undefined);
      cleanups.push(window.api.onLiveStats((s2) => merge({ startedAt: s2.startedAt ?? null })));
    } catch {}
    return () => {
      alive = false;
      for (const c of cleanups) {
        try {
          c();
        } catch {}
      }
    };
  }, []);
  return snap;
}

function pad(n) {
  return n < 10 ? `0${n}` : String(n);
}

export function useElapsed(startedAt) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);
  if (!startedAt) return null;
  const s2 = Math.max(0, Math.floor((now - startedAt) / 1000));
  const h = Math.floor(s2 / 3600);
  const m2 = Math.floor((s2 % 3600) / 60);
  return h ? `${h}:${pad(m2)}:${pad(s2 % 60)}` : `${m2}:${pad(s2 % 60)}`;
}

export function showcaseName(gameId) {
  if (!gameId) return null;
  return readShowcase().find((g) => g.id === gameId)?.name ?? null;
}

export function errorFacts(error2) {
  if (error2 instanceof IpcError) {
    return { code: error2.code, message: error2.message, requestId: error2.requestId ?? null, name: null };
  }
  if (error2 instanceof Error) return { code: null, message: error2.message, requestId: null, name: error2.name };
  return { code: null, message: String(error2), requestId: null, name: null };
}

export function errorLine(facts) {
  if (facts.code) return `${facts.code} — ${facts.message}`;
  if (facts.name && facts.name !== "Error") return `${facts.name}: ${facts.message}`;
  return facts.message;
}

const CONNECTION_RE = /ERR_|fetch failed|failed to fetch|network|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|timed? out/i;
function isConnectionError(error2) {
  if (error2 instanceof IpcError && error2.code === "NETWORK_ERROR") return true;
  if (error2 instanceof IpcError) return false;
  const message = error2 instanceof Error ? error2.message : String(error2);
  if (/dynamically imported module|ChunkLoadError|Loading chunk/i.test(message)) return false;
  return CONNECTION_RE.test(message);
}
function isServerError(error2) {
  return (
    (error2 instanceof IpcError && error2.code === "SERVER_ERROR") ||
    (error2 instanceof ApiError && error2.status >= 500)
  );
}

export function classifyError(error2) {
  if (isServerError(error2)) return "server";
  if (isConnectionError(error2)) return "net";
  return "bug";
}

export function reportCaughtError(error2, where) {
  try {
    const facts = errorFacts(error2);
    window.api.reportError({
      kind: "error",
      message: `[${where}] ${errorLine(facts)}${facts.requestId ? ` (request ${facts.requestId})` : ""}`.slice(0, 2000),
      stack: error2 instanceof Error ? error2.stack?.slice(0, 4000) : undefined,
      source: where,
    });
  } catch {}
}

export async function probeServers() {
  try {
    const result = await window.api.getBanner();
    if (result.ok) return true;
    return result.code !== "NETWORK_ERROR" && result.code !== "SERVER_ERROR";
  } catch {
    return false;
  }
}

export async function copyText(text2) {
  try {
    const r = await window.api.copyText(text2);
    if (r.ok) return true;
  } catch {}
  try {
    await navigator.clipboard.writeText(text2);
    return true;
  } catch {
    return false;
  }
}

export function clockTime(date, locale) {
  try {
    return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(date);
  } catch {
    return date.toLocaleTimeString();
  }
}

export function whenLabel(date, locale) {
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return t("Today at {time}", { time: clockTime(date, locale) });
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);
  } catch {
    return date.toLocaleString();
  }
}
