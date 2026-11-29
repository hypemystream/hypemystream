import { useMcPickServerDir } from "../../../data/setup";
import { useT } from "@hms/i18n/react";

export function Step2Location({ info, targetDir, onChange }) {
  const t2 = useT();
  const pickDir = useMcPickServerDir();
  const handleChangeLocation = async () => {
    try {
      const picked = await pickDir.mutateAsync();
      if (picked) onChange(picked);
    } catch {}
  };
  if (!info) {
    return (
      <div className="mc-setup-eula">
        <p className="mc-setup-hint">{t2("Finding the best place for your server...")}</p>
      </div>
    );
  }
  return (
    <div className="mc-setup-eula">
      <h3 className="mc-setup-subtitle">{t2("Where should we install it?")}</h3>
      <p className="mc-setup-path">
        <code>{targetDir || info.recommendedPath}</code>
      </p>
      <p className="mc-wizard-location-space">
        {t2("{gb} GB free on this drive", { gb: info.recommendedDriveFreeGb })}
      </p>
      {info.lowSpace && (
        <p className="mc-wizard-location-warn">
          {t2("This drive is running low on space.")}
          {info.alternativeDrivePath && info.alternativeDriveFreeGb != null && (
            <>
              {" "}
              <button type="button" className="mc-setup-inline-btn" onClick={() => onChange(info.alternativeDrivePath)}>
                {t2("Use the other drive ({gb} GB free)", { gb: info.alternativeDriveFreeGb })}
              </button>
            </>
          )}
        </p>
      )}
      <div style={{ marginTop: 12 }}>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={handleChangeLocation}
          disabled={pickDir.isPending}
        >
          {t2("Change location...")}
        </button>
      </div>
      <p className="mc-setup-hint">{t2("We'll create this folder for you if it doesn't exist.")}</p>
    </div>
  );
}
