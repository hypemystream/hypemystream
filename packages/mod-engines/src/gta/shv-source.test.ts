import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { installTestHost } from "../test-support/test-host";
import { ShvSourceError, fetchLatestShv } from "./shv-source";

const FIXTURE_HTML = readFileSync(join(__dirname, "__fixtures__/dev-c-scripthookv.html"), "utf8");

const net = { fetch: vi.fn() };
installTestHost({ net });

describe("fetchLatestShv", () => {
  beforeEach(() => {
    net.fetch.mockReset();
  });

  it("extracts version and absolute download URL from the main download link", async () => {
    net.fetch.mockResolvedValue(new Response(FIXTURE_HTML, { status: 200, headers: { "content-type": "text/html" } }));
    const result = await fetchLatestShv();
    expect(result.version).toBe("3788.0_1013.34");
    // The fixture's href is plain http:// — the final URL must be forced to https.
    expect(result.downloadUrl).toBe("https://www.dev-c.com/files/ScriptHookV_3788.0_1013.34.zip");
  });

  it("ignores the ScriptHookV SDK download link", async () => {
    const sdkOnly = `<html><a href="/files/ScriptHookV_SDK_1.0.617.1a.zip">Download SDK</a></html>`;
    net.fetch.mockResolvedValue(new Response(sdkOnly, { status: 200 }));
    await expect(fetchLatestShv()).rejects.toMatchObject({ code: "PARSE_FAILED" });
  });

  it("throws UNREACHABLE on non-2xx response", async () => {
    net.fetch.mockResolvedValue(new Response("", { status: 503 }));
    await expect(fetchLatestShv()).rejects.toThrow(ShvSourceError);
    await expect(fetchLatestShv()).rejects.toMatchObject({ code: "UNREACHABLE" });
  });

  it("throws UNREACHABLE on network failure", async () => {
    net.fetch.mockRejectedValue(new Error("ENOTFOUND"));
    await expect(fetchLatestShv()).rejects.toMatchObject({ code: "UNREACHABLE" });
  });

  it("throws PARSE_FAILED when the page has no matching link", async () => {
    net.fetch.mockResolvedValue(new Response("<html>nothing here</html>", { status: 200 }));
    await expect(fetchLatestShv()).rejects.toMatchObject({ code: "PARSE_FAILED" });
  });
});
