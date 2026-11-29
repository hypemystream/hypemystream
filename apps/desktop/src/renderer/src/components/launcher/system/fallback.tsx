import { useEffect } from "react";
import { authKeys } from "../../../data/auth";
import { reportCaughtError, classifyError } from "./runtime";
import { QuietOfflineScreen, QuietAppErrorScreen, QuietBootScreen } from "./screens";
import { useQueryClient } from "@tanstack/react-query";

export function QuietAppFallback({ error: error2, resetErrorBoundary }) {
  useEffect(() => {
    reportCaughtError(error2, "app-boundary");
  }, [error2]);
  const kind = classifyError(error2);
  if (kind === "net" || kind === "server") {
    return <QuietOfflineScreen cause={kind} error={error2} onRecovered={resetErrorBoundary} />;
  }
  return <QuietAppErrorScreen error={error2} onRetry={resetErrorBoundary} />;
}

export function QuietAppLoading() {
  const qc = useQueryClient();
  let signedIn = false;
  try {
    signedIn = Boolean(qc.getQueryData(authKeys.me())?.user);
  } catch {
    signedIn = false;
  }
  return <QuietBootScreen phase={signedIn ? "games" : "account"} />;
}
