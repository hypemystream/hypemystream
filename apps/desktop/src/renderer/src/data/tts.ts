import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";

export const ttsKeys = {
  all: ["tts"],
  settings: () => [...ttsKeys.all, "settings"],
};

const ttsOpts = {
  settings: () =>
    queryOptions({
      queryKey: ttsKeys.settings(),
      queryFn: () => window.api.getTtsSettings().then(unwrapIpc),
      // Stable reference data — invalidated by useSetTtsEnabled, the TTS page's writes and refreshEntitlementViews
      // (the `tts.voices` lock rides on this read); otherwise 5 min idle.
      staleTime: 5 * 60000,
    }),
};
export const useTtsSettings = () => useQuery(ttsOpts.settings());

export const useSetTtsEnabled = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value) => window.api.setTtsEnabled(value).then(unwrapIpc),
    // Re-read after a failed save too: main keeps the switch the streamer flipped until a save lands, so the card shows
    // what the live session is doing instead of the old value (main/tts/unsaved-enabled.ts).
    onSettled: () => qc.invalidateQueries({ queryKey: ttsKeys.settings() }),
  });
};
