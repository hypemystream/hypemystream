import { useRef, useEffect } from "react";
import { notify } from "../../../lib/toast";
import { muteNoticeFor, formatMuteNoticeTime } from "./mute-notices";
import { useT } from "@hms/i18n/react";

const TOAST_ID = "mute-wheel-notice";

export function MuteWheelNotices() {
  const t2 = useT();
  const tRef = useRef(t2);
  tRef.current = t2;
  useEffect(() => {
    let prev = null;
    let endTimer = null;
    const apply = (next) => {
      const notice = muteNoticeFor(prev, next);
      prev = next;
      if (endTimer !== null) {
        clearTimeout(endTimer);
        endTimer = null;
      }
      if (notice?.kind === "mute") {
        notify.warning(tRef.current("Mute now — {time}", { time: formatMuteNoticeTime(notice.remainingMs) }), {
          id: TOAST_ID,
        });
      } else if (notice?.kind === "finished") {
        notify.success(tRef.current("Mute timer finished — you can unmute"), { id: TOAST_ID });
      }
      if (next.live && next.muteRemainingMs > 0) {
        endTimer = setTimeout(
          () => apply({ live: true, muteRemainingMs: 0, at: next.at + next.muteRemainingMs }),
          next.muteRemainingMs + 250,
        );
      }
    };
    const off = window.api.onMuteWheelState((state) =>
      apply({ live: state.live, muteRemainingMs: state.muteRemainingMs, at: state.at }),
    );
    return () => {
      off();
      if (endTimer !== null) clearTimeout(endTimer);
    };
  }, []);
  return null;
}
