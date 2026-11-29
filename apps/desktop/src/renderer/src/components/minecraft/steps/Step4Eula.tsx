import { useMcDetectJava, useMcInstallJava } from "../../../data/setup";
import { useT } from "@hms/i18n/react";

export function Step4Eula({ eulaAccepted, onEulaChange }) {
  const t2 = useT();
  const { data: javaInfo } = useMcDetectJava();
  const installJava = useMcInstallJava();
  return (
    <div className="mc-setup-eula">
      <h3 className="mc-setup-subtitle">{t2("Minecraft EULA")}</h3>
      <p className="mc-setup-desc">
        {t2("To run a Minecraft server you must agree to the")}{" "}
        <a
          href="https://aka.ms/MinecraftEULA"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "var(--accent)", textDecoration: "underline" }}
        >
          {t2("Minecraft End User License Agreement")}
        </a>
        .
      </p>
      <label className="mc-java-checkbox-label">
        <input type="checkbox" checked={eulaAccepted} onChange={(e) => onEulaChange(e.target.checked)} />
        <span>{t2("I agree to the Minecraft EULA")}</span>
      </label>
      <div className="mc-java-config" style={{ marginTop: 16 }}>
        <span className="mc-ram-label">Java</span>
        {javaInfo === undefined ? (
          <p className="mc-setup-hint">{t2("Checking for Java...")}</p>
        ) : javaInfo.installed ? (
          <div className="mc-java-detected">
            <span style={{ color: "var(--accent)" }}>{t2("Java detected")}</span>
            <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>(v{javaInfo.version})</span>
          </div>
        ) : (
          <div>
            <p className="mc-setup-hint">{t2("Java 21+ is required. We can install Liberica JDK 21 for you.")}</p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => installJava.mutate()}
              disabled={installJava.isPending}
            >
              {installJava.isPending ? t2("Installing Java...") : t2("Install Java")}
            </button>
            {installJava.isError && (
              <p className="mc-wizard-location-warn">
                {t2("Java install failed. You can retry, or install Java 21 manually and reopen this wizard.")}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
