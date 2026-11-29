import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let gameDir: string;

vi.mock("node:https", () => ({ get: vi.fn() }));
vi.mock("node:http", () => ({ get: vi.fn() }));

import * as http from "node:http";
import * as https from "node:https";
import { hashSourceUrl } from "./engines/install-state";
import { runWithEngineHost } from "./host";
import {
  downloadFile,
  downloadFileWithNet,
  resolveModDownloadUrl,
  splitExpectedSha256,
  withExpectedSha256,
} from "./mod-installer";
import { createTestHost, installTestHost } from "./test-support/test-host";

const net = { fetch: vi.fn() };
// The signed-URL exchange is the host's job (desktop: api-client GET /api/games/:id/mod-download).
const signModDownloadUrl = vi.fn();
installTestHost({ net, overrides: { signModDownloadUrl: (gameId) => signModDownloadUrl(gameId) } });

beforeEach(() => {
  gameDir = mkdtempSync(join(tmpdir(), "mod-gamedir-"));
});
afterEach(() => {
  rmSync(gameDir, { recursive: true, force: true });
  vi.clearAllMocks();
});

function mockHttpsGet(statusCode: number, body?: Buffer, headers?: Record<string, string>) {
  vi.mocked(https.get).mockImplementationOnce((_url: unknown, cb: unknown) => {
    const stream = new Readable({
      read() {
        if (body) this.push(body);
        this.push(null);
      },
    });
    const res = Object.assign(stream, { statusCode, headers: headers ?? {} });
    (cb as (r: typeof res) => void)(res);
    return { on: vi.fn() } as unknown as ReturnType<typeof https.get>;
  });
}

// ── downloadFile (the only retained install helper — engine handlers own install/uninstall) ──────

describe("downloadFile", () => {
  it("rejects non-HTTPS URLs", async () => {
    const dest = join(gameDir, "bad.zip");
    await expect(downloadFile("http://insecure.com/mod.zip", dest)).rejects.toThrow("Only HTTPS URLs");
  });

  it("allows a plain-HTTP loopback download in development", async () => {
    const content = Buffer.from("local-zip");
    vi.mocked(http.get).mockImplementationOnce((_url: unknown, cb: unknown) => {
      const stream = new Readable({
        read() {
          this.push(content);
          this.push(null);
        },
      });
      const res = Object.assign(stream, { statusCode: 200, headers: {} });
      (cb as (r: typeof res) => void)(res);
      return { on: vi.fn() } as unknown as ReturnType<typeof http.get>;
    });
    const dest = join(gameDir, "local.zip");
    await downloadFile("http://127.0.0.1:8765/mod.zip", dest);
    expect(readFileSync(dest)).toEqual(content);
  });

  it("writes HTTPS content to the destination file", async () => {
    const content = Buffer.from("zip-content");
    mockHttpsGet(200, content);
    const dest = join(gameDir, "mod.zip");
    await downloadFile("https://example.com/mod.zip", dest);
    expect(readFileSync(dest)).toEqual(content);
  });

  it("rejects after more than 5 redirects", async () => {
    const dest = join(gameDir, "mod.zip");
    await expect(downloadFile("https://example.com/mod.zip", dest, 6)).rejects.toThrow("Too many redirects");
  });

  it("verifies a #sha256= fragment and requests the URL without it", async () => {
    const content = Buffer.from("release-zip");
    const sha256 = createHash("sha256").update(content).digest("hex");
    mockHttpsGet(302, undefined, { location: "https://objects.example.com/release.zip" });
    mockHttpsGet(200, content);
    const dest = join(gameDir, "mod.zip");
    await downloadFile(withExpectedSha256("https://example.com/releases/mod.zip", sha256), dest);
    expect(readFileSync(dest)).toEqual(content);
    expect(vi.mocked(https.get).mock.calls[0]?.[0]).toBe("https://example.com/releases/mod.zip");
  });

  it("rejects and removes a download whose sha256 does not match", async () => {
    mockHttpsGet(200, Buffer.from("tampered"));
    const dest = join(gameDir, "mod.zip");
    await expect(downloadFile(withExpectedSha256("https://example.com/mod.zip", "a".repeat(64)), dest)).rejects.toThrow(
      "does not match its published checksum",
    );
    expect(existsSync(dest)).toBe(false);
  });
});

describe("splitExpectedSha256", () => {
  it("separates the expected hash from the fetchable URL", () => {
    const sha256 = "B".repeat(64);
    expect(splitExpectedSha256(withExpectedSha256("https://example.com/a.zip", sha256))).toEqual({
      url: "https://example.com/a.zip",
      sha256: sha256.toLowerCase(),
    });
    expect(splitExpectedSha256("https://example.com/a.zip#other")).toEqual({
      url: "https://example.com/a.zip#other",
      sha256: null,
    });
  });
});

// ── downloadFileWithNet (GTA's proxy-aware, bounded install transport) ───────────────────────────

