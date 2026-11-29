import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";

const soundOverlapKeys = {
  all: ["sound-overlap"],
  settings: () => [...soundOverlapKeys.all, "settings"],
};
const soundOverlapOpts = {
  settings: () =>
    queryOptions({
      queryKey: soundOverlapKeys.settings(),
      queryFn: () => window.api.getSoundOverlapSettings().then(unwrapIpc),
      staleTime: 5 * 60000,
    }),
};
export const useSoundOverlapSettings = () => useQuery(soundOverlapOpts.settings());

export const useUpdateSoundOverlapSetting = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.setSoundOverlapSetting({ key: input.key, value: input.value }).then(unwrapIpc),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: soundOverlapKeys.settings() });
      const previous = qc.getQueryData(soundOverlapKeys.settings());
      if (previous) {
        qc.setQueryData(soundOverlapKeys.settings(), {
          ...previous,
          [input.key]: input.value,
        });
      }
      return { previous };
    },
    onError: (_err, _input, ctx) => {
      if (ctx?.previous) qc.setQueryData(soundOverlapKeys.settings(), ctx.previous);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: soundOverlapKeys.settings() }),
  });
};
