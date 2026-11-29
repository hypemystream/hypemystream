import { QsIcon } from "../system/icons";
import { AccountPanel } from "./AccountPanel";
import { DevicePanel } from "./DevicePanel";
import { Hero } from "./Hero";
import { OverlapPanel } from "./OverlapPanel";
import { useT } from "@hms/i18n/react";

export function SettingsScreen({ model, preview }) {
  const t = useT();
  const pop = preview?.pop;
  return (
    <div className="qse">
      <div className="qse-root">
        {model.ambientArt && (
          <div className="qse-ambient" aria-hidden="true">
            <img src={model.ambientArt} alt="" draggable={false} />
          </div>
        )}
        <div className="qse-page">
          <div className="qse-phead">
            {model.onBack && (
              <button type="button" className="qse-back" onClick={model.onBack}>
                <QsIcon name="left" size={17} />
                {t("Play")}
              </button>
            )}
            <h1>{t("Settings")}</h1>
            <span className="qse-sub">{t("Your account, this PC, and how sounds behave when gifts pile up.")}</span>
            <span className="qse-sp" />
            <SaveChip save={model.save} />
          </div>
          <Hero
            model={model}
            defaultPop={pop === "region" || pop === "handle" ? pop : undefined}
            defaultSearch={preview?.search}
            defaultDraft={preview?.draft}
          />
          <div className="qse-cols">
            <AccountPanel
              model={model}
              defaultPop={pop === "password" || pop === "plan" || pop === "plan-confirm" ? pop : undefined}
              defaultPassword={preview?.password}
            />
            <DevicePanel model={model} />
            <OverlapPanel model={model} />
          </div>
        </div>
      </div>
    </div>
  );
}

function SaveChip({ save }) {
  const t = useT();
  return (
    <output className={`qse-saved${save.kind === "error" ? " is-err" : ""}`} title={t("Changes save by themselves")}>
      {save.kind === "saved" && (
        <>
          <QsIcon name="check" size={15} className="qse-saved-ok" />
          {t("Saved")}
        </>
      )}
      {save.kind === "saving" && (
        <>
          <span className="qse-spin" aria-hidden="true" />
          {t("Saving…")}
        </>
      )}
      {save.kind === "error" && (
        <>
          <QsIcon name="warn" size={15} className="qse-saved-err" />
          {t("Couldn't save")}
          <button type="button" className="qse-rty" onClick={save.retry}>
            {t("Retry")}
          </button>
        </>
      )}
    </output>
  );
}
