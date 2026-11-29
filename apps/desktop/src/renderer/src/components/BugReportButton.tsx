import { QuietBugReport } from "./launcher/support/QuietBugReport";

export function BugReportButton({ source, activeGameId, onMessageTeam }) {
  return <QuietBugReport source={source} activeGameId={activeGameId} onMessageTeam={onMessageTeam} />;
}
