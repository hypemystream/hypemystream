import { useId, useState } from "react";
import { QsIcon } from "../system/icons";
import { Scope, Toggle } from "./AccountPanel";
import { useT } from "@hms/i18n/react";

const EULER_STREAM_URL = "https://www.eulerstream.com";

/** Local mode only: how this PC connects to TikTok LIVE (own Euler Stream sign key, offline simulation). */
export function TikTokLiveGroup({ tiktok }) {
  const t = useT();
  const keyId = useId();
  const keyHelpId = useId();
  const simId = useId();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState(null);
  const saveKey = async (key) => {
    setError(null);
    const err = await tiktok.onSaveKey(key);
    if (err) setError(err);
    else setDraft("");
  };
  return (
    <div className="qse-grp">
      <header className="qse-ghd">
        <span className="qse-gi">
          <QsIcon name="tiktok" size={17} />
        </span>
        <h2>{t("TikTok LIVE")}</h2>
        <Scope on="pc" />
      </header>
      <div className="qse-row qse-stack">
        <div className="qse-top">
          <b id={keyId}>{t("Euler Stream sign key")}</b>
          <span className="qse-ts">
            {tiktok.hasSignKey ? t("Saved ({hint})", { hint: tiktok.signKeyHint ?? "" }) : t("Optional")}
          </span>
        </div>
        <p className="qse-hint" id={keyHelpId}>
          <QsIcon name="info" size={17} />
          <span>
            {t("TikTok LIVE needs a signing service; a free key from")}{" "}
            <a href={EULER_STREAM_URL} target="_blank" rel="noopener noreferrer">
              eulerstream.com
            </a>{" "}
            {t("gives you your own limits. Without one, the shared free limits apply.")}
          </span>
        </p>
        <form
          className="qse-fld"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) void saveKey(draft.trim());
          }}
        >
          <span className={`qse-uin${error ? " is-bad" : ""}`}>
            <input
              type="password"
              value={draft}
              placeholder={tiktok.hasSignKey ? t("Paste a new key to replace it") : t("Paste your API key")}
              spellCheck={false}
              autoComplete="off"
              aria-labelledby={keyId}
              aria-describedby={keyHelpId}
              aria-invalid={error ? true : undefined}
              readOnly={tiktok.saving}
              onChange={(e) => {
                setDraft(e.target.value);
                setError(null);
              }}
            />
          </span>
          <div className="qse-acts">
            {tiktok.hasSignKey && (
              <button
                type="button"
                className="qse-btn sm quiet"
                disabled={tiktok.saving}
                onClick={() => void saveKey(null)}
              >
                {t("Remove key")}
              </button>
            )}
            <button type="submit" className="qse-btn sm pri" disabled={tiktok.saving || !draft.trim()}>
              {t("Save")}
            </button>
          </div>
        </form>
        {error && (
          <p className="qse-uerr" role="alert">
            <QsIcon name="alert" size={16} />
            <span>{error}</span>
          </p>
        )}
      </div>
      <div className="qse-row">
        <div className="qse-lab">
          <b id={simId}>{t("Offline simulation")}</b>
          <span className="h3e">
            {tiktok.simulationForced
              ? t("Forced on by HMS_LIVE_SIMULATION=1")
              : t("Don't connect to TikTok; only test events reach your games")}
          </span>
        </div>
        <Toggle
          checked={tiktok.simulation}
          labelledBy={simId}
          onChange={(next) => {
            if (!tiktok.simulationForced) tiktok.onSimulation(next);
          }}
        />
      </div>
    </div>
  );
}
