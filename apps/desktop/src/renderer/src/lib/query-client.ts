import { authEvents } from "../data/auth-events";
import { authKeys } from "../data/auth";
import { t } from "@hms/i18n";
import { createQueryClient } from "@hms/query-client";
import { toast } from "sonner";

export function expireSession() {
  queryClient.setQueryData(authKeys.me(), null);
  authEvents.emit("logout");
  queueMicrotask(() => queryClient.clear());
}

export const queryClient = createQueryClient({
  onUnauthorized: expireSession,
  onMutationError: (err) => {
    const message = err instanceof Error ? err.message || t("Something went wrong") : t("Something went wrong");
    toast.error(message);
  },
});
