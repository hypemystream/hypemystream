import { isSmartAppControlBlocking } from "../../shared/smart-app-control";

export function classify(g) {
  const fp = g.install.footprint;
  const bridge = g.modBridge;
  if (bridge.reachable) {
    if (bridge.slugMatches === false) return { code: "wrong-build", severity: "warn" };
    return { code: "healthy", severity: "info" };
  }
  if (!g.install.installed) return { code: "not-installed", severity: "warn" };
  if (fp.missingFiles.length > 0 || fp.modifiedFiles.length > 0) return { code: "files-damaged", severity: "fault" };
  if (g.gameRunning === false) return { code: "game-not-running", severity: "info" };
  if (g.install.sourceMatchesCatalog === false) return { code: "update-available", severity: "warn" };
  if (g.gameRunning === null) return { code: "mod-unreachable", severity: "warn" };
  if (
    isSmartAppControlBlocking({
      state: g.smartAppControl?.state,
      blockedFiles: g.smartAppControl?.blockedFiles,
    })
  ) {
    return { code: "smart-app-control", severity: "fault" };
  }
  switch (g.injection?.verdict) {
    case "blocked":
      return { code: "injection-blocked", severity: "fault" };
    case "loader-disabled":
      return { code: "loader-disabled", severity: "fault" };
    case "crashed":
      return { code: "mod-crashed", severity: "fault" };
    default:
      return { code: "mod-not-loading", severity: "fault" };
  }
}
