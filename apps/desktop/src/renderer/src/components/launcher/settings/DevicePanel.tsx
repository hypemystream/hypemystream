import { giftMarketFlagUrl } from "../../../lib/gift-flags";
import { QlSelect } from "../QlSelect";
import { GITHUB_RELEASES_URL, QsIcon } from "../system/icons";
import { Scope } from "./AccountPanel";
import { BrandBolt } from "./icons";
import { LOCALES, tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

function deviceIcon(label) {
  return label && /head(phone|set)/i.test(label) ? "head" : "speaker";
}
const LOCALE_FLAG = {
  en: "GB",
  fr: "FR",
  es: "ES",
  de: "DE",
  pt: "PT",
  it: "IT",
  ro: "RO",
  ja: "JP",
  ko: "KR",
};
function LocaleFlag({ locale }) {
  return <img className="qse-flag qse-lflag" src={giftMarketFlagUrl(LOCALE_FLAG[locale])} alt="" draggable={false} />;
}

export function DevicePanel({ model }) {
  const t = useT();
  const { language, audio, app, cache } = model;
  const current = LOCALES.find((l) => l.code === language.locale) ?? LOCALES[0];
  const languageOptions = LOCALES.map((l) => ({ value: l.code, label: l.label }));
  const missing = audio.deviceId !== "" && !audio.devices.some((d) => d.deviceId === audio.deviceId);
  const audioOptions = [
    { value: "", label: t("System default") },
    ...(missing
      ? [
          {
            value: audio.deviceId,
            label: t("{device} (currently unavailable)", { device: audio.label ?? t("Previously selected device") }),
          },
        ]
      : []),
    ...audio.devices.map((d) => ({ value: d.deviceId, label: d.label })),
  ];
  const chosen = audio.devices.find((d) => d.deviceId === audio.deviceId) ?? null;
  const audioName = audio.deviceId === "" ? t("System default") : (chosen?.label ?? audio.label);
  return (
    <section className="qse-glass qse-pnl qse-pnl-dev">
      <div className="qse-grp">
        <header className="qse-ghd">
          <span className="qse-gi">
            <QsIcon name="pc" size={17} />
          </span>
          <h2>{t("Language & sound")}</h2>
          <Scope on="pc" />
        </header>
        <div className="qse-row qse-stack">
          <div
            className="qse-top"
            title={t("Applies immediately. Messages from the server may still appear in English.")}
          >
            <b>{t("App language")}</b>
            <span className="qse-lhint qse-tiles-only">{t("Switches straight away")}</span>
          </div>
          <fieldset className="qse-lgrid">
            <legend className="qse-sr">{t("App language")}</legend>
            {LOCALES.map((l) => (
              <label key={l.code} className={`qse-lopt${l.code === language.locale ? " is-on" : ""}`} lang={l.code}>
                <input
                  type="radio"
                  name="qse-app-language"
                  value={l.code}
                  checked={l.code === language.locale}
                  onChange={() => language.onChange(l.code)}
                />
                <LocaleFlag locale={l.code} />
                <span className="qse-nm">{l.label}</span>
              </label>
            ))}
          </fieldset>
          <div className="qse-pick qse-pick-sel qse-drop-only">
            <span className="qse-badge is-flag" aria-hidden="true">
              <LocaleFlag locale={current.code} />
            </span>
            <QlSelect
              value={language.locale}
              onChange={language.onChange}
              options={languageOptions}
              label={t("App language")}
              className="qse-qls"
            />
            <span className="qse-pick-sub">{t("Switches straight away")}</span>
          </div>
        </div>
        <div className="qse-row qse-stack">
          <div className="qse-top">
            <b>{t("Where sounds play")}</b>
            <span className="qse-ts">{t("Gift sounds and text to speech")}</span>
            <button type="button" className="qse-tbtn" onClick={audio.onTest}>
              <QsIcon name="play" size={13} />
              {t("Test sound")}
            </button>
          </div>
          <div className={`qse-pick qse-pick-sel${missing ? " is-warn" : ""}${audio.error ? " is-bad" : ""}`}>
            <span className={`qse-badge${missing ? " is-warn" : ""}`} aria-hidden="true">
              <QsIcon name={missing ? "warn" : deviceIcon(audioName)} size={17} />
            </span>
            <QlSelect
              value={audio.deviceId}
              onChange={audio.onChange}
              options={audioOptions}
              label={t("Audio output")}
              className="qse-qls"
            />
            {audio.error ? (
              <span className="qse-pick-sub qse-pick-err" role="alert">
                <QsIcon name="warn" size={13} />
                <span className="el">{t("Could not save audio output · kept this one")}</span>
                <span className="es">{t("Could not save · kept this")}</span>
              </span>
            ) : (
              <span className="qse-pick-sub">
                {missing
                  ? t("Unplugged · plug it back in or pick another")
                  : audio.deviceId === ""
                    ? tCount(audio.devices.length, "Follows Windows · 1 output", "Follows Windows · {count} outputs")
                    : t("Saved on this PC only")}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="qse-app">
        <header className="qse-ghd">
          <span className="qse-gi">
            <QsIcon name="bolt" size={17} />
          </span>
          <h2>{t("App")}</h2>
          <Scope on="pc" />
        </header>
        <div className="qse-ver">
          <span className="qse-bigmark">
            <BrandBolt size={22} />
          </span>
          <UpdateLine version={app.version} update={app.update} />
          {app.update.kind === "ready" && (
            <button type="button" className="qse-btn sm pri" onClick={app.onInstall}>
              {t("Restart to update")}
            </button>
          )}
          {app.update.kind === "manual" ? (
            <button
              type="button"
              className="qse-wnl"
              title={GITHUB_RELEASES_URL}
              onClick={() => void window.api.openUrl(GITHUB_RELEASES_URL)}
            >
              Releases
              <QsIcon name="right" size={15} />
            </button>
          ) : (
            <button type="button" className="qse-wnl" onClick={app.onWhatsNew}>
              {t("What's new")}
              <QsIcon name="right" size={15} />
            </button>
          )}
        </div>
        <div className="qse-fix">
          <span className="qse-fi" aria-hidden="true">
            <QsIcon name="refresh" size={16} />
          </span>
          <div className="qse-lab">
            <b>{t("Sounds or banners missing?")}</b>
            <span>{t("Clears this PC's cache, then reloads the app.")}</span>
          </div>
          <button type="button" className="qse-btn sm sec" disabled={cache.clearing} onClick={cache.onClear}>
            {cache.clearing && <span className="qse-spin" aria-hidden="true" />}
            {cache.clearing ? t("Clearing…") : t("Clear cache & reload")}
          </button>
        </div>
      </div>
    </section>
  );
}

function UpdateLine({ version, update }) {
  const t = useT();
  const v = version ? `v${version}` : "";
  let dot = "ql-dot-ok";
  let status;
  let extra = null;
  switch (update.kind) {
    case "dev":
      dot = "ql-dot-off";
      status = t("DEV MODE");
      break;
    case "current":
      status = t("Up to date");
      extra = t("updates install on close");
      break;
    case "checking":
      dot = "ql-dot-off";
      status = t("Checking for updates…");
      break;
    case "available":
      dot = "ql-dot-warn";
      status = t("Update {version} available — starting download…", { version: update.version });
      break;
    case "downloading":
      dot = "ql-dot-warn";
      status = t("Downloading update… {percent}%", { percent: Math.round(update.percent) });
      break;
    case "ready":
      dot = "ql-dot-warn";
      status = t("Update {version} is ready", { version: update.version });
      break;
    case "error":
      dot = "ql-dot-warn";
      status = t("Update failed");
      break;
    case "manual":
      // Self-hosted build: no auto-updater; new versions are published on GitHub Releases.
      dot = "ql-dot-off";
      status = "New versions are on GitHub Releases";
      break;
    default:
      dot = "ql-dot-off";
      status = t("Updates install by themselves");
  }
  const title = update.kind === "error" ? update.message : extra ? `${status} · ${extra}` : status;
  return (
    <div className="qse-vt" title={title}>
      <b>
        <span className="an">HypeMyStream</span>
        <span className="vn2 ql-num">{v}</span>
      </b>
      <span className="qse-vs">
        <span className={`ql-dot ${dot}`} />
        {v && (
          <span className="vn1 ql-num">
            {v}
            {" · "}
          </span>
        )}
        <i>{status}</i>
        {extra && (
          <i className="vx">
            {" · "}
            {extra}
          </i>
        )}
      </span>
    </div>
  );
}
