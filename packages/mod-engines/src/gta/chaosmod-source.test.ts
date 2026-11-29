import { describe, expect, it } from "vitest";
import { installTestHost } from "../test-support/test-host";
import { chaosModDownload } from "./chaosmod-source";

installTestHost();

describe("chaosModDownload", () => {
  it("composes the pinned GitHub release asset URL — no 'latest' resolution", () => {
    expect(chaosModDownload({ sourceRepo: "gta-chaos-mod/ChaosModV", tag: "2.2.1", asset: "chaosmod.zip" })).toEqual({
      version: "2.2.1",
      downloadUrl: "https://github.com/gta-chaos-mod/ChaosModV/releases/download/2.2.1/chaosmod.zip",
    });
  });
});
