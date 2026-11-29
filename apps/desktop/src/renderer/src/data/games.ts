import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useSuspenseQuery, useQueryClient, useMutation } from "@tanstack/react-query";

export const gameKeys = {
  all: ["games"],
  list: () => [...gameKeys.all, "list"],
  userGames: () => ["userGames"],
};

const STABLE_STALE_TIME = 5 * 60000;
const GAME_CATALOG_REFRESH_INTERVAL = 30000;
const gameOpts = {
  list: () =>
    queryOptions({
      queryKey: gameKeys.list(),
      queryFn: () => window.api.getGames().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
      refetchInterval: GAME_CATALOG_REFRESH_INTERVAL,
    }),
  userGames: () =>
    queryOptions({
      queryKey: gameKeys.userGames(),
      queryFn: () => window.api.getUserGames().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
};
export const useGames = () => useSuspenseQuery(gameOpts.list());
export const useUserGames = () => useSuspenseQuery(gameOpts.userGames());

export const useAddUserGame = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.addUserGame(gameId).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: gameKeys.userGames() }),
  });
};

export const useRemoveUserGame = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (gameId) => window.api.removeUserGame(gameId).then(unwrapIpc),
    onSuccess: () => qc.invalidateQueries({ queryKey: gameKeys.userGames() }),
  });
};

export const useSendGameCommand = () =>
  useMutation({
    mutationFn: (input) => window.api.sendGameCommand(input).then(unwrapIpc),
  });
