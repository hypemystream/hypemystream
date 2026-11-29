import { isLocalUnlimitedEnabled } from "../local-dev-api";
import { getTikTokLiveSettings } from "../local-settings";

/** Offline simulation instead of TikTok: the Settings switch, or HMS_LIVE_SIMULATION=1. */
export function isLiveSimulationForced() {
  return process.env.HMS_LIVE_SIMULATION === "1";
}

export async function createLiveConnector(platform, opts) {
  switch (platform) {
    case "tiktok": {
      if (isLocalUnlimitedEnabled()) {
        const settings = getTikTokLiveSettings();
        if (settings.simulation || isLiveSimulationForced()) {
          const { LocalLiveConnector } = await import("./local-connector");
          return new LocalLiveConnector(opts.handle, opts.sessionId ?? null);
        }
        const { TikTokDirectConnector } = await import("./tiktok-direct-connector");
        return new TikTokDirectConnector(opts.handle, opts.sessionId ?? null, { signApiKey: settings.signApiKey });
      }
      const { TikTokLiveConnector } = await import("./tiktok-connector");
      return new TikTokLiveConnector(opts.handle, opts.sessionId ?? null);
    }
    case "youtube": {
      const { YouTubeLiveConnector } = await import("./youtube-connector");
      return new YouTubeLiveConnector(opts.handle);
    }
    case "twitch": {
      const { TwitchLiveConnector } = await import("./twitch-connector");
      return new TwitchLiveConnector(opts.handle);
    }
    case "kick": {
      throw new Error("Kick live ingestion is not available in packaged builds");
    }
    default: {
      const exhaustive = platform;
      throw new Error(`Unknown live platform: ${String(exhaustive)}`);
    }
  }
}
