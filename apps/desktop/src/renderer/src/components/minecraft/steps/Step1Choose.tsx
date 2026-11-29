import { useT } from "@hms/i18n/react";

export function Step1Choose({ gameName, onCreateNew, onUseExisting, busyExisting }) {
  const t2 = useT();
  return (
    <div className="mc-setup-choose">
      <p className="mc-setup-desc">
        {t2(
          "Set up a Minecraft server so {name} can talk to the app. We'll download Paper 1.21 and get everything ready for you.",
          { name: gameName },
        )}
      </p>
      <div className="mc-setup-options">
        <button type="button" className="mc-setup-option" onClick={onCreateNew}>
          <span className="mc-setup-option-icon">+</span>
          <span className="mc-setup-option-title">{t2("Create a new server")}</span>
          <span className="mc-setup-option-desc">{t2("Recommended — we pick a folder, slots and RAM for you")}</span>
        </button>
        <button type="button" className="mc-setup-option" onClick={onUseExisting} disabled={busyExisting}>
          <span className="mc-setup-option-icon">...</span>
          <span className="mc-setup-option-title">{t2("Use a server I already have")}</span>
          <span className="mc-setup-option-desc">
            {busyExisting ? t2("Opening file picker...") : t2("Point us at an existing server JAR")}
          </span>
        </button>
      </div>
    </div>
  );
}
