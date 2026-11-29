import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery } from "@tanstack/react-query";

const appStatusKeys = {
  all: ["appStatus"],
};
const APP_STATUS_POLL_MS = 15000;
const appStatusOpts = () =>
  queryOptions({
    queryKey: appStatusKeys.all,
    queryFn: () => window.api.getAppStatus().then(unwrapIpc),
    refetchInterval: APP_STATUS_POLL_MS,
    // Keep polling while a gate screen has replaced the app (the window may sit unfocused for a long time).
    refetchIntervalInBackground: true,
    // A failed poll keeps the last answer (React Query keeps `data` on error): an outage never opens or closes a gate.
    retry: false,
  });
export const useAppStatus = (enabled) => useQuery({ ...appStatusOpts(), enabled });
