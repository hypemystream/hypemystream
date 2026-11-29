import { useEffect } from "react";
import { useAutoUpdateStatus } from "../data/system";
import { FloatingUpdateNotice } from "./launcher/chrome/NoticeRail";
import { useNoticeState } from "./launcher/chrome/model";
import { useT } from "@hms/i18n/react";

export function UpdateTitleBar(_props) {
  const t2 = useT();
  useEffect(() => {
    document.documentElement.classList.add("ql-chrome");
    return () => document.documentElement.classList.remove("ql-chrome");
  }, []);
  const { data: autoUpdate } = useAutoUpdateStatus();
  const quietBarMounted = useNoticeState().bars > 0;
  const downloadingPercent =
    autoUpdate?.state === "downloading" ? Math.max(0, Math.min(100, Math.round(autoUpdate.info.percent))) : 0;
  const titlebarIndicatorTitle =
    autoUpdate?.state === "checking"
      ? t2("Checking for updates…")
      : autoUpdate?.state === "available"
        ? t2("Update {version} available — starting download…", { version: autoUpdate.info.version })
        : autoUpdate?.state === "downloading"
          ? t2("Downloading update… {percent}%", { percent: downloadingPercent })
          : "";
  return (
    <>
      <div className="titlebar">
        <span className="titlebar-title">HypeMyStream</span>
        {autoUpdate?.state === "checking" && (
          <span
            className="titlebar-update-indicator titlebar-update-indicator--checking"
            title={titlebarIndicatorTitle}
            aria-label={titlebarIndicatorTitle}
          />
        )}
      </div>
      {!quietBarMounted && <FloatingUpdateNotice />}
    </>
  );
}
