import { IpcError, unwrapIpc } from "@hms/query-client";
import { queryOptions, useSuspenseQuery, useQuery, useMutation } from "@tanstack/react-query";

export const authKeys = {
  all: ["auth"],
  me: () => [...authKeys.all, "me"],
  tiers: () => [...authKeys.all, "tiers"],
};

export const authOpts = {
  me: () =>
    queryOptions({
      queryKey: authKeys.me(),
      // One retry, not the client's 3-for-transient default: this is the boot query behind the suspense
      // spinner, and during an outage each attempt can take ~10 s. The app-level error screen retries on
      // its own every few seconds, so surfacing the outage fast is better than a long silent spinner (#1829).
      retry: (count, err) => !(err instanceof IpcError && err.code === "UNAUTHORIZED") && count < 1,
      queryFn: async () => {
        const result = await window.api.getMe();
        if (result.ok) return result.data;
        if (result.code === "UNAUTHORIZED") return null;
        throw new IpcError(result.code, result.message, result.requestId);
      },
    }),
};

export const useMe = () => useSuspenseQuery(authOpts.me());
const tiersOpts = () =>
  queryOptions({
    queryKey: authKeys.tiers(),
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      const result = await window.api.getTiers();
      if (result.ok) return result.data;
      if (result.code === "UNAUTHORIZED") return null;
      throw new IpcError(result.code, result.message);
    },
  });
export const useTiers = () => useQuery(tiersOpts());

export const useChangePassword = () =>
  useMutation({
    mutationFn: (input) => window.api.changePassword(input).then(unwrapIpc),
  });
