import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError, IpcError } from "./unwrap";

export interface ClientDeps {
  /** Called when any query/mutation throws an unauthorized error. */
  onUnauthorized: () => void;
  /** Called for any mutation error that is not unauthorized. */
  onMutationError: (err: unknown) => void;
  /** Called for any query error that is not unauthorized. Optional. */
  onQueryError?: (err: unknown) => void;
}

/**
 * The ONLY error that signs the user out. Since #1829 the API answers `UNAUTHORIZED` / 401 only when the
 * session really is invalid or expired; an unreachable auth store is 503 `SERVER_ERROR`.
 */
const isUnauthorized = (err: unknown): boolean =>
  (err instanceof IpcError && err.code === "UNAUTHORIZED") || (err instanceof ApiError && err.status === 401);

/** No answer / the API is struggling: worth a few more retries before an error screen. Never a logout. */
const TRANSIENT_IPC_CODES = new Set(["NETWORK_ERROR", "SERVER_ERROR"]);
const isTransient = (err: unknown): boolean =>
  (err instanceof IpcError && TRANSIENT_IPC_CODES.has(err.code)) || (err instanceof ApiError && err.status >= 500);

/** Retries for a transient failure (React Query's exponential backoff: ~1 + 2 + 4 s); anything else gets one. */
const TRANSIENT_QUERY_RETRIES = 3;

export function createQueryClient(deps: ClientDeps): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (count, err) => !isUnauthorized(err) && count < (isTransient(err) ? TRANSIENT_QUERY_RETRIES : 1),
      },
      mutations: { retry: false },
    },
    queryCache: new QueryCache({
      onError: (err) => {
        if (isUnauthorized(err)) {
          deps.onUnauthorized();
          return;
        }
        deps.onQueryError?.(err);
      },
    }),
    mutationCache: new MutationCache({
      onError: (err) => {
        if (isUnauthorized(err)) {
          deps.onUnauthorized();
          return;
        }
        deps.onMutationError(err);
      },
    }),
  });
}
