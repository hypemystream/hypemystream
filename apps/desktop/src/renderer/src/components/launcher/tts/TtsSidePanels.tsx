import { useId, useState } from "react";
import { findVoiceById, voicesForLanguage } from "../../../../../shared/tts-voices";
import { lockCopy } from "../../lock-copy";
import { Switch } from "../entry/fields";
import { Stepper } from "../mapping-window/controls";
import { rich } from "../system/rich";
import { TtsIcon } from "./TtsIcons";
import { KindIcon, useBoxSize, Count, VoiceAvatar } from "./TtsParts";
import { formatSeconds } from "./ttsRules";
import { hideLockedVoices, pickRandom, RANDOM_POOL, nameTone } from "./ttsVoices";
import { useT } from "@hms/i18n/react";

const PREVIEW_LINE = "Hello, this is a test of the text to speech voice.";

export function SoundPanel({ model, onOpenSettings }) {
  const t = useT();
  const ids = useId();
  const { settings } = model;
  const pct = Math.round(settings.volume * 100);
  return (
    <section className="qt-glass qt-sound" aria-labelledby={`${ids}-h`}>
      <header className="qt-phd">
        <h2 id={`${ids}-h`}>{t("How it sounds")}</h2>
      </header>
      <div className="qt-vol">
        <span className="qt-vi" aria-hidden="true">
          <TtsIcon name="speaker" />
        </span>
        <input
          type="range"
          className="qt-range"
          min={0}
          max={1}
          step={0.05}
          value={settings.volume}
          aria-label={t("Volume")}
          aria-valuetext={`${pct}%`}
          style={{ "--qt-p": `${pct}%` }}
          onChange={(e) => model.dragVolume(Number.parseFloat(e.currentTarget.value))}
          onMouseUp={model.commitVolume}
          onTouchEnd={model.commitVolume}
          onKeyUp={model.commitVolume}
        />
        <span className="qt-vv ql-num" aria-hidden="true">
          {pct}%
        </span>
      </div>
      <div className="qt-srow">
        <div className="qt-t">
          <b>{t("Pause between messages")}</b>
          <span>
            {rich(t("Plays through {output} in Settings"), {
              output: onOpenSettings ? (
                <button type="button" className="qt-link" onClick={onOpenSettings}>
                  {t("your sound output")}
                </button>
              ) : (
                t("your sound output")
              ),
            })}
          </span>
        </div>
        <Stepper
          value={settings.playbackGapMs}
          display={formatSeconds}
          onCommit={(sec) => model.setPlaybackGapMs(sec * 1000)}
          step={0.5}
          min={0}
          decimal
          width="n4"
          unit={t("sec")}
          label={t("Playback delay (seconds)")}
          lessLabel={t("Shorter pause (0.5 s)")}
          moreLabel={t("Longer pause (0.5 s)")}
        />
      </div>
    </section>
  );
}

const EXAMPLES = [
  "hello from the uk, love the stream",
  "what game is this, it looks so fun",
  "gg that was so close",
  "first time here, this is chaos",
  "that was hilarious, do it again",
  "how long have you been live today?",
];