describe("downloadFileWithNet", () => {
  it("downloads through Electron's proxy-aware network stack", async () => {
    const content = Buffer.from("gta-mod-zip");
    vi.mocked(net.fetch).mockResolvedValueOnce(new Response(content, { status: 200 }));
    const dest = join(gameDir, "gta-mod.zip");

    await downloadFileWithNet("https://example.com/gta-mod.zip", dest);

    expect(readFileSync(dest)).toEqual(content);
    expect(net.fetch).toHaveBeenCalledWith(
      "https://example.com/gta-mod.zip",
      expect.objectContaining({ redirect: "manual", signal: expect.any(AbortSignal) }),
    );
  });

  it("follows signed-storage redirects, including relative locations", async () => {
    vi.mocked(net.fetch)
      .mockResolvedValueOnce(new Response(null, { status: 307, headers: { location: "/objects/gta.zip" } }))
      .mockResolvedValueOnce(new Response(Buffer.from("redirected"), { status: 200 }));
    const dest = join(gameDir, "redirected.zip");

    await downloadFileWithNet("https://storage.example.com/sign/gta.zip", dest);

    expect(readFileSync(dest, "utf8")).toBe("redirected");
    expect(vi.mocked(net.fetch).mock.calls[1]?.[0]).toBe("https://storage.example.com/objects/gta.zip");
  });

  it("verifies a #sha256= fragment through the net transport too", async () => {
    const content = Buffer.from("net-release");
    const sha256 = createHash("sha256").update(content).digest("hex");
    vi.mocked(net.fetch).mockResolvedValueOnce(new Response(content, { status: 200 }));
    const dest = join(gameDir, "net.zip");
    await downloadFileWithNet(withExpectedSha256("https://example.com/net.zip", sha256), dest);
    expect(readFileSync(dest)).toEqual(content);
    expect(vi.mocked(net.fetch).mock.calls[0]?.[0]).toBe("https://example.com/net.zip");

    vi.mocked(net.fetch).mockResolvedValueOnce(new Response(Buffer.from("other"), { status: 200 }));
    await expect(downloadFileWithNet(withExpectedSha256("https://example.com/net.zip", sha256), dest)).rejects.toThrow(
      "does not match its published checksum",
    );
    expect(existsSync(dest)).toBe(false);
  });

  it("rejects a stalled request instead of leaving the setup IPC pending forever", async () => {
    vi.mocked(net.fetch).mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        }),
    );

    await expect(
      downloadFileWithNet("https://example.com/stalled.zip", join(gameDir, "stalled.zip"), { timeoutMs: 5 }),
    ).rejects.toThrow("mod download timed out");
  });
});

// ── resolveModDownloadUrl (private-bucket URLs exchanged for signed URLs via the API) ────────────

describe("resolveModDownloadUrl", () => {
  const BUCKET_URL = "https://x.supabase.co/storage/v1/object/public/mods/game-1/abc.zip";

  it("throws when the game has no mod file URL", async () => {
    await expect(resolveModDownloadUrl({ id: "g1", modFileUrl: null })).rejects.toThrow("No mod file URL");
  });

  it("passes non-bucket URLs through without calling the API (sideloads, legacy hosts)", async () => {
    const url = "https://example.com/mods/custom.zip";
    await expect(resolveModDownloadUrl({ id: "g1", modFileUrl: url })).resolves.toBe(url);
    expect(signModDownloadUrl).not.toHaveBeenCalled();
  });

  it("exchanges a mods-bucket URL for a signed URL via the host", async () => {
    const signed = "https://x.supabase.co/storage/v1/object/sign/mods/game-1/abc.zip?token=t";
    signModDownloadUrl.mockResolvedValueOnce(signed);
    await expect(resolveModDownloadUrl({ id: "game-1", modFileUrl: BUCKET_URL })).resolves.toBe(signed);
    expect(signModDownloadUrl).toHaveBeenCalledWith("game-1");
  });

  it("throws when the host refuses the exchange (no grant / logged out)", async () => {
    signModDownloadUrl.mockRejectedValueOnce(new Error("Mod download not authorized for game-1: Game not found."));
    await expect(resolveModDownloadUrl({ id: "game-1", modFileUrl: BUCKET_URL })).rejects.toThrow(
      "Mod download not authorized",
    );
  });

  it("prefers a host download override without consulting the identity URL", async () => {
    const host = createTestHost({ overrides: { resolveModDownloadUrl: async () => "file:///tmp/local.zip" } });
    await expect(
      runWithEngineHost(host, () => resolveModDownloadUrl({ id: "game-1", modFileUrl: BUCKET_URL })),
    ).resolves.toBe("file:///tmp/local.zip");
    expect(signModDownloadUrl).not.toHaveBeenCalled();
  });
});

// ── file: URLs (local artifacts) — honoured only when the host opts in ────────────────────────────

describe("file: URL downloads", () => {
  it("rejects file: URLs by default (desktop behaviour)", async () => {
    const src = join(gameDir, "artifact.zip");
    writeFileSync(src, "zip-bytes");
    const url = pathToFileURL(src).toString();
    await expect(downloadFile(url, join(gameDir, "a.zip"))).rejects.toThrow("Only HTTPS URLs");
    await expect(downloadFileWithNet(url, join(gameDir, "b.zip"))).rejects.toThrow("Only HTTPS URLs");
  });

  it("copies the local file when the host sets allowFileUrls", async () => {
    const src = join(gameDir, "artifact.zip");
    writeFileSync(src, "zip-bytes");
    const url = pathToFileURL(src).toString();
    const host = createTestHost({ overrides: { allowFileUrls: true } });
    await runWithEngineHost(host, () => downloadFile(url, join(gameDir, "a.zip")));
    await runWithEngineHost(host, () => downloadFileWithNet(url, join(gameDir, "b.zip")));
    expect(readFileSync(join(gameDir, "a.zip"), "utf8")).toBe("zip-bytes");
    expect(readFileSync(join(gameDir, "b.zip"), "utf8")).toBe("zip-bytes");
    expect(net.fetch).not.toHaveBeenCalled();
  });
});

// ── hashSourceUrl (mod-source identity used for "update available") ──────────────────────────────

describe("hashSourceUrl", () => {
  it("is a stable sha256 hex digest of the URL", () => {
    const a = hashSourceUrl("https://a.zip");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSourceUrl("https://a.zip")).toBe(a);
    expect(hashSourceUrl("https://b.zip")).not.toBe(a);
  });
});
