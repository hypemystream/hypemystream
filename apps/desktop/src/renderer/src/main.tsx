import "./assets/index-Cm20SJea.css";
import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import { App } from "./App";
import { AppShell } from "./AppShell";
import { useRootClass } from "./components/launcher/popups/useQuietPopups";
import { bindIpcEvents } from "./data/ipc-bindings";
import { initializeAudioOutput } from "./lib/audio-output";
import { installRendererErrorReporting } from "./lib/error-reporting";
import { queryClient } from "./lib/query-client";
import { QL_TOAST_MS } from "./lib/toast";
import { initI18n } from "@hms/i18n";
import { useT } from "@hms/i18n/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";

function ToastGlyph({ d, label: label2 }) {
  return (
    <>
      <svg className="qlt-ico" viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
        <path d={d} />
      </svg>
      {label2 && <span className="qlt-sr">{label2}</span>}
    </>
  );
}
function AppToaster() {
  const t2 = useT();
  const quiet = useRootClass("quiet-launcher");
  if (!quiet) return <Toaster position="bottom-right" richColors closeButton />;
  return (
    <Toaster
      position="bottom-right"
      theme="dark"
      closeButton
      duration={QL_TOAST_MS.error}
      visibleToasts={3}
      gap={10}
      offset={{ right: 16, bottom: 52 }}
      className="qlt-toaster"
      style={{ "--width": "400px" }}
      toastOptions={{ closeButtonAriaLabel: t2("Dismiss") }}
      icons={{
        error: <ToastGlyph d="M12 6.5v7 M12 17.5h.01" label={t2("Error")} />,
        warning: <ToastGlyph d="M12 4.5l8.5 15h-17z M12 10.5v4 M12 17h.01" />,
        success: <ToastGlyph d="M6.5 12.5l3.5 3.5 7.5-8" />,
        info: <ToastGlyph d="M12 11v6 M12 7.5h.01" />,
      }}
    />
  );
}
const PreviewHost = null;
async function boot() {
  installRendererErrorReporting();
  const [res] = await Promise.all([window.api.getAppLanguage(), initializeAudioOutput()]);
  initI18n(res.ok ? res.data.language : "en", false);
  bindIpcEvents();
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <AppShell>
          <App />
        </AppShell>
        <AppToaster />
        {PreviewHost}
      </QueryClientProvider>
    </StrictMode>,
  );
}
void boot();
