import { isValidAppVersion, compareAppVersions } from "@hms/feature-flags";

export function isBelowMinVersion(version, min) {
  if (!version || !min || !isValidAppVersion(version) || !isValidAppVersion(min)) return false;
  return compareAppVersions(version, min) < 0;
}
