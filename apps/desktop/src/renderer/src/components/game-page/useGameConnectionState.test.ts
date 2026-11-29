import { describe, expect, it } from "vitest";
import { isLiveGameCardConnected, usesInternalGameWindow } from "./useGameConnectionState";

describe("Home live-game card connection", () => {
  it("counts a hosted web game as running while its game window is open and loaded", () => {
    // The mod probe never sees hms-remote games: the card used to say "Waiting for you to launch the game"
    // next to an open game window.
    expect(isLiveGameCardConnected("hms-remote", false, { open: true, ready: true })).toBe(true);
    expect(isLiveGameCardConnected("hms-internal", false, { open: true, ready: true })).toBe(true);
  });

  it("does not count a window that is still loading or closed", () => {
    expect(isLiveGameCardConnected("hms-remote", false, { open: true, ready: false })).toBe(false);
    expect(isLiveGameCardConnected("hms-remote", false, { open: false, ready: false })).toBe(false);
    expect(isLiveGameCardConnected("hms-remote", false, undefined)).toBe(false);
    expect(isLiveGameCardConnected("hms-remote", true, undefined)).toBe(false);
  });

  it("keeps the mod connection for every other engine", () => {
    expect(isLiveGameCardConnected("unity-bepinex", true, undefined)).toBe(true);
    expect(isLiveGameCardConnected("unity-bepinex", false, { open: true, ready: true })).toBe(false);
    expect(usesInternalGameWindow("roblox")).toBe(false);
  });
});
