import { app } from "electron";
import { probeAttributionForEngine } from "../../shared/game-connection-types";
import { getFeatureFlagsRevision, getRendererFlagSnapshot } from "../feature-flags";
import { getRecentLogs } from "../log-collector";
import { getSmartAppControlState, findBlockedFiles } from "../security/smart-app-control";
import { classify } from "./classify";
import { redactLogMessage, redactPath } from "./redact";
import {
  listRunningProcesses,
  getInstall,
  verifyFootprint,
  isProcessRunningUnder,
  gameStartUnder,
  hashSourceUrl,
  getFootprint,
  getRuntimeOwner,
  isXboxInstallPath,
  findEpicAppByInstallPath,
  checkModHealth,
  getModStatus,
} from "@hms/mod-engines";
import { probeInjectionAsync } from "@hms/mod-engines/diagnostics/injection-probe";

const MAX_LOG_MESSAGE = 500;
const MAX_LIST_ENTRIES = 50;
const MAX_BUNDLE_BYTES = 60 * 1024;
function capList(list, max = MAX_LIST_ENTRIES) {
  if (list.length <= max) return list;
  return [...list.slice(0, max), `…and ${list.length - max} more`];
}
function byteLen(value) {
  return Buffer.byteLength(JSON.stringify(value), "utf8");
}
function fitToBudget(bundle) {
  if (byteLen(bundle) <= MAX_BUNDLE_BYTES) return bundle;
  bundle.logs = { sessionId: bundle.logs.sessionId, recent: [] };
  if (byteLen(bundle) <= MAX_BUNDLE_BYTES) return bundle;
  for (const g of bundle.games) {
    g.install.footprint.missingFiles = capList(g.install.footprint.missingFiles, 5);
    g.install.footprint.modifiedFiles = capList(g.install.footprint.modifiedFiles, 5);
  }
  return bundle;
}

export async function collectModDiagnostics(games) {
  const procs = await listRunningProcesses({ fresh: true });
  const smartAppControl = await getSmartAppControlState({ fresh: true });
  const gameDiags = await Promise.all(games.map((g) => collectForGame(g, procs, smartAppControl)));
  const logs = getRecentLogs(40);
  const bundle = {
    schemaVersion: 1,
    collectedAt: new Date().toISOString(),
    app: { version: app.getVersion(), platform: process.platform, arch: process.arch },
    games: gameDiags,
    logs: {
      sessionId: logs.sessionId,
      recent: logs.entries.map((e) => ({
        level: e.level,
        message: redactLogMessage(e.message).slice(0, MAX_LOG_MESSAGE),
        timestamp: e.timestamp,
      })),
    },
    // Which rollout variants this build was running with (connector, transport) — the resolved values,
    // never the rules, and nothing personal: a flag value is a code-path name.
    featureFlags: { revision: getFeatureFlagsRevision(), flags: getRendererFlagSnapshot().flags },
    system: { smartAppControl },
  };
  return fitToBudget(bundle);
}

async function collectForGame(g, procs, smartAppControlState) {
  const install = getInstall(g.gameId);
  const verification = await verifyFootprint(g.gameId);
  const installPath = install?.path ?? null;
  const gameRunning = isProcessRunningUnder(installPath, procs);
  const gameStart = gameStartUnder(installPath, procs);
  let sourceMatchesCatalog = null;
  if (install?.sourceHash && g.modFileUrl) {
    sourceMatchesCatalog = install.sourceHash === hashSourceUrl(g.modFileUrl);
  }
  const footprint = installPath ? getFootprint(installPath, g.gameId) : null;
  let runtime = null;
  if (installPath && footprint?.runtime) {
    const owner = getRuntimeOwner(installPath, footprint.runtime);
    runtime = {
      id: footprint.runtime,
      managedByUs: owner?.managedByUs ?? false,
      fingerprintPresent: Boolean(owner?.fingerprint),
    };
  }
  const modBridge = await probeBridge(g);
  const shouldProbeInjection =
    !modBridge.reachable &&
    gameRunning === true &&
    verification.installed &&
    verification.missingFiles.length === 0 &&
    verification.modifiedFiles.length === 0 &&
    sourceMatchesCatalog !== false;
  const ownedRelFiles = footprint?.files.filter((f) => !f.preexisted).map((f) => f.rel) ?? [];
  const injection = shouldProbeInjection
    ? await probeInjectionAsync(g.engine, installPath, gameStart, ownedRelFiles)
    : null;
  const smartAppControl = injection
    ? {
        state: smartAppControlState,
        blockedFiles:
          installPath && gameStart != null && smartAppControlState === "on"
            ? capList(await findBlockedFiles(installPath, gameStart - 5000), 10)
            : [],
      }
    : null;
  const partial = {
    gameId: g.gameId,
    name: g.name,
    slug: g.slug,
    engine: g.engine,
    gameRunning,
    install: {
      installed: verification.installed,
      path: redactPath(installPath),
      distributor: await deriveDistributor(installPath),
      sourceMatchesCatalog,
      footprint: {
        installed: verification.installed,
        hasFootprint: verification.hasFootprint,
        ownedFileCount: verification.ownedFileCount,
        missingFiles: capList(verification.missingFiles),
        modifiedFiles: capList(verification.modifiedFiles),
      },
      runtime,
    },
    modBridge,
    injection,
    smartAppControl,
  };
  return { ...partial, diagnosis: classify(partial) };
}
async function deriveDistributor(p) {
  if (!p) return null;
  if (await isXboxInstallPath(p)) return "xbox";
  if (await findEpicAppByInstallPath(p)) return "epic";
  return /[\\/]steamapps[\\/]/i.test(p) ? "steam" : "manual";
}
async function probeBridge(g) {
  const engine = g.engine;
  const attribution = probeAttributionForEngine(engine);
  if (attribution == null) {
    return {
      reachable: false,
      reportedSlug: null,
      slugMatches: null,
      modVersion: null,
      buildOrigin: null,
      error: "no-local-bridge",
      degradedReason: null,
    };
  }
  const res = await checkModHealth(engine, g.port ?? undefined, g.gameId);
  if (!res.ok) {
    return {
      reachable: false,
      reportedSlug: null,
      slugMatches: null,
      modVersion: null,
      buildOrigin: null,
      error: res.code,
      degradedReason: null,
    };
  }
  const reportedSlug = res.data.gameSlug ?? null;
  const slugMatches = attribution === "slug-match" ? reportedSlug != null && reportedSlug === g.modSlug : null;
  const degradedReason = await readDegradedReason(engine, g.port ?? undefined);
  return {
    reachable: true,
    reportedSlug: reportedSlug != null ? redactLogMessage(reportedSlug) : null,
    slugMatches,
    modVersion: res.data.modVersion != null ? redactLogMessage(res.data.modVersion) : null,
    buildOrigin: res.data.buildOrigin != null ? redactLogMessage(res.data.buildOrigin) : null,
    error: null,
    degradedReason,
  };
}
async function readDegradedReason(engine, port) {
  const res = await getModStatus(engine, port);
  if (!res.ok) return null;
  const reason = res.data.degradedReason;
  if (typeof reason !== "string" || reason.length === 0) return null;
  return redactLogMessage(reason);
}
