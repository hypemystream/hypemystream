// Desktop versions are semver-ish strings: `0.3.85` in production, `0.3.85-staging.2` on staging.

const APP_VERSION_PATTERN = /^\d+(?:\.\d+){0,3}(?:-[0-9A-Za-z.-]+)?$/;

/** Digits in 1–4 dot-separated segments, optionally followed by a `-prerelease` suffix. */
export function isValidAppVersion(version: string): boolean {
  return typeof version === "string" && APP_VERSION_PATTERN.test(version);
}

function numericCore(version: string): number[] {
  const core = version.split("-", 1)[0] ?? "";
  return core.split(".").map((segment) => {
    const n = Number.parseInt(segment, 10);
    return Number.isFinite(n) ? n : 0;
  });
}

/**
 * Compare two app versions by their numeric dotted core only. Missing segments count as 0 and any
 * `-prerelease` suffix is ignored, so `0.3.85-staging.2` equals `0.3.85`: a staging build satisfies the
 * `minAppVersion` of the release it precedes (staging gets flags first). Returns <0, 0 or >0.
 */
export function compareAppVersions(a: string, b: string): number {
  const left = numericCore(a);
  const right = numericCore(b);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
