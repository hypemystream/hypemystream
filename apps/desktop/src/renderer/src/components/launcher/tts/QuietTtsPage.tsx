import "../../../assets/QuietTtsPage-BorYFcaX.css";
import { useEffect, useCallback, useMemo, useState, useRef } from "react";
import { useTiers } from "../../../data/auth";
import { useActivePlatform, useLiveCapabilities } from "../../../data/live";
import { usePaymentsEnabled } from "../../../data/payments";
import { ttsKeys, useTtsSettings } from "../../../data/tts";
import { playOnConfiguredAudioOutput } from "../../../lib/audio-output";
import { useUpgrade } from "../../UpgradeModal";
import { useLiveGame } from "../LiveGameContext";
import { platformLabel } from "../system/runtime";
import { TtsChooser } from "./TtsChooser";
import { TtsIcon } from "./TtsIcons";
import { useBoxSize, Count } from "./TtsParts";
import { TtsRulesPanel } from "./TtsRulesPanel";
import { AlwaysBody, FeedBody, SoundPanel, MixPanel } from "./TtsSidePanels";
import { TtsHeader, TtsStage } from "./TtsStage";
import { startRecentReads, useRecentReads } from "./recentReads";
import { whoCopy } from "./ttsCopy";
import { voiceChoiceTier } from "./ttsVoices";
import { useTtsModel } from "./useTtsModel";
import { useT, useLocale } from "@hms/i18n/react";
import { useQueryClient } from "@tanstack/react-query";

export const playClip = async (audioBase64, volume, onEnded) => {
  const audio = new Audio(`data:audio/mp3;base64,${audioBase64}`);
  audio.volume = volume;
  audio.onended = onEnded;
  await playOnConfiguredAudioOutput(audio);
  return {
    stop: () => {
      audio.onended = null;
      audio.pause();
    },
  };
};

export function QuietTtsPage({ onOpenSettings } = {}) {
  const qc = useQueryClient();
  const { liveGame, isConnected } = useLiveGame();
  const platform = useActivePlatform();
  const caps = useLiveCapabilities();
  useEffect(() => startRecentReads(window.api.onLiveEventLog), []);
  const reads2 = useRecentReads();
  const onSettingsChanged = useCallback(() => void qc.invalidateQueries({ queryKey: ttsKeys.settings() }), [qc]);
  const { data: tiersData } = useTiers();
  const paymentsEnabled = usePaymentsEnabled();
  const { openUpgrade } = useUpgrade();
  const t = useT();
  const upgrade = useMemo(
    () => ({ tier: voiceChoiceTier(tiersData?.tiers) ?? t("Pro"), paymentsEnabled, onUpgrade: openUpgrade }),
    [tiersData?.tiers, paymentsEnabled, openUpgrade, t],
  );
  const { data: ttsQuery, dataUpdatedAt } = useTtsSettings();
  const lock = useMemo(
    () =>
      ttsQuery
        ? {
            voiceLocked: ttsQuery.voiceLocked === true,
            effectiveVoice: ttsQuery.effectiveVoice ?? ttsQuery.voice,
            at: dataUpdatedAt,
          }
        : undefined,
    [ttsQuery, dataUpdatedAt],
  );
  return (
    <TtsScreen
      api={window.api}
      play={playClip}
      onSettingsChanged={onSettingsChanged}
      env={{
        platform,
        canFollow: caps.follow,
        canFanClub: caps.fanClub,
        canModerators: caps.moderators,
        isLive: isConnected,
        art: liveGame ? (liveGame.bannerUrl ?? liveGame.posterUrl ?? null) : null,
        reads: reads2,
        onOpenSettings,
        upgrade,
        lock,
      }}
    />
  );
}

export const EMPTY_ADD = { username: "", voice: null, error: null, busy: false };

