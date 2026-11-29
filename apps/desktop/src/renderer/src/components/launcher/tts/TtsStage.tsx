import { useState } from "react";
import { findVoiceById, voicesForLanguage, DEFAULT_TTS_VOICE_ID } from "../../../../../shared/tts-voices";
import { lockCopy } from "../../lock-copy";
import { TtsIcon } from "./TtsIcons";
import { useBoxSize, VoiceAvatar, Wave } from "./TtsParts";
import {
  hideLockedVoices,
  languageLabel,
  voiceFlag,
  RANDOM_POOL,
  pickRandom,
  languageFlag,
  VOICE_TOTAL,
} from "./ttsVoices";
import { useT } from "@hms/i18n/react";

const KIND_VOICE = {
  Standard: "Standard voice",
  Character: "Character voice",
  Disney: "Disney voice",
  Seasonal: "Seasonal voice",
  Singing: "Singing voice",
  Other: "Other voice",
};

export function kindVoiceLabel(kind) {
  return KIND_VOICE[kind] ?? "Other voice";
}

const READ_WAVE = [6, 12, 9, 14, 7];

export function TtsHeader({ model, platformName, crumb, onCrumbBack }) {
  const t = useT();
  const { status, settings, save } = model;
  const loading = status !== "ready";
  const on = settings.enabled;
  return (
    <div className="qt-head">
      {crumb ? (
        <nav className="qt-crumb" aria-label={t("Text to speech")}>
          <button type="button" onClick={onCrumbBack}>
            {t("Text to speech")}
          </button>
          <TtsIcon name="right" />
          <h1>{crumb}</h1>
        </nav>
      ) : (
        <h1>{t("Text to speech")}</h1>
      )}
      <span className="qt-scope" title={t("Text to speech settings are the same in every game")}>
        <TtsIcon name="globe" />
        <span className="qt-scope-long">{t("Same for all your games")}</span>
        <span className="qt-scope-short">{t("Same for all games")}</span>
      </span>
      <span className="qt-sub">
        {t("Reads your {platform} chat aloud, in the voice you pick.", { platform: platformName })}
      </span>
      <span className="qt-sp" />
      {status === "loading" ? (
        <output className="qt-saved">
          <span className="qt-spin" />
          <span className="qt-long">{t("Loading your settings…")}</span>
          <span className="qt-short">{t("Loading…")}</span>
        </output>
      ) : save.failed ? (
        <button
          type="button"
          className="qt-saved qt-saved--bad"
          title={t("Your last change didn't reach our server. Retry to save it again.")}
          onClick={save.retry}
        >
          <TtsIcon name="alert" />
          <span>{t("Couldn't save")}</span>
          <span className="qt-rt">
            <TtsIcon name="restart" />
            {t("Retry")}
          </span>
        </button>
      ) : status === "ready" ? (
        <output className="qt-saved">
          <TtsIcon name="check" />
          <span className="qt-long">{save.saving ? t("Saving…") : t("Saved automatically")}</span>
          <span className="qt-short">{save.saving ? t("Saving…") : t("Saved")}</span>
        </output>
      ) : null}
      <div
        className={`qt-master${!loading && !on ? " is-off" : ""}`}
        title={
          loading
            ? t("Checking your settings")
            : on
              ? t("On: chat is read aloud while you're LIVE")
              : t("Off: turn it on to read chat aloud while you're LIVE")
        }
      >
        <span className={`qt-dot ${!loading && on ? "is-ok" : "is-off"}`} aria-hidden="true" />
        <span className="qt-master-l">{t("Read chat aloud")}</span>
        <button
          type="button"
          role="switch"
          className="qt-tg"
          aria-checked={!loading && on}
          aria-label={on && !loading ? t("Disable text to speech") : t("Enable text to speech")}
          disabled={loading}
          onClick={() => model.setEnabled(!on)}
        />
      </div>
    </div>
  );
}

