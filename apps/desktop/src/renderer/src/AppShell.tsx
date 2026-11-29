import { takeRendererCrash, QuietCrashScreen } from "./components/launcher/system/crash";
import { QuietAppLoading, QuietAppFallback } from "./components/launcher/system/fallback";
import { ViewShell } from "@hms/query-client";

function AppLoadingSkeleton() {
  return <QuietAppLoading />;
}
function AppErrorFallback(props) {
  return <QuietAppFallback {...props} />;
}

export function AppShell({ children }) {
  const crash = takeRendererCrash();
  if (crash) return <QuietCrashScreen info={crash} />;
  return (
    <ViewShell skeleton={<AppLoadingSkeleton />} errorFallback={(props) => <AppErrorFallback {...props} />}>
      {children}
    </ViewShell>
  );
}