export function TtsScreen({ api, play, onSettingsChanged, env, initialChooser = null, initialTab = "always" }) {
  const t = useT();
  const locale = useLocale();
  const model = useTtsModel({ api, play, onSettingsChanged });
  const { settings, status } = model;
  const { syncLock } = model;
  useEffect(() => {
    if (env.lock) syncLock(env.lock);
  }, [env.lock, syncLock]);
  const [rootEl, setRootEl] = useState(null);
  const size = useBoxSize(rootEl);
  const narrow = size.width > 0 && size.width <= 1280;
  const compact = size.width > 0 && size.width < 1600;
  const [chooser, setChooser] = useState(initialChooser);
  const [tab, setTab] = useState(initialTab);
  const [add, setAdd] = useState(EMPTY_ADD);
  const platformName = platformLabel(env.platform);
  const timeFormat = useMemo(
    () => new Intl.DateTimeFormat(locale === "en" ? undefined : locale, { hour: "2-digit", minute: "2-digit" }),
    [locale],
  );
  const who = whoCopy(t, settings.allowedUsers, env.platform);
  const cooldownSec = Math.round(settings.userCooldownMs / 1000);
  const loading = status === "loading";
  const refocus = useRef(null);
  const open = (target, from) => {
    refocus.current = from;
    setChooser(target);
  };
  useEffect(() => {
    if (chooser || !refocus.current || !rootEl) return;
    const sel = refocus.current;
    refocus.current = null;
    requestAnimationFrame(() => rootEl.querySelector(sel)?.focus());
  }, [chooser, rootEl]);
  const submitAdd = async () => {
    setAdd((a) => ({ ...a, busy: true, error: null }));
    const res = await model.addOverride(add.username, add.voice);
    setAdd((a) => (res.ok ? EMPTY_ADD : { ...a, busy: false, error: res.error }));
  };
  const crumb = !chooser
    ? null
    : chooser.kind === "global"
      ? t("Choose a voice")
      : chooser.kind === "viewer"
        ? t("Voice for {name}", { name: `@${chooser.override.tiktokUsername}` })
        : add.username.trim()
          ? t("Voice for {name}", { name: `@${add.username.trim().replace(/^@+/, "")}` })
          : t("Voice for a new viewer");
  const always = (
    <AlwaysBody
      model={model}
      platformName={platformName}
      lead={who.overrideLead}
      cooldownSec={cooldownSec}
      add={add}
      onAddChange={(username) => setAdd((a) => ({ ...a, username, error: null }))}
      onAddSubmit={() => void submitAdd()}
      onPickAddVoice={() => open({ kind: "add", username: add.username, voice: add.voice }, ".qt-vsel")}
      onEditVoice={(o) => open({ kind: "viewer", override: o }, `[data-edit="${o.id}"]`)}
      upgrade={env.upgrade}
    />
  );
  const feed = (
    <FeedBody model={model} reads={env.reads} isLive={env.isLive} timeFormat={timeFormat} upgrade={env.upgrade} />
  );
  const liveBadge = env.isLive && settings.enabled && !loading;
  const overrideCount = model.overrides.length - model.removing.length;
  return (
    <div className="qtts" ref={setRootEl}>
      <div className={`qt-ambient${settings.enabled || loading ? "" : " is-off"}`} aria-hidden="true">
        {env.art && <img src={env.art} alt="" draggable={false} />}
      </div>
      <div className={`qt-page${chooser ? " is-chooser" : ""}`}>
        <TtsHeader model={model} platformName={platformName} crumb={crumb} onCrumbBack={() => setChooser(null)} />
        {status === "error" ? (
          <section className="qt-glass qt-loaderr" role="alert">
            <span className="qt-ei" aria-hidden="true">
              <TtsIcon name="alert" />
            </span>
            <b>{t("Couldn't load your text to speech settings")}</b>
            <p>{model.loadError}</p>
            <button type="button" className="qt-btn qt-btn--pri" onClick={model.reload}>
              <TtsIcon name="restart" />
              {t("Try again")}
            </button>
          </section>
        ) : chooser ? (
          <TtsChooser
            model={model}
            target={chooser}
            narrow={narrow}
            upgrade={env.upgrade}
            onClose={() => setChooser(null)}
            onPickedForAdd={(voice) => setAdd((a) => ({ ...a, voice }))}
          />
        ) : (
          <>
            <TtsStage
              model={model}
              isLive={env.isLive}
              platformName={platformName}
              art={env.art}
              reads={env.reads}
              timeFormat={timeFormat}
              upgrade={env.upgrade}
              onChangeVoice={() => open({ kind: "global", pool: false }, ".qt-vacts .qt-btn--sec")}
              onOpenPool={() => open({ kind: "global", pool: true }, ".qt-vacts .qt-btn--sec")}
              onOpenSettings={env.onOpenSettings}
            />
            <div className="qt-col">
              {loading ? (
                <SkeletonPanel title={t("What gets read")} kind="flow" />
              ) : (
                <TtsRulesPanel
                  model={model}
                  platform={env.platform}
                  canFollow={env.canFollow}
                  canFanClub={env.canFanClub}
                  canModerators={env.canModerators}
                />
              )}
            </div>
            <div className="qt-col">
              {loading ? (
                <SkeletonPanel title={t("How it sounds")} kind="sound" />
              ) : (
                <SoundPanel model={model} onOpenSettings={env.onOpenSettings} />
              )}
              {narrow ? (
                <section className="qt-glass qt-ovr qt-ovr--fill qt-tabbed">
                  <header className="qt-phd">
                    <div className="qt-pswitch" role="tablist" aria-label={t("Recently read and always read")}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "always"}
                        className={tab === "always" ? "is-on" : undefined}
                        onClick={() => setTab("always")}
                      >
                        {t("Always read")}
                        {!loading && <Count n={overrideCount} />}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "reads"}
                        className={tab === "reads" ? "is-on" : undefined}
                        onClick={() => setTab("reads")}
                      >
                        {liveBadge && <span className="qt-dot is-live" aria-hidden="true" />}
                        {t("Recently read")}
                      </button>
                    </div>
                  </header>
                  <div className={`qt-tabbody${tab === "reads" ? " qt-tabbody--feed" : ""}`} role="tabpanel">
                    {loading ? (
                      <SkeletonBody kind={tab === "always" ? "ovr" : "feed"} />
                    ) : tab === "always" ? (
                      always
                    ) : (
                      feed
                    )}
                  </div>
                </section>
              ) : (
                <section className="qt-glass qt-ovr qt-ovr--fill" aria-label={t("Always read")}>
                  <header className="qt-phd">
                    <h2>{t("Always read")}</h2>
                    {!loading && <Count n={overrideCount} />}
                  </header>
                  {loading ? <SkeletonBody kind="ovr" /> : always}
                </section>
              )}
            </div>
            {!narrow && (
              <div className="qt-col qt-colC">
                <section className="qt-glass qt-feed" aria-label={t("Recently read")}>
                  <header className="qt-phd">
                    <h2>{t("Recently read")}</h2>
                    {liveBadge && (
                      <span className="qt-flb">
                        <span className="qt-dot is-live" aria-hidden="true" />
                        {t("LIVE")}
                      </span>
                    )}
                  </header>
                  <p className="qt-desc">{t("What was read aloud this session, newest first.")}</p>
                  {loading ? <SkeletonBody kind="feed" /> : feed}
                </section>
                {loading ? (
                  <SkeletonPanel title={t("Random voice mix")} kind="mix" />
                ) : (
                  <MixPanel
                    model={model}
                    compact={compact}
                    onOpenPool={() => open({ kind: "global", pool: true }, ".qt-mix .qt-see")}
                  />
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function SkeletonBody({ kind }) {
  const row = (i) => (
    <div key={i} className="qt-sk-r">
      <i className="qt-sk-c" />
      <div className="qt-sk-l">
        <i style={{ width: "46%" }} />
        <i style={{ width: "72%", height: 10 }} />
      </div>
      <i className="qt-sk-b" />
    </div>
  );
  const bubble = (w, i) => (
    <div key={i} className="qt-sk-r">
      <i className="qt-sk-c" />
      <div className="qt-sk-l">
        <i style={{ width: "30%", height: 10 }} />
        <i style={{ width: `${w}%` }} />
      </div>
    </div>
  );
  return (
    <div className="qt-sk" aria-hidden="true">
      {kind === "flow" && (
        <>
          <i style={{ height: 36, borderRadius: 10 }} />
          {[0, 1, 2, 3, 4].map(row)}
        </>
      )}
      {kind === "sound" && (
        <>
          <i style={{ height: 10, marginTop: 6 }} />
          <i style={{ width: "60%", marginTop: 6 }} />
        </>
      )}
      {kind === "feed" && [70, 55, 80, 62, 74, 50].map(bubble)}
      {kind === "ovr" && (
        <>
          <i style={{ width: "80%", height: 10 }} />
          {[0, 1].map(row)}
          <i style={{ height: 34, borderRadius: 9 }} />
        </>
      )}
      {kind === "mix" && (
        <div className="qt-sk-mix">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <i key={i} />
          ))}
        </div>
      )}
    </div>
  );
}

export function SkeletonPanel({ title, kind }) {
  return (
    <section className={`qt-glass qt-${kind}`} aria-busy="true" aria-label={title}>
      <header className="qt-phd">
        <h2>{title}</h2>
      </header>
      <SkeletonBody kind={kind} />
    </section>
  );
}
