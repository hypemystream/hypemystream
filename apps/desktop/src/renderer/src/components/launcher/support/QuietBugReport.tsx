import { lazy, useState, useRef, useEffect, Suspense } from "react";
import { SupIcon } from "./SupIcons";
import { useBugReportBridge, bugReportBridge } from "./bugReportBridge";
import { drafts } from "./drafts";
import { useT } from "@hms/i18n/react";

const QuietBugSheet = lazy(() => import("./QuietBugSheet").then((m2) => ({ default: m2.QuietBugSheet })));

export function QuietBugReport({ source, activeGameId, onMessageTeam }) {
  const t2 = useT();
  const bridge = useBugReportBridge();
  const [open, setOpen] = useState(false);
  const seenSeq = useRef(bridge.openSeq);
  useEffect(() => {
    if (bridge.openSeq !== seenSeq.current) {
      seenSeq.current = bridge.openSeq;
      setOpen(true);
    }
  }, [bridge.openSeq]);
  useEffect(() => {
    bugReportBridge.setSheetOpen(open);
  }, [open]);
  useEffect(() => () => bugReportBridge.setSheetOpen(false), []);
  const canMessageTeam = bugReportBridge.hasMessageTeam() || Boolean(onMessageTeam);
  const messageTeam = () => {
    setOpen(false);
    if (bugReportBridge.messageTeam()) return;
    drafts.requestCompose();
    onMessageTeam?.();
  };
  return (
    <>
      {bridge.fabHidden === 0 && (
        <button
          type="button"
          className="bug-report-fab qbr-fab"
          onClick={() => setOpen(true)}
          title={t2("Report a game bug")}
          aria-label={t2("Report a game bug")}
          aria-haspopup="dialog"
        >
          <SupIcon name="bug" />
        </button>
      )}
      {open && (
        <Suspense fallback={null}>
          <QuietBugSheet
            source={source}
            activeGameId={activeGameId ?? null}
            onClose={() => setOpen(false)}
            onMessageTeam={canMessageTeam ? messageTeam : null}
          />
        </Suspense>
      )}
    </>
  );
}
