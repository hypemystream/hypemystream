import { describe, expect, it } from "vitest";
import { compareAppVersions, isValidAppVersion } from "./version";

describe("isValidAppVersion", () => {
  it("accepts dotted numeric versions with an optional prerelease suffix", () => {
    for (const v of ["0", "0.3", "0.3.85", "1.2.3.4", "0.3.85-staging.2", "1.0.0-rc.1-x"]) {
      expect(isValidAppVersion(v), v).toBe(true);
    }
  });

  it("rejects anything else", () => {
    for (const v of ["", "v0.3.85", "0.3.85.1.2", "0.3.", ".3", "0.3.85 ", "abc", "0.3.85+build"]) {
      expect(isValidAppVersion(v), v).toBe(false);
    }
  });
});

describe("compareAppVersions", () => {
  it("orders by the numeric core", () => {
    expect(compareAppVersions("0.3.85", "0.3.90")).toBeLessThan(0);
    expect(compareAppVersions("0.3.90", "0.3.85")).toBeGreaterThan(0);
    expect(compareAppVersions("0.10.0", "0.9.9")).toBeGreaterThan(0);
    expect(compareAppVersions("1.0.0", "0.99.99")).toBeGreaterThan(0);
    expect(compareAppVersions("0.3.85", "0.3.85")).toBe(0);
  });

  it("treats missing segments as zero", () => {
    expect(compareAppVersions("1.0", "1.0.0")).toBe(0);
    expect(compareAppVersions("1", "1.0.1")).toBeLessThan(0);
  });

  it("ignores the prerelease suffix so staging builds satisfy the release they precede", () => {
    expect(compareAppVersions("0.3.85-staging.2", "0.3.85")).toBe(0);
    expect(compareAppVersions("0.3.85-staging.2", "0.3.84")).toBeGreaterThan(0);
    expect(compareAppVersions("0.3.85-staging.2", "0.3.86")).toBeLessThan(0);
  });
});
