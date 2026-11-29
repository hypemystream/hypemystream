import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";

// Separate test file on purpose: the hash-worker singleton is module state, so breaking Worker
// construction has to happen before install-state-core is first imported, and must not leak into
// the main test file (which exercises the real worker path).
vi.mock("node:worker_threads", () => ({
  Worker: class {
    constructor() {
      throw new Error("worker_threads unavailable (forced by test)");
    }
  },
}));

import { completeInstall, hashFileAsync, setInstall, verifyFootprint } from "./install-state-core";

describe("hash worker unavailable → in-process fallback", () => {
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), "hms-fb-appdata-"));
  const installDir = fs.mkdtempSync(path.join(os.tmpdir(), "hms-fb-game-"));
  const rel = "mod/plugin.dll";
  const abs = path.join(installDir, rel);
  const gameId = "game-fallback-test";

  afterAll(() => {
    fs.rmSync(appData, { recursive: true, force: true });
    fs.rmSync(installDir, { recursive: true, force: true });
  });

  it("hashFileAsync still produces the correct digest when the worker cannot spawn", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, "dll-bytes");

    const digest = await hashFileAsync(abs);
    expect(digest).toBe(createHash("sha256").update("dll-bytes").digest("hex"));
    // The degradation must leave a diagnostic trail — a silent fallback is how the original
    // cold-nav freeze report ("why did it come back for this one user") becomes undebuggable.
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("hash worker unavailable"), expect.anything());
    errorSpy.mockRestore();
  });

  it("hashFileAsync returns null for a missing file via the fallback too", async () => {
    expect(await hashFileAsync(path.join(installDir, "does-not-exist.dll"))).toBeNull();
  });

  it("verifyFootprint works end-to-end on the fallback path", async () => {
    const sha256 = createHash("sha256").update("dll-bytes").digest("hex");
    setInstall(appData, gameId, { path: installDir, sourceHash: "url-hash" });
    completeInstall(appData, installDir, gameId, [{ rel, sha256, preexisted: false }]);

    const clean = await verifyFootprint(appData, gameId);
    expect(clean).toMatchObject({ installed: true, hasFootprint: true, modifiedFiles: [], missingFiles: [] });

    fs.writeFileSync(abs, "tampered");
    const tampered = await verifyFootprint(appData, gameId);
    expect(tampered.modifiedFiles).toEqual([rel]);
  });
});
