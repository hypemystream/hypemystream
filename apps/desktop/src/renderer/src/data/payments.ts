import { useTiers } from "./auth";
import { refreshEntitlementViews } from "./list-cap";
import { IpcError, unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export const paymentsKeys = {
  all: ["payments"],
  subscription: () => [...paymentsKeys.all, "subscription"],
  history: () => [...paymentsKeys.all, "history"],
  quote: () => [...paymentsKeys.all, "quote"],
};

export const isLiveSubscription = (sub) =>
  sub != null && ["pending", "active", "past_due", "paused"].includes(sub.status);

export const usePaymentsEnabled = () => {
  const { data } = useTiers();
  return data?.paymentsEnabled ?? false;
};

const subscriptionOpts = () =>
  queryOptions({
    queryKey: paymentsKeys.subscription(),
    queryFn: async () => {
      const result = await window.api.getSubscription();
      if (result.ok) return result.data;
      if (result.code === "UNAUTHORIZED") return null;
      throw new IpcError(result.code, result.message, result.requestId);
    },
  });

export const useSubscription = (opts) =>
  useQuery({
    ...subscriptionOpts(),
    // Stop on active (done) and on null data (unauthorized session — no point polling it).
    refetchInterval: opts?.poll
      ? (query) => (query.state.data === null || query.state.data?.subscription?.status === "active" ? false : 3000)
      : undefined,
  });

export const useStartCheckout = () =>
  useMutation({
    mutationFn: (input) => window.api.startCheckout(input).then(unwrapIpc),
  });

export const useCancelSubscription = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.cancelSubscription().then(unwrapIpc),
    // Role revocation arrives via the subscriptions/cancelled webhook, so `me` may lag a beat —
    // invalidate both and let the server truth settle.
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: paymentsKeys.all });
      refreshEntitlementViews(qc);
    },
  });
};

export const useOpenBillingPortal = () =>
  useMutation({
    mutationFn: async () => {
      const { url } = await window.api.createBillingPortalSession().then(unwrapIpc);
      const opened = await window.api.openUrl(url);
      if (!opened.ok) throw new IpcError(opened.code, opened.message, opened.requestId);
    },
  });

export const usePriceQuote = (opts) =>
  useQuery({
    queryKey: paymentsKeys.quote(),
    enabled: opts.enabled,
    staleTime: 5 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      const result = await window.api.getPriceQuote();
      if (result.ok) return result.data.quote;
      if (result.code === "UNAUTHORIZED") return null;
      throw new IpcError(result.code, result.message, result.requestId);
    },
  });

export const usePaymentHistory = () =>
  useQuery({
    queryKey: paymentsKeys.history(),
    queryFn: async () => {
      const result = await window.api.getPaymentHistory();
      if (result.ok) return result.data;
      if (result.code === "UNAUTHORIZED") return null;
      throw new IpcError(result.code, result.message, result.requestId);
    },
  });

export function checkoutUrlOf(session) {
  return session.checkoutUrl || session.authorizationUrl || null;
}
