import { useT } from "@hms/i18n/react";

export function Step3Configure({ maxPlayers, ramGb, onMaxPlayersChange, onRamChange }) {
  const t2 = useT();
  return (
    <div className="mc-setup-eula">
      <h3 className="mc-setup-subtitle">{t2("Server settings")}</h3>
      <div className="mc-ram-config">
        <label className="mc-ram-label">{t2("Player slots")}</label>
        <div className="mc-ram-row">
          <input
            type="range"
            min={2}
            max={50}
            step={1}
            value={maxPlayers}
            onChange={(e) => onMaxPlayersChange(Number.parseInt(e.target.value, 10))}
            className="mc-ram-slider"
          />
          <span className="mc-ram-value">{maxPlayers}</span>
        </div>
        <p className="mc-setup-hint">{t2("How many players can join at once. Default is 10.")}</p>
      </div>
      <div className="mc-ram-config">
        <label className="mc-ram-label">{t2("Server RAM")}</label>
        <div className="mc-ram-row">
          <input
            type="range"
            min={2}
            max={16}
            step={1}
            value={ramGb}
            onChange={(e) => onRamChange(Number.parseInt(e.target.value, 10))}
            className="mc-ram-slider"
          />
          <span className="mc-ram-value">{t2("{gb} GB", { gb: ramGb })}</span>
        </div>
        <p className="mc-setup-hint">{t2("Memory allocated to the server. We picked a value based on your PC.")}</p>
      </div>
    </div>
  );
}
