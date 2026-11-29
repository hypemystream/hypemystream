import type { UnrealEngineConfig } from "@hms/game-manifest";
import { getEngineHost } from "../../host";

/**
 * Resolves the UE4SS release to install for an Unreal game, driven by `engine_config.ue4ss`.
 *
 * - `okaetsu-palworld`: the Palworld-specific fork (Okaetsu/RE-UE4SS), which publishes a single
 *   rolling tag whose assets move over time — so the release `published_at` is the version identity.
 * - `stock`: the official UE4SS release (UE4SS-RE/RE-UE4SS, latest), for vanilla UE5 games.
 *
 * `sourceRepo` / `sourceTag` in engine_config override the defaults.
 */

export type Ue4ssLatest = { publishedAt: string; downloadUrl: string };
export type Ue4ssSourceErrorCode = "UNREACHABLE" | "PARSE_FAILED" | "NO_ASSET";

export class Ue4ssSourceError extends Error {
  readonly code: Ue4ssSourceErrorCode;
  constructor(code: Ue4ssSourceErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = "Ue4ssSourceError";
  }
}

type ReleaseAsset = { name: string; browser_download_url: string };
type ReleaseResponse = { published_at?: string; assets?: ReleaseAsset[] };

type Ue4ssConfig = UnrealEngineConfig["ue4ss"];

const VARIANT_DEFAULTS: Record<Ue4ssConfig["variant"], { repo: string; tag: string | null }> = {
  "okaetsu-palworld": { repo: "Okaetsu/RE-UE4SS", tag: "experimental-palworld" },
  stock: { repo: "UE4SS-RE/RE-UE4SS", tag: null },
};

/** Pick the right release ZIP asset for the given variant. */
function pickAsset(variant: Ue4ssConfig["variant"], assets: ReleaseAsset[]): ReleaseAsset | undefined {
  const zips = assets.filter((a) => a.name.toLowerCase().endsWith(".zip"));
  if (variant === "okaetsu-palworld") {
    return zips.find((a) => /palworld/i.test(a.name)) ?? zips[0];
  }
  // stock: prefer the canonical "UE4SS_vX.Y.Z.zip", avoiding -dev / zDEV / Xinput debug builds.
  return (
    zips.find((a) => /^UE4SS_v[\d.]+\.zip$/i.test(a.name)) ??
    zips.find((a) => /^UE4SS_/i.test(a.name) && !/dev|xinput/i.test(a.name)) ??
    zips[0]
  );
}

export async function fetchLatestUe4ss(ue4ss: Ue4ssConfig): Promise<Ue4ssLatest> {
  const defaults = VARIANT_DEFAULTS[ue4ss.variant];
  const repo = ue4ss.sourceRepo ?? defaults.repo;
  const tag = ue4ss.sourceTag ?? defaults.tag;
  const url = tag
    ? `https://api.github.com/repos/${repo}/releases/tags/${tag}`
    : `https://api.github.com/repos/${repo}/releases/latest`;

  let json: ReleaseResponse;
  try {
    const res = await getEngineHost().fetch(url, {
      headers: { Accept: "application/vnd.github.v3+json", "User-Agent": "hms-desktop" },
    });
    if (!res.ok) throw new Ue4ssSourceError("UNREACHABLE", `GitHub API returned ${res.status}`);
    json = (await res.json()) as ReleaseResponse;
  } catch (err) {
    if (err instanceof Ue4ssSourceError) throw err;
    throw new Ue4ssSourceError("UNREACHABLE", err instanceof Error ? err.message : String(err));
  }

  if (!json.published_at) throw new Ue4ssSourceError("PARSE_FAILED", "Release JSON missing published_at");

  const asset = pickAsset(ue4ss.variant, json.assets ?? []);
  if (!asset)
    throw new Ue4ssSourceError("NO_ASSET", `No UE4SS release ZIP found for variant ${ue4ss.variant} in ${repo}`);

  return { publishedAt: json.published_at, downloadUrl: asset.browser_download_url };
}
