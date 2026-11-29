import { t } from "@hms/i18n";
import { queryOptions, useQuery, useMutation } from "@tanstack/react-query";

function deriveAutoUpdateUiState(status) {
  if (status.downloadedVersion) {
    return { state: "downloaded", info: { version: status.downloadedVersion } };
  }
  if (status.updateFailed) {
    return { state: "error", message: status.lastError ?? t("Update failed") };
  }
  switch (status.phase) {
    case "checking":
      return { state: "checking" };
    case "available":
      if (status.availableVersion) {
        return { state: "available", info: { version: status.availableVersion } };
      }
      return { state: "checking" };
    case "downloading":
      return {
        state: "downloading",
        info: { version: status.availableVersion, percent: status.downloadPercent },
      };
    case "downloaded":
      return status.downloadedVersion
        ? { state: "downloaded", info: { version: status.downloadedVersion } }
        : { state: "idle" };
    case "error":
      return { state: "error", message: status.lastError ?? t("Update failed") };
    default:
      return { state: "idle" };
  }
}

export const systemKeys = {
  all: ["system"],
  autoUpdate: () => [...systemKeys.all, "autoUpdate"],
  appVersion: () => [...systemKeys.all, "appVersion"],
};

export const systemOpts = {
  appVersion: () =>
    queryOptions({
      queryKey: systemKeys.appVersion(),
      queryFn: () => window.api.getAppVersion(),
      staleTime: Number.POSITIVE_INFINITY,
    }),
  autoUpdate: () =>
    queryOptions({
      queryKey: systemKeys.autoUpdate(),
      queryFn: async () => {
        const status = await window.api.getAutoUpdateStatus();
        return deriveAutoUpdateUiState(status);
      },
      staleTime: Number.POSITIVE_INFINITY,
    }),
};

export const useAppVersion = () => useQuery(systemOpts.appVersion());
export const useAutoUpdateStatus = () => useQuery(systemOpts.autoUpdate());

export const useInstallUpdate = () =>
  useMutation({
    mutationFn: () => window.api.installUpdate(),
  });
