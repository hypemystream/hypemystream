import { PopIcon } from "../../launcher/popups/icons";
import { useQuietPopups } from "../../launcher/popups/useQuietPopups";
import { useT } from "@hms/i18n/react";

export function EacBypassBanner() {
  const t2 = useT();
  const quietLauncher = useQuietPopups();
  const detail = (
    <>
      {t2("This game's mods require launching")} <em>{t2("without")}</em>{" "}
      {t2(
        `EAC. Multiplayer on official servers is unavailable while modded — single-player and community servers continue to work normally. You'll see an "EOS login Timeout" error on launch; that's expected, just click OK.`,
      )}
    </>
  );
  if (quietLauncher) {
    return (
      <div className="qp-ncard qp-ncard--danger" role="note" aria-label={t2("Easy Anti-Cheat warning")}>
        <PopIcon name="warn" />
        <div>
          <b>{t2("Easy Anti-Cheat is bypassed.")}</b>
          <p>{detail}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="setup-wizard__eac-banner" role="note" aria-label={t2("Easy Anti-Cheat warning")}>
      <span className="setup-wizard__eac-icon" aria-hidden="true">
        ⚠
      </span>
      <div className="setup-wizard__eac-body">
        <strong>{t2("Easy Anti-Cheat is bypassed.")}</strong> {detail}
      </div>
    </div>
  );
}
