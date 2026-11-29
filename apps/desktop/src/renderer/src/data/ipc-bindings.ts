import { queryClient } from "../lib/query-client";
import { authKeys } from "./auth";
import { featureFlagKeys } from "./feature-flags";
import { liveKeys } from "./live";
import { setupKeys } from "./setup";
import { systemKeys } from "./system";

export function bindIpcEvents() {
  const unsubs = [];
  unsubs.push(
    window.api.onLiveStatus((status) => {
      queryClient.setQueryData(liveKeys.status(), status);
    }),
  );
  unsubs.push(
    window.api.onLiveStats((stats) => {
      queryClient.setQueryData(liveKeys.stats(), stats);
    }),
  );
  unsubs.push(
    window.api.onWebhookStatus(({ gameId, reachable, origin }) => {
      queryClient.setQueryData(setupKeys.webhookStatus(gameId), { reachable, origin });
    }),
  );
  unsubs.push(
    window.api.onInternalGameState(({ gameId, open, ready }) => {
      queryClient.setQueryData(setupKeys.internalGameState(gameId), { open, ready });
    }),
  );
  unsubs.push(
    window.api.onAutoUpdateAvailable((info) => {
      queryClient.setQueryData(systemKeys.autoUpdate(), { state: "available", info });
    }),
  );
  unsubs.push(
    window.api.onAutoUpdateDownloaded((info) => {
      queryClient.setQueryData(systemKeys.autoUpdate(), { state: "downloaded", info });
    }),
  );
  unsubs.push(
    window.api.onAutoUpdateError(({ message }) => {
      queryClient.setQueryData(systemKeys.autoUpdate(), { state: "error", message });
    }),
  );
  unsubs.push(
    window.api.onFeatureFlagsChanged((snapshot) => {
      queryClient.setQueryData(featureFlagKeys.snapshot(), snapshot);
      void queryClient.invalidateQueries({ queryKey: authKeys.tiers() });
    }),
  );
  return () => {
    for (const u of unsubs) u();
  };
}
