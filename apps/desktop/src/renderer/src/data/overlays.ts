import { useRef } from "react";
import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";

const overlayKeys = {
  all: ["overlays"],
  settings: () => [...overlayKeys.all, "settings"],
  list: () => [...overlayKeys.all, "list"],
  obsUrl: (overlayId) => [...overlayKeys.all, "obsUrl", overlayId],
};
const STABLE_STALE_TIME = 5 * 60000;
const overlayOpts = {
  settings: () =>
    queryOptions({
      queryKey: overlayKeys.settings(),
      queryFn: () => window.api.getOverlaySettings().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  list: () =>
    queryOptions({
      queryKey: overlayKeys.list(),
      queryFn: () => window.api.getOverlays().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  obsUrl: (overlayId) =>
    queryOptions({
      queryKey: overlayKeys.obsUrl(overlayId ?? ""),
      queryFn: () => window.api.getOverlayObsUrl(overlayId ?? "").then(unwrapIpc),
      enabled: overlayId !== null,
      staleTime: STABLE_STALE_TIME,
    }),
};
export const useOverlays = () => useQuery(overlayOpts.list());

export const useUpdateOverlay = () => {
  const qc = useQueryClient();
  const seqRef = useRef(0);
  return useMutation({
    mutationFn: (input) => window.api.updateOverlay(input).then(unwrapIpc),
    onMutate: async (input) => {
      const seq = ++seqRef.current;
      await qc.cancelQueries({ queryKey: overlayKeys.list() });
      const previous = qc.getQueryData(overlayKeys.list());
      if (previous) {
        qc.setQueryData(
          overlayKeys.list(),
          previous.map((o) => {
            if (o.id !== input.id) return o;
            const next = { ...o };
            if (input.name !== undefined) next.name = input.name;
            if (input.elements !== undefined) {
              next.elements = input.elements.map((el, idx) => ({
                id: o.elements[idx]?.id ?? `optimistic-${idx}`,
                overlayId: o.id,
                createdAt: o.elements[idx]?.createdAt ?? new Date().toISOString(),
                type: el.type,
                x: el.x,
                y: el.y,
                scale: el.scale,
                zIndex: el.zIndex,
                durationMs: el.durationMs,
                config: el.config ?? null,
              }));
            }
            return next;
          }),
        );
      }
      return { previous, seq };
    },
    // Write the server's authoritative overlay (regenerated element ids and
    // all) straight into the cache instead of invalidating + refetching. The
    // editor keeps a local working copy and reconciles from this cache only
    // when idle, so dragging/resizing is never interrupted by a refetch that
    // races the live interaction. Stale, out-of-order responses are dropped.
    onSuccess: (data, _input, ctx) => {
      if (ctx && ctx.seq !== seqRef.current) return;
      qc.setQueryData(overlayKeys.list(), (prev) => (prev ? prev.map((o) => (o.id === data.id ? data : o)) : prev));
    },
    onError: (_err, _input, ctx) => {
      if (ctx?.previous) qc.setQueryData(overlayKeys.list(), ctx.previous);
    },
  });
};
