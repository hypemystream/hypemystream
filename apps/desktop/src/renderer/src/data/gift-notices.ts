import { unwrapIpc } from "@hms/query-client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";

export function giftNoticeScopeForGame(gameId) {
  return `game:${gameId}`;
}

const giftNoticeKeys = {
  all: ["gift-notices"],
  scope: (scope) => [...giftNoticeKeys.all, scope],
};

export function useGiftRemovalNotice(scope, enabled) {
  return useQuery({
    queryKey: giftNoticeKeys.scope(scope),
    queryFn: async () => unwrapIpc(await window.api.getGiftNotice(scope)),
    enabled,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useAckGiftNotice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ scope, runId }) => unwrapIpc(await window.api.ackGiftNotice(scope, runId)),
    onMutate: ({ scope, runId }) => {
      queryClient.setQueryData(giftNoticeKeys.scope(scope), { runId, items: [] });
    },
  });
}
