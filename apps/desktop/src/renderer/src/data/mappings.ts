import { bannerOverlayKeys } from "./banner-overlays";
import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useSuspenseQuery, useQueryClient, useMutation } from "@tanstack/react-query";

export const triggerMappingKeys = {
  all: ["triggerMappings"],
  list: (gameId) => [...triggerMappingKeys.all, gameId],
};

export const gameCommandKeys = {
  all: ["gameCommands"],
  list: (gameId) => [...gameCommandKeys.all, gameId],
};

export const giftKeys = {
  all: ["gifts"],
  // Partitioned by platform so a YouTube session and a TikTok session never share a cache entry:
  // without the platform in the key, TanStack would serve the first-fetched platform's catalog to the
  // other and never refetch on switch. An absent platform ("all") is the legacy whole-catalog fetch.
  list: (platform) => [...giftKeys.all, "list", platform ?? "all"],
};

export const soundboardKeys = {
  all: ["soundboard"],
  settings: () => [...soundboardKeys.all, "settings"],
  mappings: () => [...soundboardKeys.all, "mappings"],
};

export const jumpscareKeys = {
  all: ["jumpscare"],
  settings: () => [...jumpscareKeys.all, "settings"],
  mappings: () => [...jumpscareKeys.all, "mappings"],
  displayMode: () => [...jumpscareKeys.all, "displayMode"],
};

const STABLE_STALE_TIME = 5 * 60000;

export const triggerMappingOpts = {
  list: (gameId) =>
    queryOptions({
      queryKey: triggerMappingKeys.list(gameId),
      queryFn: () => window.api.getTriggerMappings(gameId).then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
};

export const gameCommandOpts = {
  list: (gameId) =>
    queryOptions({
      queryKey: gameCommandKeys.list(gameId),
      queryFn: () => window.api.getGameCommands(gameId).then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
};

export const giftOpts = {
  // `platform` scopes the fetch to one platform's closed catalog over the wire (GET /api/gifts?platform=…).
  // Omit it for the whole catalog (banner-overlay label lookups, which must resolve any platform's gift).
  list: (platform) =>
    queryOptions({
      queryKey: giftKeys.list(platform),
      queryFn: () => window.api.getGifts(platform).then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
};

export const soundboardOpts = {
  settings: () =>
    queryOptions({
      queryKey: soundboardKeys.settings(),
      queryFn: () => window.api.getSoundboardSettings().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  mappings: () =>
    queryOptions({
      queryKey: soundboardKeys.mappings(),
      queryFn: () => window.api.getSoundboardMappings().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
};

export const jumpscareOpts = {
  settings: () =>
    queryOptions({
      queryKey: jumpscareKeys.settings(),
      queryFn: () => window.api.getJumpscareSettings().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  mappings: () =>
    queryOptions({
      queryKey: jumpscareKeys.mappings(),
      queryFn: () => window.api.getJumpscareMappings().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  displayMode: () =>
    queryOptions({
      queryKey: jumpscareKeys.displayMode(),
      queryFn: () => window.api.getJumpscareDisplayMode().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
};

export const useTriggerMappings = (gameId) => useSuspenseQuery(triggerMappingOpts.list(gameId));
export const useGameCommands = (gameId) => useSuspenseQuery(gameCommandOpts.list(gameId));
export const useGifts = (platform) => useSuspenseQuery(giftOpts.list(platform));
export const useSoundboardSettings = () => useSuspenseQuery(soundboardOpts.settings());
export const useSoundboardMappings = () => useSuspenseQuery(soundboardOpts.mappings());
export const useJumpscareSettings = () => useSuspenseQuery(jumpscareOpts.settings());
export const useJumpscareMappings = () => useSuspenseQuery(jumpscareOpts.mappings());
export const useJumpscareDisplayMode = () => useSuspenseQuery(jumpscareOpts.displayMode());

export const useCreateTriggerMapping = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.createTriggerMapping(input).then(unwrapIpc),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: triggerMappingKeys.list(variables.gameId) });
      qc.invalidateQueries({ queryKey: bannerOverlayKeys.all });
    },
  });
};

export const useUpdateTriggerMapping = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => {
      const { gameId: _gameId, ...rest } = input;
      return window.api.updateTriggerMapping(rest).then(unwrapIpc);
    },
    onSuccess: (data, variables) => {
      qc.setQueryData(triggerMappingKeys.list(variables.gameId), (current2) =>
        current2?.map((mapping) => (mapping.id === data.id ? data : mapping)),
      );
      qc.invalidateQueries({ queryKey: triggerMappingKeys.list(variables.gameId) });
      qc.invalidateQueries({ queryKey: bannerOverlayKeys.all });
    },
  });
};

export const useDeleteTriggerMapping = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id: id2 }) => window.api.deleteTriggerMapping(id2).then(unwrapIpc),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: triggerMappingKeys.list(variables.gameId) });
      qc.invalidateQueries({ queryKey: bannerOverlayKeys.all });
    },
  });
};

