import { useState } from "react";
import { lockCopy } from "../../lock-copy";
import { ProFeaturePill } from "../ProFeature";
import { QuietConfirm } from "../popups/QuietConfirm";
import { QgPopover, QgMenuItem } from "../quiet-game/QgPopover";
import { QsPanelLoading, QsPanelError, QsSaveError } from "../system/InlineStates";
import { MwCopyGuide } from "./MwCopyGuide";
import { MwFontLinks, MwDesignTab } from "./MwDesignTab";
import { MwIcon, MuteWheelGlyph } from "./MwIcons";
import { MwPreview } from "./MwPreview";
import { MwSettingsTab } from "./MwSettingsTab";
import { MwTriggersTab } from "./MwTriggersTab";
import { MwWheelsTab } from "./MwWheelsTab";
import { platformTriggers, isMuteGuideHidden } from "./mute-model";
import { MUTE_WHEEL_SOURCE_SIZE } from "@hms/api-contract";
import { useT } from "@hms/i18n/react";

export function MuteWheelPageView(props) {
  const t = useT();
  const { state, dto, config, live, platform, platformName, initial } = props;
  const [tab, setTab] = useState(initial?.tab ?? "design");
  const [guide, setGuide] = useState(initial?.guide ? { copied: true } : null);
  const [regen, setRegen] = useState(initial?.regenerate ?? false);
  const [menu, setMenu] = useState(null);
  const [copyState, setCopyState] = useState("idle");
  const [url, setUrl] = useState(dto?.obsUrl ?? null);
  const locked = dto?.locked ?? false;
  const enabled = dto?.enabled ?? false;
  const ready = state === "ready" && dto && config;
  const triggers = config ? platformTriggers(config.triggers, platform) : [];
  const activeTriggers = triggers.filter((tr) => tr.enabled).length;
  const { width, height } = MUTE_WHEEL_SOURCE_SIZE;
  const shownUrl = dto?.obsUrl ?? url;
  const copy = async () => {
    setCopyState("busy");
    const result = await props.copyLink();
    if (result.url) setUrl(result.url);
    setCopyState(result.copied ? "copied" : "error");
    setTimeout(() => setCopyState("idle"), 1800);
    return result.copied;
  };
  const tabs = [
    { id: "design", label: t("Design") },
    { id: "wheels", label: t("Wheels") },
    { id: "triggers", label: t("Triggers"), count: triggers.length },
    { id: "settings", label: t("Settings") },
  ];
  return (
    <div className="qmu">
      <div className="qmu-ambient" aria-hidden="true" />
      {config && <MwFontLinks style={config.style} />}
      <div className="qmu-studio">
        <header className="qmu-head">
          {props.onBack && (
            <button type="button" className="qmu-back" onClick={props.onBack}>
              <MwIcon name="left" />
              {t("Play")}
            </button>
          )}
          <span className="qmu-emblem" aria-hidden="true">
            <MuteWheelGlyph size={20} />
          </span>
          <h1>{t("Mute Wheel")}</h1>
          <span className="qmu-sub">{t("Viewers spin a wheel that mutes you, or saves you.")}</span>
          <span className="qmu-sp" />
          {ready && <SaveState status={props.saveStatus} onRetry={props.onRetrySave} />}
          <div className={`qmu-onoff${enabled && !locked ? "" : " is-off"}`}>
            <span className={`qmu-dot${enabled && !locked ? " is-on" : ""}`} aria-hidden="true" />
            <span>{locked ? t("Locked") : enabled ? t("On") : t("Off")}</span>
            <button
              type="button"
              className="qmu-tg"
              role="switch"
              aria-checked={enabled && !locked}
              aria-label={t("Mute Wheel on")}
              disabled={!ready || locked || props.toggleBusy}
              onClick={() => props.onToggle(!enabled)}
            />
          </div>
          <button
            type="button"
            className="qmu-btn qmu-btn--sec"
            disabled={!ready || locked || copyState === "busy"}
            title={locked ? lockCopy(t, props.onUpgrade !== undefined).feature : undefined}
            onClick={async () => {
              const copied = await copy();
              if (!isMuteGuideHidden()) setGuide({ copied });
            }}
          >
            <MwIcon name={copyState === "copied" ? "check" : "copy"} />
            <span aria-live="polite">
              {copyState === "copied" ? t("Copied") : copyState === "error" ? t("Copy failed") : t("Copy link")}
            </span>
          </button>
          <button
            type="button"
            className="qmu-iconbtn qmu-iconbtn--lg"
            aria-label={t("More")}
            aria-haspopup="menu"
            aria-expanded={!!menu}
            disabled={!ready}
            onClick={(e) => setMenu(menu ? null : e.currentTarget)}
          >
            <MwIcon name="more" />
          </button>
          {menu && (
            <QgPopover anchor={menu} onClose={() => setMenu(null)} align="right" label={t("More")}>
              <QgMenuItem icon={<MwIcon name="help" />} onClick={() => setGuide({ copied: null })}>
                {t("How to add it")}
              </QgMenuItem>
              <QgMenuItem
                icon={<MwIcon name="refresh" />}
                onClick={() => setRegen(true)}
                disabled={!dto?.exists || locked}
                note={dto?.exists ? undefined : t("Copy the link first")}
              >
                {t("Regenerate link")}
              </QgMenuItem>
            </QgPopover>
          )}
        </header>
        <div className="qmu-band">
          <span className={`qmu-chip${live?.live ? " is-ok" : ""}`}>
            <span className={`qmu-dot${live?.live ? " is-on" : ""}`} aria-hidden="true" />
            {live?.live ? t("Live") : t("Not live")}
          </span>
          <span className={`qmu-chip${activeTriggers > 0 ? " is-ok" : " is-warn"}`}>
            <span className={`qmu-dot${activeTriggers > 0 ? " is-on" : " is-warn"}`} aria-hidden="true" />
            {t("Triggers on {platform}: {count}", { platform: platformName, count: activeTriggers })}
          </span>
          <span className="qmu-sp" />
          <span className="qmu-band-hint">
            {t("Recommended size: {size}", { size: `${width} × ${height}` })}
            {" · "}
            <button type="button" className="qmu-link" onClick={() => setGuide({ copied: null })} disabled={!ready}>
              {t("How to add it")}
            </button>
          </span>
          {locked && <ProFeaturePill onUpgrade={props.onUpgrade} />}
        </div>
        {state === "loading" && (
          <div className="qmu-body">
            <section className="qmu-pnl qmu-prev">
              <QsPanelLoading rows={3} />
            </section>
            <section className="qmu-pnl qmu-edit">
              <QsPanelLoading rows={5} />
            </section>
          </div>
        )}
        {state === "error" && (
          <div className="qmu-body qmu-body--one">
            <section className="qmu-pnl qmu-errpnl">
              <QsPanelError
                title={t("Couldn't load your Mute Wheel")}
                body={t("Check your connection and try again. Nothing was changed.")}
                error={props.error}
                onRetry={props.onRetry}
                retrying={props.retrying}
              />
            </section>
          </div>
        )}
        {ready && config && (
          <div className="qmu-body">
            <MwPreview
              config={config}
              live={live}
              locked={locked}
              enabled={enabled}
              overlay={props.overlayTests}
              onControl={props.onControl}
              onUpgrade={props.onUpgrade}
            />
            <section className="qmu-pnl qmu-edit" aria-label={t("Settings")}>
              <div className="qmu-tabs" role="tablist" aria-label={t("Mute Wheel")}>
                {tabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    className={`qmu-tab${tab === item.id ? " is-on" : ""}`}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                    {item.count !== undefined && <span className="qmu-count ql-num">{item.count}</span>}
                  </button>
                ))}
              </div>
              <div className="qmu-scroll" role="tabpanel">
                {tab === "design" && <MwDesignTab config={config} onEdit={props.onEdit} disabled={false} />}
                {tab === "wheels" && <MwWheelsTab config={config} onEdit={props.onEdit} disabled={false} />}
                {tab === "triggers" && (
                  <MwTriggersTab
                    config={config}
                    platform={platform}
                    platformName={platformName}
                    onEdit={props.onEdit}
                    disabled={false}
                    initialSheet={initial?.sheet ?? null}
                  />
                )}
                {tab === "settings" && <MwSettingsTab config={config} onEdit={props.onEdit} disabled={false} />}
              </div>
            </section>
          </div>
        )}
      </div>
      {guide && (
        <MwCopyGuide
          url={shownUrl}
          copied={guide.copied}
          onCopy={copy}
          onRegenerate={() => {
            setGuide(null);
            setRegen(true);
          }}
          onClose={() => setGuide(null)}
        />
      )}
      {regen && (
        <QuietConfirm
          icon="refresh"
          tone="warning"
          title={t("Make a new link?")}
          lede={t("The old link stops working. Paste the new one into OBS or TikTok LIVE Studio.")}
          confirmLabel={t("Make a new link")}
          pendingLabel={t("Making…")}
          pending={props.regenerating}
          onCancel={() => setRegen(false)}
          onConfirm={async () => {
            if (await props.regenerate()) setRegen(false);
          }}
        />
      )}
    </div>
  );
}

function SaveState({ status, onRetry }) {
  const t = useT();
  if (status === "error") return <QsSaveError onRetry={onRetry} />;
  return (
    <span className="qmu-saved" aria-live="polite">
      {status === "saving" ? (
        <>
          <span className="qmu-spin" aria-hidden="true" />
          {t("Saving…")}
        </>
      ) : (
        <>
          <MwIcon name="check" />
          {t("Saved automatically")}
        </>
      )}
    </span>
  );
}
