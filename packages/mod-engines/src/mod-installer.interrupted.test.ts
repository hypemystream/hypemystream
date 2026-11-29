import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import * as http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { downloadFile } from "./mod-installer";
import { installTestHost } from "./test-support/test-host";

// Real loopback sockets (mod-installer.test.ts mocks node:http, so it can't reproduce a reset).
// isDev defaults to true in the test host, which allows plain-HTTP loopback downloads.
installTestHost();

let dir: string;
let server: http.Server | undefined;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mod-dl-interrupted-"));
});
afterEach(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = undefined;
  }
  rmSync(dir, { recursive: true, force: true });
});

async function serve(handler: http.RequestListener): Promise<string> {
  server = http.createServer(handler);
  await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", () => resolve()));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/mod.zip`;
}

describe("downloadFile always settles (install-mod 'reply was never sent')", () => {
  it("downloads a complete body", async () => {
    const body = Buffer.alloc(200_000, 7);
    const url = await serve((_req, res) => {
      res.writeHead(200, { "content-length": String(body.length) });
      res.end(body);
    });
    const dest = join(dir, "ok.zip");
    await downloadFile(url, dest);
    expect(readFileSync(dest)).toEqual(body);
  });

  it("rejects and removes the partial file when the connection resets mid-body", async () => {
    const url = await serve((req, res) => {
      res.writeHead(200, { "content-length": "1000000" });
      res.write(Buffer.alloc(100_000));
      setTimeout(() => req.socket.destroy(), 50);
    });
    const dest = join(dir, "reset.zip");
    await expect(downloadFile(url, dest)).rejects.toThrow("interrupted");
    expect(existsSync(dest)).toBe(false);
  });

  it("follows a redirect to a complete body", async () => {
    const body = Buffer.from("redirected-zip");
    const url = await serve((req, res) => {
      if (req.url === "/mod.zip") {
        // Absolute location: the redirect branch recurses with the raw header value.
        res.writeHead(302, { location: `http://127.0.0.1:${(server?.address() as AddressInfo).port}/signed.zip` });
        res.end();
        return;
      }
      res.writeHead(200, { "content-length": String(body.length) });
      res.end(body);
    });
    const dest = join(dir, "redirect.zip");
    await downloadFile(url, dest);
    expect(readFileSync(dest)).toEqual(body);
  });

  it("rejects when the redirect target resets mid-body", async () => {
    const url = await serve((req, res) => {
      if (req.url === "/mod.zip") {
        res.writeHead(302, { location: `http://127.0.0.1:${(server?.address() as AddressInfo).port}/signed.zip` });
        res.end();
        return;
      }
      res.writeHead(200, { "content-length": "1000000" });
      res.write(Buffer.alloc(100_000));
      setTimeout(() => req.socket.destroy(), 50);
    });
    const dest = join(dir, "redirect-reset.zip");
    await expect(downloadFile(url, dest, 0, { idleTimeoutMs: 5_000 })).rejects.toThrow("interrupted");
    expect(existsSync(dest)).toBe(false);
  });

  it("rejects when the destination can't be written", async () => {
    const url = await serve((_req, res) => {
      res.writeHead(200, { "content-length": "4" });
      res.end("data");
    });
    await expect(downloadFile(url, join(dir, "missing-dir", "mod.zip"))).rejects.toThrow(/ENOENT/);
  });

  it("rejects a download that stops sending bytes", async () => {
    const url = await serve((_req, res) => {
      res.writeHead(200, { "content-length": "1000000" });
      res.write(Buffer.alloc(10_000)); // then nothing, socket left open
    });
    const dest = join(dir, "stall.zip");
    await expect(downloadFile(url, dest, 0, { idleTimeoutMs: 200 })).rejects.toThrow("stalled");
    expect(existsSync(dest)).toBe(false);
  });

  it("rejects a server that never answers", async () => {
    const url = await serve(() => {
      /* accept the connection, never respond */
    });
    const dest = join(dir, "silent.zip");
    await expect(downloadFile(url, dest, 0, { idleTimeoutMs: 200 })).rejects.toThrow("stalled");
    expect(existsSync(dest)).toBe(false);
  });
});
