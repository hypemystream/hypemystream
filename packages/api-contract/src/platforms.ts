/** Live-stream platforms a streamer can connect to as the live-event source. */
export const LIVE_PLATFORMS = ["tiktok", "youtube", "twitch", "kick"] as const;
export type LivePlatform = (typeof LIVE_PLATFORMS)[number];
