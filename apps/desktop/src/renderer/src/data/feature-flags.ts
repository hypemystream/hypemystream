import { FLAGS as FLAGS, coerceFlagValue } from "@hms/feature-flags";
import { queryOptions, useQuery } from "@tanstack/react-query";

export const featureFlagKeys = {
  all: ["feature-flags"],
  snapshot: () => [...featureFlagKeys.all, "snapshot"],
};

export const featureFlagOpts = {
  snapshot: () =>
    queryOptions({
      queryKey: featureFlagKeys.snapshot(),
      queryFn: () => window.api.getFeatureFlags(),
      // The main process pushes every change over IPC (ipc-bindings.ts), so the cached snapshot never goes
      // stale on its own — no refetching.
      staleTime: Number.POSITIVE_INFINITY,
    }),
};

export function useFeatureFlag(key) {
  const { data } = useQuery(featureFlagOpts.snapshot());
  const definition = FLAGS[key];
  const served = data?.flags?.[key];
  const value = served === undefined ? null : coerceFlagValue(definition, served);
  return value ?? definition.default;
}
