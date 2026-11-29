import { useRef, useState } from "react";
import { useKeyboardTestCountdown } from "../../hooks/useKeyboardTestCountdown";
import { useT } from "@hms/i18n/react";

export function useKeyboardSettings({ game: game2, platform }) {
  const t2 = useT();
  const {
    countdown: keyboardTestCountdown,
    start: startKeyboardTest,
    cancel: cancelKeyboardTest,
  } = useKeyboardTestCountdown(game2.id);
  const keyboardTestCountdownRef = useRef(keyboardTestCountdown);
  keyboardTestCountdownRef.current = keyboardTestCountdown;
  const [keyboardGapMs, setKeyboardGapMs] = useState(game2.keyboardGapMs ?? 250);
  const [savingKeyboardGap, setSavingKeyboardGap] = useState(false);
  const [cloningDefaults, setCloningDefaults] = useState(false);
  const [cloneDefaultsMsg, setCloneDefaultsMsg] = useState(null);
  const handleCopyKeyboardDefaults = async () => {
    setCloningDefaults(true);
    setCloneDefaultsMsg(null);
    const res = await window.api.cloneKeyboardDefaults(game2.id, platform);
    if (res.ok) {
      const added = res.data.length;
      if (added === 0) {
        setCloneDefaultsMsg(t2("No admin defaults found for this game."));
      } else if (platform === "youtube") {
        setCloneDefaultsMsg(
          added === 1
            ? t2("Added {count} mapping (trigger: subscribe — change per row).", { count: added })
            : t2("Added {count} mappings (trigger: subscribe — change per row).", { count: added }),
        );
      } else {
        setCloneDefaultsMsg(
          added === 1
            ? t2("Added {count} mapping (trigger: follower — change per row).", { count: added })
            : t2("Added {count} mappings (trigger: follower — change per row).", { count: added }),
        );
      }
    } else {
      setCloneDefaultsMsg(t2("Copy failed: {message}", { message: res.message }));
    }
    setCloningDefaults(false);
  };
  const handleSaveKeyboardGap = async () => {
    setSavingKeyboardGap(true);
    await window.api.setKeyboardUserGapMs(game2.id, Math.max(0, Math.round(keyboardGapMs)));
    setSavingKeyboardGap(false);
  };
  return {
    keyboardTestCountdown,
    keyboardTestCountdownRef,
    startKeyboardTest,
    cancelKeyboardTest,
    keyboardGapMs,
    setKeyboardGapMs,
    savingKeyboardGap,
    handleSaveKeyboardGap,
    cloningDefaults,
    cloneDefaultsMsg,
    handleCopyKeyboardDefaults,
  };
}
