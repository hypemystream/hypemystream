export function isModUpdateAvailable(installedSourceHash, liveSourceHash, installedVersion, liveVersion) {
  if (installedVersion && liveVersion && installedVersion !== liveVersion) return true;
  if (!liveSourceHash) return false;
  if (!installedSourceHash) return true;
  return installedSourceHash !== liveSourceHash;
}

export function isMcPluginUpdateAvailable(pluginVersion, liveVersion) {
  return pluginVersion !== null && liveVersion !== null && pluginVersion !== liveVersion;
}
