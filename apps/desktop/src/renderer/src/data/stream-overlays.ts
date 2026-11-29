import { useState, useEffect } from "react";
import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";

const EMPTY_STREAM_OVERLAYS_LIVE = {
  live: false,
  countsLikes: false,
  roomTotal: null,
  gameId: null,
  overlays: {},
};
const streamOverlayKeys = {
  all: ["stream-overlays"],
  list: () => [...streamOverlayKeys.all, "list"],
  live: () => [...streamOverlayKeys.all, "live"],
};
export const STREAM_OVERLAYS_NEEDS_RESTART = "NEEDS_RESTART";
class StreamOverlaysUnavailableError extends Error {
  code = STREAM_OVERLAYS_NEEDS_RESTART;
  constructor() {
    super("Restart HypeMyStream to finish updating.");
  }
}
function api(name2) {
  const fn = window.api?.[name2];
  if (typeof fn !== "function") throw new StreamOverlaysUnavailableError();
  return fn;
}
function streamOverlaysAvailable() {
  return typeof window.api?.getStreamOverlays === "function";
}
const streamOverlayOpts = {
  list: () =>
    queryOptions({
      queryKey: streamOverlayKeys.list(),
      queryFn: async () => api("getStreamOverlays")().then(unwrapIpc),
      staleTime: 60000,
      // The "restart to finish updating" state never gets better by retrying.
      retry: (count, error2) => !(error2 instanceof StreamOverlaysUnavailableError) && count < 2,
    }),
};
export const useStreamOverlays = () => useQuery(streamOverlayOpts.list());
function upsertOverlayInCache(prev, overlay2) {
  if (!prev) return prev;
  const exists = prev.overlays.some((o) => o.id === overlay2.id);
  return {
    ...prev,
    overlays: exists ? prev.overlays.map((o) => (o.id === overlay2.id ? overlay2 : o)) : [...prev.overlays, overlay2],
  };
}
function useOverlayWrite(run) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (overlay2) => {
      qc.setQueryData(streamOverlayKeys.list(), (prev) => upsertOverlayInCache(prev, overlay2));
    },
  });
}
export const useCreateStreamOverlay = () =>
  useOverlayWrite((input) => api("createStreamOverlay")(input).then(unwrapIpc));
export const useDuplicateStreamOverlay = () =>
  useOverlayWrite((id2) => api("duplicateStreamOverlay")({ id: id2 }).then(unwrapIpc));

export const useDeleteStreamOverlay = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id2) => api("deleteStreamOverlay")({ id: id2 }).then(unwrapIpc),
    onSuccess: (_data, id2) => {
      qc.setQueryData(streamOverlayKeys.list(), (prev) =>
        prev ? { ...prev, overlays: prev.overlays.filter((o) => o.id !== id2) } : prev,
      );
    },
  });
};

export async function patchStreamOverlay(id2, patch) {
  return api("updateStreamOverlay")({ id: id2, patch }).then(unwrapIpc);
}

export async function saveStreamOverlayGame(id2, gameId, config) {
  return api("saveStreamOverlayGame")({ id: id2, gameId, config }).then(unwrapIpc);
}

export async function deleteStreamOverlayGame(id2, gameId) {
  return api("deleteStreamOverlayGame")({ id: id2, gameId }).then(unwrapIpc);
}

export async function getStreamOverlayUrl(id2) {
  return api("getStreamOverlayUrl")({ id: id2 })
    .then(unwrapIpc)
    .then((r) => r.obsUrl);
}

export async function regenerateStreamOverlayUrl(id2) {
  return api("regenerateStreamOverlayUrl")({ id: id2 })
    .then(unwrapIpc)
    .then((r) => r.obsUrl);
}

export function useCacheOverlay() {
  const qc = useQueryClient();
  return (overlay2) => qc.setQueryData(streamOverlayKeys.list(), (prev) => upsertOverlayInCache(prev, overlay2));
}

export function useStreamOverlaysLive() {
  const [snapshot, setSnapshot] = useState(EMPTY_STREAM_OVERLAYS_LIVE);
  useEffect(() => {
    if (!streamOverlaysAvailable()) return;
    let alive = true;
    let pushed = false;
    const off = window.api.onStreamOverlaysLive((next) => {
      pushed = true;
      if (alive) setSnapshot(next);
    });
    window.api
      .getStreamOverlaysLive()
      .then((r) => {
        if (alive && !pushed && r.ok) setSnapshot(r.data);
      })
      .catch(() => {});
    return () => {
      alive = false;
      off();
    };
  }, []);
  return snapshot;
}

export function useStreamOverlaysOfflineGame(gameId, platform, ready) {
  useEffect(() => {
    if (!ready) return;
    const bridge = window.api;
    if (typeof bridge?.setStreamOverlaysOfflineGame !== "function") return;
    bridge.setStreamOverlaysOfflineGame({ gameId, platform }).catch(() => {});
  }, [gameId, platform, ready]);
}
