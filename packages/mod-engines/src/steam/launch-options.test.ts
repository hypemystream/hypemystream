import { describe, expect, it, vi } from "vitest";

// Isolate the pure parser from the Steam-dir resolver (which would load electron/registry code).
vi.mock("./library-folders", () => ({ findSteamInstallDir: async () => null }));

import { findLaunchOptionsInVdf, getLaunchFlagState } from "./launch-options";

const VDF = `
"UserLocalConfigStore"
{
  "Software"
  {
    "Valve"
    {
      "Steam"
      {
        "apps"
        {
          "271590"  "0100000010aabbcc"
          "271590"
          {
            "LastPlayed"   "1700000000"
            "LaunchOptions"  "-nobattleye %command%"
          }
          "3240220"
          {
            "LastPlayed"   "1700000001"
          }
        }
      }
    }
  }
}
`;

describe("findLaunchOptionsInVdf", () => {
  it("reads the LaunchOptions value from the app's object block", () => {
    expect(findLaunchOptionsInVdf(VDF, "271590")).toBe("-nobattleye %command%");
  });

  it("skips a same-line binary blob and finds the real { } block for the same app id", () => {
    // The "271590" id appears twice — once as a binary blob value, once opening an object.
    // The parser must walk past the blob to the block that actually has braces.
    expect(findLaunchOptionsInVdf(VDF, "271590")).toContain("-nobattleye");
  });

  it("returns null when the app block has no LaunchOptions key", () => {
    expect(findLaunchOptionsInVdf(VDF, "3240220")).toBeNull();
  });

  it("returns null when the app id is absent entirely", () => {
    expect(findLaunchOptionsInVdf(VDF, "999999")).toBeNull();
  });
});

describe("getLaunchFlagState", () => {
  it("is 'unknown' (never 'absent') when Steam can't be located — we must not assume protection", async () => {
    await expect(getLaunchFlagState("271590", "-nobattleye")).resolves.toBe("unknown");
  });
});
