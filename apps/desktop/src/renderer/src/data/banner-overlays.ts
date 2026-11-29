import { useRef, useEffect } from "react";
import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";

export const bannerOverlayKeys = {
  all: ["bannerOverlay"],
  current: () => [...bannerOverlayKeys.all, "current"],
  gameState: (bannerOverlayId, gameId) => [...bannerOverlayKeys.all, "gameState", bannerOverlayId, gameId],
  obsUrl: (bannerOverlayId) => [...bannerOverlayKeys.all, "obsUrl", bannerOverlayId],
};

const STABLE_STALE_TIME = 5 * 60000;

export const bannerOverlayOpts = {
  current: () =>
    queryOptions({
      queryKey: bannerOverlayKeys.current(),
      queryFn: () => window.api.getBannerOverlay().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  gameState: (bannerOverlayId, gameId) =>
    queryOptions({
      queryKey: bannerOverlayKeys.gameState(bannerOverlayId, gameId),
      queryFn: () => window.api.getBannerOverlayGameState({ bannerOverlayId, gameId }).then(unwrapIpc),
      staleTime: 20000,
    }),
  obsUrl: (bannerOverlayId) =>
    queryOptions({
      queryKey: bannerOverlayKeys.obsUrl(bannerOverlayId),
      queryFn: () => window.api.getBannerOverlayObsUrl(bannerOverlayId).then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
};

export const useBannerOverlayQuery = () => useQuery(bannerOverlayOpts.current());

export function useBannerOverlayOfflineGame(gameId, offline) {
  const qc = useQueryClient();
  const { data: current2 } = useBannerOverlayQuery();
  const overlayId = current2?.bannerOverlay.id ?? null;
  const storedGameId = current2?.bannerOverlay.activeGameId ?? null;
  const inFlight = useRef(null);
  useEffect(() => {
    if (!offline || !gameId || !overlayId || storedGameId === gameId || inFlight.current === gameId) return;
    inFlight.current = gameId;
    window.api
      .setBannerOverlayActiveGame({ bannerOverlayId: overlayId, gameId })
      .then((result) => {
        if (!result.ok) return;
        qc.setQueryData(bannerOverlayKeys.current(), (prev) =>
          prev
            ? {
                ...prev,
                bannerOverlay: { ...prev.bannerOverlay, activeGameId: result.data.bannerOverlay.activeGameId },
              }
            : prev,
        );
      })
      .catch(() => {})
      .finally(() => {
        if (inFlight.current === gameId) inFlight.current = null;
      });
  }, [gameId, offline, overlayId, storedGameId, qc]);
}

export const useBannerOverlayGameStateQuery = (bannerOverlayId, gameId) =>
  useQuery({
    ...bannerOverlayOpts.gameState(bannerOverlayId ?? "", gameId),
    enabled: !!bannerOverlayId,
  });

export const useUpdateBannerOverlayStyle = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.updateBannerOverlayStyle(input).then(unwrapIpc),
    onSuccess: (data) => {
      qc.setQueryData(bannerOverlayKeys.current(), (prev) =>
        prev ? { ...prev, bannerOverlay: data.bannerOverlay } : prev,
      );
      qc.invalidateQueries({ queryKey: bannerOverlayKeys.all });
    },
  });
};

export const useRotateBannerOverlaySecret = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bannerOverlayId) => window.api.rotateBannerOverlaySecret(bannerOverlayId).then(unwrapIpc),
    onSuccess: (data, bannerOverlayId) => {
      qc.setQueryData(bannerOverlayKeys.current(), (prev) =>
        prev ? { ...prev, bannerOverlay: data.bannerOverlay, obsUrl: data.url } : prev,
      );
      qc.setQueryData(bannerOverlayKeys.obsUrl(bannerOverlayId), { url: data.url });
    },
  });
};

export const useUpdateBannerOverlayGameSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.updateBannerOverlayGameSettings(input).then(unwrapIpc),
    onSuccess: (data, variables) => {
      qc.setQueryData(bannerOverlayKeys.gameState(variables.bannerOverlayId, variables.gameId), { state: data.state });
    },
  });
};

export const useUploadBannerOverlayCardArt = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.uploadBannerOverlayCardArt(input).then(unwrapIpc),
    onSuccess: (data, variables) => {
      qc.setQueryData(bannerOverlayKeys.gameState(variables.bannerOverlayId, variables.gameId), { state: data.state });
    },
  });
};

export const useRevertBannerOverlayCardArt = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.revertBannerOverlayCardArt(input).then(unwrapIpc),
    onSuccess: (data, variables) => {
      qc.setQueryData(bannerOverlayKeys.gameState(variables.bannerOverlayId, variables.gameId), { state: data.state });
    },
  });
};

export const useUpdateBannerMappingOverride = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.updateBannerOverlayMappingOverride(input).then(unwrapIpc),
    onSuccess: (data, variables) => {
      qc.setQueryData(bannerOverlayKeys.gameState(variables.bannerOverlayId, variables.gameId), { state: data.state });
      qc.invalidateQueries({ queryKey: bannerOverlayKeys.all });
    },
  });
};
