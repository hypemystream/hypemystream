import { authKeys } from "./auth";
import { giftKeys } from "./mappings";
import { unwrapIpc } from "@hms/query-client";
import { useQueryClient, useMutation } from "@tanstack/react-query";

export const useSetTikTokRegion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (region) => window.api.setTikTokRegion(region).then(unwrapIpc),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: giftKeys.all }),
        queryClient.invalidateQueries({ queryKey: authKeys.me() }),
      ]);
    },
  });
};
