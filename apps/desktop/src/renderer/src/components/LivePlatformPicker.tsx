import { platformLabel } from "../data/live";
import { useT } from "@hms/i18n/react";

export function LivePlatformPicker({ value, onChange, disabled }) {
  const t2 = useT();
  const platforms = ["tiktok"];
  if (platforms.length <= 1) return null;
  return (
    <div className="auth-input-group">
      <span className="label">{t2("Platform")}</span>
      <div style={{ display: "flex", gap: 8 }}>
        {platforms.map((platform) => (
          <button
            key={platform}
            type="button"
            aria-pressed={value === platform}
            className={`btn btn--lg ${value === platform ? "btn--primary" : "btn--secondary"}`}
            onClick={() => onChange(platform)}
            disabled={disabled}
            style={{ flex: 1 }}
          >
            {platformLabel(platform)}
          </button>
        ))}
      </div>
    </div>
  );
}