export function TtsStage({
  model,
  isLive,
  platformName,
  art,
  reads: reads2,
  timeFormat,
  upgrade,
  onChangeVoice,
  onOpenPool,
  onOpenSettings,
}) {
  const t = useT();
  const { settings, status, previewing, previewError } = model;
  const [slotEl, setSlotEl] = useState(null);
  const slot = useBoxSize(slotEl);
  const noSlot = slot.width > 0 && slot.width < 250;
  const loading = status !== "ready";
  const on = settings.enabled;
  const hide = hideLockedVoices(settings, upgrade);
  const rand = settings.randomMode && !hide;
  const voice = findVoiceById(hide ? settings.effectiveVoice : settings.voice);
  const voiceName = voice ? t(voice.label) : settings.voice;
  const lang = voice?.language ?? settings.language;
  const langName = t(languageLabel(lang));
  const langCount = voicesForLanguage(lang).length;
  const flag = voice ? voiceFlag(voice) : null;
  const heroPlaying = previewing?.key === "hero";
  const named = RANDOM_POOL.filter((v) => v.category !== "Standard");
  const standardCount = RANDOM_POOL.length - named.length;
  const accents = RANDOM_POOL.filter(
    (v, i, all) => v.category === "Standard" && all.findIndex((w) => voiceFlag(w) === voiceFlag(v)) === i,
  );
  const last = reads2[0];
  const voiceLocked = !hide && settings.voiceLocked && (rand || settings.voice !== settings.effectiveVoice);
  const effectiveVoice = findVoiceById(settings.effectiveVoice) ?? findVoiceById(DEFAULT_TTS_VOICE_ID);
  const effectiveName = effectiveVoice ? t(effectiveVoice.label) : settings.effectiveVoice;
  const lock = lockCopy(t, upgrade?.paymentsEnabled ?? false);
  const needsLabel = lock.needs(upgrade?.tier);
  const lockLine = voiceLocked ? (
    <span className="qt-vmeta qt-vlock">
      <span className="qt-lock">
        <TtsIcon name="lock" />
        {needsLabel}
      </span>
      <span className="qt-locknote">{t("Chat is read in {voice} until you upgrade.", { voice: effectiveName })}</span>
    </span>
  ) : null;
  const heroPreview = () => {
    if (rand) {
      const pick = pickRandom(RANDOM_POOL);
      if (pick) void model.preview("hero", pick.id, t("Hello, this is a test of the text to speech voice."));
    } else {
      void model.preview("hero", voice?.id ?? settings.voice, t("Hello, this is a test of the text to speech voice."));
    }
  };
  const turnOn = (
    <button type="button" className="qt-btn qt-btn--sm qt-btn--pri" onClick={() => model.setEnabled(true)}>
      <TtsIcon name="power" />
      {t("Turn on text to speech")}
    </button>
  );
  return (
    <section className={`qt-stage${on || loading ? "" : " is-off"}`} aria-label={t("Voice")}>
      <div className="qt-art" aria-hidden="true">
        {art && <img className="qt-art-fill" src={art} alt="" draggable={false} />}
        {art && <div className="qt-art-crop" style={{ backgroundImage: `url("${art}")` }} />}
      </div>
      <div className="qt-console">
        <span className={`qt-vorb${loading ? " is-loading" : ""}`} aria-hidden="true">
          <TtsIcon name={rand ? "dice" : "wave"} />
          {!loading && !rand && (
            <span className="qt-vorb-flag">
              {flag ? <img src={flag} alt="" /> : <img src={languageFlag(lang)} alt="" />}
            </span>
          )}
        </span>
        {loading ? (
          <div className="qt-vsk" aria-label={t("Loading your voice")}>
            <span className="qt-skb" style={{ width: 120 }} />
            <span className="qt-skb" style={{ width: 260, height: 30, borderRadius: 9 }} />
            <span className="qt-skb" style={{ width: 200 }} />
          </div>
        ) : (
          <div className="qt-vbody">
            <span className="qt-cap">
              {rand ? t("Each message is read in") : on ? t("Chat is read in") : t("Chat will be read in")}
            </span>
            <div className="qt-vname">{rand ? t("A random voice") : voiceName}</div>
            {rand ? (
              <span className="qt-vmeta">
                <span className="qt-stack">
                  {[...named, ...accents].map((v) => (
                    <VoiceAvatar key={v.id} voice={v} size="sm" />
                  ))}
                </span>
                <span className="qt-ellip">
                  {t("{names} and {count} standard voices", {
                    names: named.map((v) => t(v.label)).join(", "),
                    count: standardCount,
                  })}
                </span>
              </span>
            ) : (
              <span className="qt-vmeta">
                <button type="button" className="qt-link" onClick={onChangeVoice}>
                  {langName}
                </button>
                <span>
                  {"· "}
                  {voice ? t(kindVoiceLabel(voice.category)) : ""}
                </span>
                {!hide && (
                  <span className="qt-ext">
                    {"· "}
                    {t("1 of {count} {language} voices", { count: langCount, language: langName })}
                  </span>
                )}
              </span>
            )}
            {lockLine}
            <div className="qt-vacts">
              <button
                type="button"
                className={`qt-btn qt-btn--pri${heroPlaying ? " is-stop" : ""}`}
                title={rand ? t("Plays one of the 11 voices in the mix") : undefined}
                onClick={heroPreview}
              >
                <TtsIcon name={heroPlaying ? "stop" : "play"} />
                {heroPlaying ? t("Stop") : rand ? t("Hear one") : t("Preview")}
              </button>
              <button type="button" className="qt-btn qt-btn--sec" onClick={rand ? onOpenPool : onChangeVoice}>
                {rand ? t("See the 11 voices") : t("Change voice")}
                <TtsIcon name="right" />
              </button>
              {voiceLocked && upgrade?.paymentsEnabled && (
                <button type="button" className="qt-btn qt-btn--sec" onClick={upgrade.onUpgrade}>
                  <TtsIcon name="lock" />
                  {t("Upgrade")}
                </button>
              )}
              {noSlot && !on && (
                <button type="button" className="qt-btn qt-ton" onClick={() => model.setEnabled(true)}>
                  <TtsIcon name="power" />
                  {t("Turn on")}
                </button>
              )}
            </div>
            {previewError?.scope === "main" && (
              <p className="qt-perr" role="alert">
                <TtsIcon name="alert" />
                <span>
                  {previewError.message}
                  {onOpenSettings && (
                    <>
                      {" "}
                      <button type="button" className="qt-link" onClick={onOpenSettings}>
                        {t("Sound output settings")}
                      </button>
                    </>
                  )}
                </span>
              </p>
            )}
          </div>
        )}
        <div className="qt-slot" ref={setSlotEl} aria-live="polite">
          {!loading &&
            !noSlot &&
            (!on ? (
              <div className="qt-scard qt-scard--off">
                <span className="qt-si">
                  <TtsIcon name="power" />
                </span>
                <div className="qt-sx">
                  <b className="qt-tl">{t("Not reading chat")}</b>
                  <p>{t("Turn it on to hear your chat read aloud while you're LIVE.")}</p>
                  {turnOn}
                </div>
              </div>
            ) : !isLive ? (
              <div className="qt-scard qt-scard--wait">
                <span className="qt-si">
                  <span className="qt-dot is-ok qt-breathe" />
                </span>
                <div className="qt-sx">
                  <b className="qt-tl">{t("Waiting for your LIVE")}</b>
                  <p>{t("Chat is read aloud as soon as you go LIVE on {platform}.", { platform: platformName })}</p>
                </div>
              </div>
            ) : last ? (
              <div className="qt-scard qt-scard--now">
                <span className="qt-si qt-si--now">
                  <TtsIcon name="speaker" />
                </span>
                <div className="qt-sx">
                  <span className="qt-eyb">
                    <Wave bars={READ_WAVE} />
                    {t("Last read")}
                    <time className="ql-num">{timeFormat.format(new Date(last.at))}</time>
                  </span>
                  <p className="qt-msgt">{last.text}</p>
                </div>
              </div>
            ) : (
              <div className="qt-scard qt-scard--wait">
                <span className="qt-si">
                  <span className="qt-dot is-ok qt-breathe" />
                </span>
                <div className="qt-sx">
                  <b className="qt-tl">{t("Reading your chat")}</b>
                  <p>{t("Messages that pass the rules below are read aloud as they come in.")}</p>
                </div>
              </div>
            ))}
        </div>
        <fieldset className="qt-mode" disabled={loading}>
          <legend className="qt-cap">{t("Voice for each message")}</legend>
          <label className={`qt-mopt${!rand ? " is-on" : ""}`}>
            <input
              type="radio"
              className="qt-sr"
              name="qt-mode"
              checked={!rand}
              onChange={() => model.setRandomMode(false)}
            />
            <span className="qt-mi">
              <TtsIcon name="one" />
            </span>
            <span className="qt-mtx">
              <b>{t("One voice")}</b>
              <span>{loading ? "" : rand ? t("Pick any of {count}", { count: VOICE_TOTAL }) : voiceName}</span>
            </span>
            <span className="qt-rd" />
          </label>
          {!hide && (
            <label className={`qt-mopt${rand ? " is-on" : ""}`}>
              <input
                type="radio"
                className="qt-sr"
                name="qt-mode"
                checked={rand}
                onChange={() => model.setRandomMode(true)}
              />
              <span className="qt-mi">
                <TtsIcon name="dice" />
              </span>
              <span className="qt-mtx">
                <b>{t("Random voice")}</b>
                <span>
                  {settings.voiceLocked ? (
                    <span className="qt-lock">
                      <TtsIcon name="lock" />
                      {needsLabel}
                    </span>
                  ) : (
                    t("{count}-voice mix", { count: RANDOM_POOL.length })
                  )}
                </span>
              </span>
              <span className="qt-rd" />
            </label>
          )}
        </fieldset>
      </div>
    </section>
  );
}
