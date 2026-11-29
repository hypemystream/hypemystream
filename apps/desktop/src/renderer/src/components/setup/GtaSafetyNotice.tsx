import { PopIcon } from "../launcher/popups/icons";
import { useQuietPopups } from "../launcher/popups/useQuietPopups";
import { useT } from "@hms/i18n/react";

export function GtaSafetyNotice({
  acknowledged,
  onAcknowledgedChange,
  launchFlag,
  showLauncherInstructions = false,
  hideHeading = false,
}) {
  const t2 = useT();
  const quietLauncher = useQuietPopups();
  if (quietLauncher) {
    return (
      <>
        {!hideHeading && (
          <>
            <h3 className="gta-wizard__heading">{t2("GTA mod safety")}</h3>
            <p className="gta-wizard__lede">
              {t2("HypeMyStream GTA mods are for Story Mode only. BattlEye must be disabled for mods to load.")}
            </p>
          </>
        )}
        <div className="qp-ncard qp-ncard--danger">
          <PopIcon name="warn" />
          <div>
            <b>{t2("Do not use GTA Online while mods are installed")}</b>
            <p>
              {t2(
                "Before returning to GTA Online, we recommend uninstalling GTA V, clearing any files left in the installation folder, and reinstalling the game.",
              )}
            </p>
          </div>
        </div>
        {showLauncherInstructions && (
          <section className="qp-ncard" aria-labelledby="gta-battleye-help">
            <PopIcon name="info" />
            <div>
              <b id="gta-battleye-help">{t2("How to disable BattlEye")}</b>
              <dl className="qp-launchers">
                <dt>Steam</dt>
                <dd>
                  {t2("Library → right-click GTA V → Properties → General → enter {flag} in Launch Options.", {
                    flag: "-nobattleye",
                  })}
                </dd>
                <dt>{t2("Epic Games")}</dt>
                <dd>
                  {t2("Library → select the three dots by GTA V → Manage → enable Launch Options → enter {flag}.", {
                    flag: "-nobattleye",
                  })}
                </dd>
                <dt>{t2("Rockstar Games")}</dt>
                <dd>{t2("Settings → clear the Enable BattlEye checkbox.")}</dd>
              </dl>
            </div>
          </section>
        )}
        {launchFlag && (
          <div className="qp-ncard">
            <PopIcon name="info" />
            <div>
              <b>{t2("Disable BattlEye before launching")}</b>
              <p>
                {t2("Add this to GTA V's Steam Launch Options:")} <code>{launchFlag}</code>
              </p>
            </div>
          </div>
        )}
        <label className="qp-chk">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event2) => onAcknowledgedChange(event2.target.checked)}
          />
          <span>{t2("I understand — these mods are for Story Mode only")}</span>
        </label>
      </>
    );
  }
  return (
    <>
      <h3 className="gta-wizard__heading">
        <span className="gta-wizard__heading-icon" aria-hidden="true">
          🛡️
        </span>
        {t2("GTA mod safety")}
      </h3>
      <p className="gta-wizard__lede">
        {t2("HypeMyStream GTA mods are for Story Mode only. BattlEye must be disabled for mods to load.")}
      </p>
      <div className="gta-wizard-card gta-wizard-card--danger">
        <span className="gta-wizard-card__icon" aria-hidden="true">
          ⚠️
        </span>
        <div className="gta-wizard-card__body">
          <p className="gta-wizard-card__title">{t2("Do not use GTA Online while mods are installed")}</p>
          <p className="gta-wizard-card__detail">
            {t2(
              "Before returning to GTA Online, we recommend uninstalling GTA V, clearing any files left in the installation folder, and reinstalling the game.",
            )}
          </p>
        </div>
      </div>
      {showLauncherInstructions && (
        <section className="gta-safety-launchers" aria-labelledby="gta-battleye-help">
          <h4 id="gta-battleye-help" className="gta-safety-launchers__heading">
            {t2("How to disable BattlEye")}
          </h4>
          <div className="gta-safety-launchers__list">
            <div className="gta-safety-launcher">
              <strong>Steam</strong>
              <span>
                {t2("Library → right-click GTA V → Properties → General → enter {flag} in Launch Options.", {
                  flag: "-nobattleye",
                })}
              </span>
            </div>
            <div className="gta-safety-launcher">
              <strong>{t2("Epic Games")}</strong>
              <span>
                {t2("Library → select the three dots by GTA V → Manage → enable Launch Options → enter {flag}.", {
                  flag: "-nobattleye",
                })}
              </span>
            </div>
            <div className="gta-safety-launcher">
              <strong>{t2("Rockstar Games")}</strong>
              <span>{t2("Settings → clear the Enable BattlEye checkbox.")}</span>
            </div>
          </div>
        </section>
      )}
      {launchFlag && (
        <div className="gta-wizard-card">
          <span className="gta-wizard-card__icon" aria-hidden="true">
            ✓
          </span>
          <div className="gta-wizard-card__body">
            <p className="gta-wizard-card__title">{t2("Disable BattlEye before launching")}</p>
            <p className="gta-wizard-card__detail">
              {t2("Add this to GTA V's Steam Launch Options:")} <code>{launchFlag}</code>
            </p>
          </div>
        </div>
      )}
      <label className="launch-confirm__ack">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(event2) => onAcknowledgedChange(event2.target.checked)}
        />
        <span>{t2("I understand — these mods are for Story Mode only")}</span>
      </label>
    </>
  );
}
