import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";

export const webhookKeys = {
  all: ["webhookMapping"],
  settings: () => [...webhookKeys.all, "settings"],
  mappings: () => [...webhookKeys.all, "mappings"],
  profiles: () => [...webhookKeys.all, "profiles"],
};

const STABLE_STALE_TIME = 5 * 60000;

export const webhookOpts = {
  settings: () =>
    queryOptions({
      queryKey: webhookKeys.settings(),
      queryFn: () => window.api.getWebhookMappingSettings().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  mappings: () =>
    queryOptions({
      queryKey: webhookKeys.mappings(),
      queryFn: () => window.api.getWebhookMappings().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  profiles: () =>
    queryOptions({
      queryKey: webhookKeys.profiles(),
      queryFn: () => window.api.getWebhookProfiles().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
};

export const useWebhookSettings = () => useQuery(webhookOpts.settings());
export const useWebhookMappings = () => useQuery(webhookOpts.mappings());
export const useWebhookProfiles = () => useQuery(webhookOpts.profiles());

export const useSetWebhookEnabled = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value) => window.api.setWebhookMappingEnabled(value).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: webhookKeys.settings() }),
  });
};