export function FeedBody({ model, reads: reads2, isLive, timeFormat, upgrade }) {
  const t = useT();
  const { settings } = model;
  if (reads2.length > 0) {
    return (
      <ol className="qt-flist" aria-label={t("Recently read")}>
        {reads2.map((r) => (
          <li key={r.id} className="qt-msg">
            <span className="qt-av qt-av--read" aria-hidden="true">
              <TtsIcon name="speaker" />
            </span>
            <div className="qt-bub">
              <p title={r.text}>{r.text}</p>
              <time className="ql-num">{timeFormat.format(new Date(r.at))}</time>
            </div>
          </li>
        ))}
      </ol>
    );
  }
  if (settings.enabled && isLive) {
    return (
      <div className="qt-empty">
        <span className="qt-ei" aria-hidden="true">
          <TtsIcon name="speaker" />
        </span>
        <b>{t("Nothing read yet")}</b>
        <p>{t("Messages read aloud during this LIVE show up here, newest first.")}</p>
      </div>
    );
  }
  const hide = hideLockedVoices(settings, upgrade);
  const random = settings.randomMode && !hide;
  const voice = findVoiceById(hide ? settings.effectiveVoice : settings.voice);
  const playing = model.previewing?.key === "feed";
  const hear = () => {
    const id = hide ? settings.effectiveVoice : random ? pickRandom(RANDOM_POOL)?.id : settings.voice;
    if (id) void model.preview("feed", id, t(PREVIEW_LINE));
  };
  return (
    <div className="qt-empty qt-empty--ex">
      <ul className="qt-exrows" aria-hidden="true">
        {EXAMPLES.map((line) => (
          <li key={line} className="qt-msg">
            <span className="qt-av qt-av--read">
              <TtsIcon name="speaker" />
            </span>
            <div className="qt-bub">
              <p>{t(line)}</p>
              <span className="qt-extag">{t("Example")}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="qt-exfoot">
        <b>{t("Nothing read yet")}</b>
        <p>
          {settings.enabled
            ? t("Go LIVE and every message read aloud shows up here.")
            : t("Turn on text to speech and every message read while you're LIVE shows up here.")}
        </p>
        <button type="button" className="qt-btn qt-btn--sm qt-btn--sec" onClick={hear}>
          <TtsIcon name={playing ? "stop" : "play"} />
          {playing ? t("Stop") : random || !voice ? t("Hear one") : t("Hear {voice}", { voice: t(voice.label) })}
        </button>
      </div>
    </div>
  );
}

export function AlwaysBody({
  model,
  platformName,
  lead,
  cooldownSec,
  add,
  onAddChange,
  onAddSubmit,
  onPickAddVoice,
  onEditVoice,
  upgrade,
}) {
  const t = useT();
  const { overrides, removing, settings } = model;
  const addVoice = add.voice ? findVoiceById(add.voice) : null;
  const langVoices = voicesForLanguage(settings.language);
  const effectiveVoice = findVoiceById(settings.effectiveVoice);
  const hide = hideLockedVoices(settings, upgrade);
  const shownAdd = addVoice ?? (hide ? (effectiveVoice ?? null) : null);
  const lock = lockCopy(t, upgrade?.paymentsEnabled ?? false);
  const effectiveName = effectiveVoice ? t(effectiveVoice.label) : settings.effectiveVoice;
  const lockTitle = t("Chat is read in {voice} until you upgrade.", { voice: effectiveName });
  const lockChip =
    settings.voiceLocked && !hide ? (
      <span className="qt-lock" title={lockTitle}>
        <TtsIcon name="lock" />
        {lock.needs(upgrade?.tier)}
      </span>
    ) : null;
  const previewRow = (o) => {
    const id = hide
      ? settings.effectiveVoice
      : (o.voice ?? (settings.randomMode ? pickRandom(RANDOM_POOL)?.id : pickRandom(langVoices)?.id) ?? settings.voice);
    void model.preview(`row:${o.id}`, id, t(PREVIEW_LINE));
  };
  return (
    <>
      <p className="qt-desc">
        {lead
          ? `${lead} ${cooldownSec > 0 ? t("Length, spam and the {count} s wait still apply.", { count: cooldownSec }) : t("Length and spam checks still apply.")}`
          : t("Pick a voice for regulars and mods.")}
      </p>
      {model.overridesError ? (
        <div className="qt-oerr" role="alert">
          <TtsIcon name="alert" />
          <span>{t("Couldn't load your always-read viewers.")}</span>
          <button type="button" className="qt-btn qt-btn--sm qt-btn--sec" onClick={model.reloadOverrides}>
            {t("Retry")}
          </button>
        </div>
      ) : overrides.length === 0 ? (
        <div className="qt-empty qt-empty--ovr">
          <span className="qt-ei" aria-hidden="true">
            <TtsIcon name="personPlus" />
          </span>
          <b>{t("No always-read viewers yet")}</b>
          <p>{t("Add a mod or a regular and their chat is always read, in any voice you like.")}</p>
        </div>
      ) : (
        <ul className="qt-olist" aria-label={t("User overrides")}>
          {overrides.map((o) => {
            const name = `@${o.tiktokUsername}`;
            if (removing.includes(o.id)) {
              return (
                <li key={o.id} className="qt-orow is-gone">
                  <span className={`qt-av qt-tone${nameTone(o.tiktokUsername)}`} aria-hidden="true">
                    {o.tiktokUsername.charAt(0).toUpperCase()}
                  </span>
                  <div className="qt-t">
                    <b>{t("{name} removed", { name })}</b>
                  </div>
                  <div className="qt-a">
                    <button
                      type="button"
                      className="qt-btn qt-btn--sm qt-btn--sec"
                      onClick={() => model.undoRemove(o.id)}
                    >
                      <TtsIcon name="undo" />
                      {t("Undo")}
                    </button>
                  </div>
                </li>
              );
            }
            const standIn = hide && o.voice !== settings.effectiveVoice;
            const randomRow = o.voice === null && !standIn;
            const v = standIn ? (effectiveVoice ?? null) : o.voice ? findVoiceById(o.voice) : null;
            const playing = model.previewing?.key === `row:${o.id}`;
            const off = !o.enabled || o.locked;
            return (
              <li key={o.id} className={`qt-orow${off ? " is-off" : ""}`}>
                <span className={`qt-av qt-tone${nameTone(o.tiktokUsername)}`} aria-hidden="true">
                  {o.tiktokUsername.charAt(0).toUpperCase()}
                </span>
                <div className="qt-t">
                  <b title={name}>{name}</b>
                  <span>
                    {randomRow ? <TtsIcon name="dice" /> : <KindIcon kind={v?.category ?? "Other"} />}
                    {randomRow ? t("Random voice") : v ? t(v.label) : (o.voice ?? settings.effectiveVoice)}
                    {o.voice !== settings.effectiveVoice && lockChip}
                  </span>
                </div>
                <div className="qt-a">
                  <button
                    type="button"
                    className="qt-ib"
                    aria-label={playing ? t("Stop {name}", { name }) : t("Preview {name}", { name })}
                    title={playing ? t("Stop") : t("Preview")}
                    onClick={() => previewRow(o)}
                  >
                    <TtsIcon name={playing ? "stop" : "play"} />
                  </button>
                  <button
                    type="button"
                    className="qt-ib"
                    data-edit={o.id}
                    aria-label={t("Edit {name}", { name })}
                    title={t("Change {name}'s voice", { name })}
                    onClick={() => onEditVoice(o)}
                  >
                    <TtsIcon name="edit" />
                  </button>
                  <button
                    type="button"
                    className="qt-ib"
                    aria-label={t("Delete {name}", { name })}
                    title={t("Remove")}
                    onClick={() => model.removeOverride(o.id)}
                  >
                    <TtsIcon name="trash" />
                  </button>
                  <Switch
                    on={o.enabled}
                    disabled={o.locked}
                    onChange={() => model.toggleOverride(o)}
                    label={o.enabled ? t("Disable {name}", { name }) : t("Enable {name}", { name })}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className={`qt-add${add.error ? " is-bad" : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          onAddSubmit();
        }}
      >
        <label className="qt-add-in">
          <span aria-hidden="true">@</span>
          <input
            value={add.username}
            placeholder={t("username")}
            aria-label={platformName === "TikTok" ? t("TikTok username") : t("Username")}
            aria-invalid={add.error ? true : undefined}
            onChange={(e) => onAddChange(e.currentTarget.value)}
          />
        </label>
        <button
          type="button"
          className="qt-vsel"
          aria-label={t("Voice for this viewer: {voice}", {
            voice: shownAdd ? t(shownAdd.label) : t("Random"),
          })}
          title={
            shownAdd
              ? undefined
              : t(
                  "Random: each message from this viewer gets a random voice in your text to speech language. Click to pick one voice instead.",
                )
          }
          onClick={onPickAddVoice}
        >
          {shownAdd ? <KindIcon kind={shownAdd.category} /> : <TtsIcon name="dice" />}
          <span className="qt-vsel-l">{shownAdd ? t(shownAdd.label) : t("Random")}</span>
          <TtsIcon name="down" />
        </button>
        <button type="submit" className="qt-btn qt-btn--sm qt-btn--pri" disabled={add.busy}>
          <TtsIcon name="plus" />
          {t("Add")}
        </button>
      </form>
      {add.error && (
        <p className="qt-aerr" role="alert">
          <TtsIcon name="alert" />
          {add.error}
        </p>
      )}
    </>
  );
}

function fitMixTiles(items, rows) {
  const rowsUsed = (spans) => {
    let r = 0;
    let c = 0;
    for (const s of spans) {
      if (c + s > 2) {
        r++;
        c = 0;
      }
      c += s;
      if (c === 2) {
        r++;
        c = 0;
      }
    }
    return r + (c > 0 ? 1 : 0);
  };
  const tryFit = (curHalf) => {
    for (let shown = items.length; shown >= 0; shown--) {
      const spans = items.slice(0, shown).map((i) => (i.cur && !curHalf ? 2 : 1));
      if (shown < items.length) spans.push(1);
      if (rowsUsed(spans) <= rows) return shown;
    }
    return 0;
  };
  const full = tryFit(false);
  if (items[0]?.cur && full <= 1 && full < items.length) {
    const half = tryFit(true);
    if (half >= 1) return { shown: half, curHalf: true };
  }
  return { shown: full, curHalf: false };
}

export function MixPanel({ model, compact, onOpenPool }) {
  const t = useT();
  const ids = useId();
  const { settings } = model;
  const rand = settings.randomMode;
  const [gridEl, setGridEl] = useState(null);
  const box = useBoxSize(gridEl);
  const rowH = compact ? 32 : 38;
  const gap = 6;
  const curInPool = !rand && RANDOM_POOL.some((v) => v.id === settings.voice);
  const items = curInPool
    ? [
        { voice: RANDOM_POOL.find((v) => v.id === settings.voice), cur: true },
        ...RANDOM_POOL.filter((v) => v.id !== settings.voice).map((voice) => ({ voice, cur: false })),
      ]
    : RANDOM_POOL.map((voice) => ({ voice, cur: false }));
  const rows = box.height > 0 ? Math.max(1, Math.floor((box.height + gap) / (rowH + gap))) : Number.POSITIVE_INFINITY;
  const { shown, curHalf } = fitMixTiles(items, rows);
  const more = items.length - shown;
  return (
    <section className={`qt-glass qt-mix${rand ? " is-on" : ""}`} aria-labelledby={`${ids}-h`}>
      <header className="qt-phd">
        <h2 id={`${ids}-h`}>{t("Random voice mix")}</h2>
        <Count n={RANDOM_POOL.length} />
        {rand && (
          <span
            className="qt-vtag qt-vtag--ok"
            title={t("Random voice is on: each message gets one of these 11 voices")}
          >
            <span className="qt-dot is-ok" />
            {t("On")}
          </span>
        )}
        <span className="qt-sp" />
        <button type="button" className="qt-see" onClick={onOpenPool}>
          {t("See all")}
          <TtsIcon name="right" />
        </button>
      </header>
      <p className="qt-desc">
        {rand ? (
          t("Picked by HypeMyStream. One per message.")
        ) : (
          <>
            <b>{t("Off")}</b>
            {" · "}
            <span className="qt-long">{t("you're using One voice")}</span>
            <span className="qt-short">{t("One voice is on")}</span>
            {" ·"}{" "}
            <button type="button" className="qt-use" onClick={() => model.setRandomMode(true)}>
              {t("Use Random voice")}
            </button>
          </>
        )}
      </p>
      <div className="qt-mixg" ref={setGridEl}>
        {items.slice(0, shown).map(({ voice, cur }) => {
          const key = `mix:${voice.id}`;
          const playing = model.previewing?.key === key;
          const name = t(voice.label);
          return (
            <button
              key={voice.id}
              type="button"
              className={`qt-mt${cur ? (curHalf ? " is-cur is-half" : " is-cur") : ""}`}
              aria-label={playing ? t("Stop {name}", { name }) : t("Play {name}", { name })}
              onClick={() => void model.preview(key, voice.id, t(PREVIEW_LINE))}
            >
              <VoiceAvatar voice={voice} size="sm" />
              <b>{name}</b>
              {cur && !curHalf && <span className="qt-mine">{t("Your voice")}</span>}
              <span className="qt-pl" aria-hidden="true">
                <TtsIcon name={playing ? "stop" : "play"} />
              </span>
            </button>
          );
        })}
        {more > 0 && (
          <button type="button" className="qt-mt qt-mt--more" onClick={onOpenPool}>
            {t("+{count} more", { count: more })}
          </button>
        )}
      </div>
    </section>
  );
}
