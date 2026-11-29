import { useEffect } from "react";
import { notify } from "../../../lib/toast";

export function useActionErrorToast({ actionError, dismissActionError }) {
  useEffect(() => {
    if (!actionError) return;
    notify.error(actionError, { id: "qg-action-error" });
    dismissActionError();
  }, [actionError, dismissActionError]);
}
