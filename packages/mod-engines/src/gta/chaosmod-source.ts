import { getEngineHost } from "../host";
import type { GtaToolLatest } from "../shared/gta-types";

/** Manifest-pinned ChaosMod V release declaration (engine_config.runtimes.chaosModV). */
export type ChaosModPin = { sourceRepo: string; tag: string; asset: string; sha256?: string };

/**
 * Resolve a pinned ChaosMod V release to its direct GitHub asset download. Deliberately NOT a
 * "latest" resolver: the Chaos Mode bridge signature-scans the ChaosMod binary, so the version is
 * pinned by the manifest to the exact build its shipped signatures target
 * (games/gta/Chaos-Mode/signatures/active.json `version_tag`). No network I/O — GitHub release
 * asset URLs are deterministic.
 */
export function chaosModDownload(pin: ChaosModPin): GtaToolLatest {
  const localDevUrl = getEngineHost().isDev ? process.env.HMS_DEV_CHAOSMOD_URL : undefined;
  return {
    version: pin.tag,
    downloadUrl: localDevUrl ?? `https://github.com/${pin.sourceRepo}/releases/download/${pin.tag}/${pin.asset}`,
  };
}
