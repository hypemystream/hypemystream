/**
 * One product engine, separate title adapters. Call of Duty games do not share
 * a universal mod folder or runtime, so unsupported profiles are deliberately
 * data-only until their own installer and transport have been verified.
 */
export type CallOfDutyZombiesProfile = {
  id: "world-at-war" | "black-ops" | "black-ops-2" | "black-ops-3";
  displayName: string;
  steamAppIds: readonly string[];
  processNames: readonly string[];
  support: "supported" | "experimental" | "unsupported";
  installTarget:
    | { scope: "game-root"; path: string }
    | { scope: "local-app-data"; path: string }
    | { scope: "unverified"; path: null };
  notes: string;
};

export const CALL_OF_DUTY_ZOMBIES_PROFILES: Record<CallOfDutyZombiesProfile["id"], CallOfDutyZombiesProfile> = {
  "black-ops-3": {
    id: "black-ops-3",
    displayName: "Call of Duty: Black Ops III Zombies",
    steamAppIds: ["311210"],
    processNames: ["BlackOps3"],
    support: "supported",
    installTarget: { scope: "game-root", path: "mods/hypemystream" },
    notes: "Official BO3 Mod Tools profile. The app owns only mods/hypemystream.",
  },
  "world-at-war": {
    id: "world-at-war",
    displayName: "Call of Duty: World at War Zombies",
    steamAppIds: ["10090"],
    processNames: ["CoDWaW", "CoDWaWmp"],
    support: "experimental",
    installTarget: { scope: "local-app-data", path: "Activision/CoDWaW/mods/{modFolder}" },
    notes: "Reserved for a future LocalAppData installer; never reuse the BO3 game-root layout.",
  },
  "black-ops": {
    id: "black-ops",
    displayName: "Call of Duty: Black Ops Zombies",
    steamAppIds: ["42700", "42710"],
    processNames: ["BlackOps", "BlackOpsMP"],
    support: "experimental",
    installTarget: { scope: "game-root", path: "mods/{modFolder}" },
    notes: "Official tools exist, but a loader-free modern Zombies runtime still needs verification.",
  },
  "black-ops-2": {
    id: "black-ops-2",
    displayName: "Call of Duty: Black Ops II Zombies",
    steamAppIds: ["202970", "212910"],
    processNames: ["t6zm"],
    support: "unsupported",
    installTarget: { scope: "unverified", path: null },
    notes: "No verified official mod-tool or safe consumer install path; installation remains disabled.",
  },
};

export function supportedCallOfDutyZombiesProfile(id: string): CallOfDutyZombiesProfile {
  const profile = CALL_OF_DUTY_ZOMBIES_PROFILES[id as CallOfDutyZombiesProfile["id"]];
  if (!profile || profile.support !== "supported") {
    throw new Error(`Call of Duty Zombies profile '${id}' is not enabled for installation.`);
  }
  return profile;
}
