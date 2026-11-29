import { memo, useState, useEffect } from "react";
import { mergeLiveActivityEntry } from "../live-event-log";
import { TRIGGER_ICONS } from "./triggerMeta";
import { useT } from "@hms/i18n/react";

const NO_ENTRIES = [];

export const LiveActivityPanel = memo(function LiveActivityPanel2({ timeFormat, resetKey, visible, Renderer }) {
  const t2 = useT();
  const [eventLog, setEventLog] = useState([]);
  useEffect(() => {
    const cleanupLog = window.api.onLiveEventLog((entry) => {
      setEventLog((prev) => mergeLiveActivityEntry(prev, entry));
    });
    return () => {
      cleanupLog();
    };
  }, []);
  useEffect(() => {
    setEventLog([]);
  }, [resetKey]);
  if (Renderer) return <Renderer entries={visible ? eventLog.slice(0, 20) : NO_ENTRIES} timeFormat={timeFormat} />;
  if (!visible || eventLog.length === 0) return null;
  return (
    <div className="banner-live-activity">
      <div className="banner-live-activity-header">
        <span className="banner-live-activity-dot" />
        <span>{t2("Live Activity")}</span>
      </div>
      <div className="banner-live-activity-list">
        {eventLog.slice(0, 20).map((entry, i) => (
          <div key={entry.coalesceKey ?? `${entry.timestamp}-${i}`} className="banner-live-activity-row">
            <span className="banner-live-activity-icon">{TRIGGER_ICONS[entry.trigger] ?? ""}</span>
            <span className="banner-live-activity-label">{entry.label}</span>
            <span className="banner-live-activity-time">{timeFormat.format(new Date(entry.timestamp))}</span>
          </div>
        ))}
      </div>
    </div>
  );
});
