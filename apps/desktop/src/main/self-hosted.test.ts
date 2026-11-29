import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { handleLocalApiRequest, resetLocalUnlimitedState, SELF_HOSTED_UNAVAILABLE } from "./local-dev-api";

const DESKTOP = join(__dirname, "../..");
const CLOUD_HOSTS = /(?:api|tts|api\.staging)\.hypemystream\.com|supabase\.co/;

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx|html)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

beforeEach(() => resetLocalUnlimitedState());

describe("self-hosted build: no HypeMyStream cloud", () => {
  it("names the cloud API only in code that runs with HMS_CLOUD=1", () => {
    const files = sourceFiles(join(DESKTOP, "src"))
      .filter((path) => CLOUD_HOSTS.test(readFileSync(path, "utf8")))
      .map((path) => relative(DESKTOP, path).split("\\").join("/"))
      .sort();
    // api-client: the cloud base (local mode answers in-process); tts-service: the cloud TTS (local mode uses the
    // OS voices); hms-remote: hosted /play games (cloud mode; local mode serves them from 127.0.0.1).
    expect(files).toEqual([
      "src/main/api-client.ts",
      "src/main/engines/hms-remote/handler.ts",
      "src/main/tts/tts-service.ts",
    ]);
  });

  it("keeps cloud hosts out of the renderer CSP", () => {
    for (const page of ["index.html", "obs-overlay.html"]) {
      const html = readFileSync(join(DESKTOP, "src/renderer", page), "utf8");
      const csp = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1];
      expect(csp, page).toBeTruthy();
      expect(csp).not.toMatch(/hypemystream|supabase/);
    }
  });

  it("publishes update metadata to GitHub Releases, not the cloud update feed", () => {
    const config = readFileSync(join(DESKTOP, "electron-builder.yml"), "utf8");
    expect(config).not.toMatch(/hypemystream\.com/);
    expect(config).toMatch(/publish:\n {2}provider: github\n {2}owner: hypemystream\n {2}repo: hypemystream/);
  });

  it("answers cloud-only features with a clear error instead of pretending", async () => {
    const calls = [
      ["POST", "/api/bug-reports", { description: "x" }],
      ["POST", "/api/mapping-shares", { gameId: "g" }],
      ["GET", "/api/mapping-shares/lookup?code=ABC"],
      ["POST", "/api/game-session/token", { gameId: "game-hms-dropper-remote" }],
      ["GET", "/api/minecraft/link"],
      ["POST", "/api/minecraft/dispatch", { gameId: "g", command: "c" }],
      ["GET", "/api/roblox-link?gameId=g"],
      ["GET", "/api/roblox-heartbeat?gameId=g"],
    ];
    for (const [method, path, body] of calls) {
      const result = await handleLocalApiRequest(method, path, body);
      expect(result, `${method} ${path}`).toMatchObject({ ok: false, code: SELF_HOSTED_UNAVAILABLE });
      expect(result.message).toMatch(/isn't available in the self-hosted version\.$/);
    }
  });

  it("still serves news, changelogs and the ticket list locally (empty)", async () => {
    expect(await handleLocalApiRequest("GET", "/api/news")).toEqual({ ok: true, data: { news: [] } });
    expect(await handleLocalApiRequest("GET", "/api/changelogs")).toEqual({ ok: true, data: { changelogs: [] } });
    expect(await handleLocalApiRequest("GET", "/api/tickets")).toMatchObject({ ok: true, data: { tickets: [] } });
  });
});