export const useReorderTriggerMappings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.reorderTriggerMappings(input).then(unwrapIpc),
    onMutate: async (input) => {
      const key = triggerMappingKeys.list(input.gameId);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData(key);
      if (previous) {
        const position = new Map(input.orderedIds.map((id, i) => [id, i]));
        const reordered = previous
          .filter((m2) => position.has(m2.id))
          .sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
        let next = 0;
        qc.setQueryData(
          key,
          previous.map((m2) => (position.has(m2.id) ? reordered[next++] : m2)),
        );
      }
      return { previous };
    },
    onSuccess: (data, variables) => {
      qc.setQueryData(triggerMappingKeys.list(variables.gameId), data);
      qc.invalidateQueries({ queryKey: bannerOverlayKeys.all });
    },
    onError: (_err, variables, context) => {
      if (context?.previous) qc.setQueryData(triggerMappingKeys.list(variables.gameId), context.previous);
      qc.invalidateQueries({ queryKey: triggerMappingKeys.list(variables.gameId) });
    },
  });
};

export const useCreateMappingShare = () =>
  useMutation({
    mutationFn: (input) => window.api.createMappingShare(input).then(unwrapIpc),
  });

export const useLookupMappingShare = () =>
  useMutation({
    mutationFn: (code) => window.api.lookupMappingShare(code).then(unwrapIpc),
  });

export const useImportMappingShare = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.importMappingShare(input).then(unwrapIpc),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: triggerMappingKeys.list(data.gameId) });
      qc.invalidateQueries({ queryKey: giftKeys.all });
      qc.invalidateQueries({ queryKey: bannerOverlayKeys.all });
    },
  });
};

export const useSetSoundboardEnabled = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value) => window.api.setSoundboardEnabled(value).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: soundboardKeys.settings() }),
  });
};

export const useCreateSoundboardMapping = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.createSoundboardMapping(input).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: soundboardKeys.mappings() }),
  });
};

export const useUpdateSoundboardMapping = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.updateSoundboardMapping(input).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: soundboardKeys.mappings() }),
  });
};

export const useDeleteSoundboardMapping = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => window.api.deleteSoundboardMapping(id).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: soundboardKeys.mappings() }),
  });
};

export const useSetJumpscareEnabled = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value) => window.api.setJumpscareEnabled(value).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: jumpscareKeys.settings() }),
  });
};

export const useSetJumpscareDisplayMode = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (mode) => window.api.setJumpscareDisplayMode(mode).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: jumpscareKeys.displayMode() }),
  });
};

export const useCreateJumpscareMapping = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.createJumpscareMapping(input).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: jumpscareKeys.mappings() }),
  });
};

export const useUpdateJumpscareMapping = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.updateJumpscareMapping(input).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: jumpscareKeys.mappings() }),
  });
};

export const useDeleteJumpscareMapping = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => window.api.deleteJumpscareMapping(id).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: jumpscareKeys.mappings() }),
  });
};

export const usePickJumpscareMedia = () =>
  useMutation({
    mutationFn: () => window.api.pickJumpscareMedia().then(unwrapIpc),
  });

export const useTestJumpscare = () =>
  useMutation({
    mutationFn: (data) => window.api.testJumpscare(data).then(unwrapIpc),
  });
