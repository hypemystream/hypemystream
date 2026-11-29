import { useId, useState } from "react";
import { findVoiceById } from "../../../../../shared/tts-voices";
import { Switch } from "../entry/fields";
import { Stepper } from "../mapping-window/controls";
import { rich } from "../system/rich";
import { TtsIcon } from "./TtsIcons";
import { whoCopy, whoOptions } from "./ttsCopy";
import { checkMessage, stepStates } from "./ttsRules";
import { pickRandom, RANDOM_POOL } from "./ttsVoices";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

export function TtsRulesPanel({ model, platform, canFollow, canFanClub = false, canModerators = false }) {
  const t = useT();
  const ids = useId();
  const { settings } = model;
  const [message, setMessage] = useState("");
  const [prefixDraft, setPrefixDraft] = useState(null);
  const [wordsDraft, setWordsDraft] = useState(null);
  const result = checkMessage(message, settings);
  const chips = stepStates(result);
  const who = whoCopy(t, settings.allowedUsers, platform);
  const on = settings.enabled;
  const cooldownSec = Math.round(settings.userCooldownMs / 1000);
  const voice = findVoiceById(settings.voice);
  const voiceName = voice ? t(voice.label) : settings.voice;
  const prefix = settings.commandPrefix || "!";
  const example = `${prefix}${t("hello")}`;
  const waitWords = tCount(cooldownSec, "{count} second", "{count} seconds");
  const plainParts = {
    who: <b>{who.plain}</b>,
    min: <b>{settings.minMessageLength}</b>,
    max: <b>{settings.maxCommentLength}</b>,
    wait: <b>{waitWords}</b>,
    prefix: <q>{prefix}</q>,
  };
  const testPlaying = model.previewing?.key === "tester";
  const hear = (spoken) => {
    const id = settings.randomMode ? pickRandom(RANDOM_POOL)?.id : settings.voice;
    if (id) void model.preview("tester", id, spoken);
  };
  return (
    <section className="qt-glass qt-flow" aria-labelledby={`${ids}-h`}>
      <header className="qt-phd">
        <h2 id={`${ids}-h`}>{t("What gets read")}</h2>
        <span className="qt-sp" />
        <small
          className="qt-rule"
          title={t("Text to speech reads at most one new message every half second; one that lands sooner is skipped")}
        >
          <TtsIcon name="info" />
          <span className="qt-rule-w">{t("Messages under 0.5 s apart are skipped")}</span>
        </small>
      </header>
      <p className="qt-plain">
        <span className="qt-lbl">{t("In plain words:")}</span>{" "}
        {cooldownSec > 0 ? (
          <>
            <span className="qt-plain-long">
              {rich(
                t(
                  "{who} chat is read, except messages under {min} or over {max} letters, and each viewer at most once every {wait}.",
                ),
                plainParts,
              )}
            </span>
            <span className="qt-plain-short">
              {rich(t("{who} chat is read, except messages under {min} or over {max} letters."), plainParts)}
            </span>
          </>
        ) : (
          rich(t("{who} chat is read, except messages under {min} or over {max} letters."), plainParts)
        )}
        {settings.requirePrefix && <> {rich(t("Only messages that start with {prefix} count."), plainParts)}</>}
      </p>
      <div className="qt-try">
        <span className="qt-try-n" aria-hidden="true">
          <TtsIcon name="chat" />
        </span>
        <label>
          <span className="qt-k">{t("Try a message")}</span>
          <input
            value={message}
            placeholder={t("type what a viewer might send")}
            aria-label={t("Test a chat message")}
            onChange={(e) => setMessage(e.currentTarget.value)}
          />
          {message && (
            <button type="button" className="qt-x" aria-label={t("Clear")} onClick={() => setMessage("")}>
              <TtsIcon name="x" />
            </button>
          )}
        </label>
      </div>
      <ol className="qt-steps">
        <li className={`qt-step${chips[0] === "fail" ? " is-fail" : ""}`}>
          <span className="qt-n">1</span>
          <div
            className="qt-t"
            title={
              settings.requirePrefix
                ? t("On · only {example}, read as {spoken}", { example: `“${example}”`, spoken: `“${t("hello")}”` })
                : t("Off · every message. On: only {example}, read as {spoken}", {
                    example: `“${example}”`,
                    spoken: `“${t("hello")}”`,
                  })
            }
          >
            <b>
              {t("Only read commands")}
              <StepChip state={chips[0]} result={result} />
            </b>
          </div>
          <div className="qt-ctl">
            <label className="qt-pfx">
              {t("Symbol")}
              <input
                value={prefixDraft ?? settings.commandPrefix}
                maxLength={3}
                aria-label={t("Trigger symbol")}
                placeholder="!"
                onChange={(e) => setPrefixDraft(e.currentTarget.value.replace(/\s/g, ""))}
                onBlur={() => {
                  if (prefixDraft !== null) model.commitCommandPrefix(prefixDraft);
                  setPrefixDraft(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
              />
            </label>
            <Switch
              on={settings.requirePrefix}
              onChange={model.setRequirePrefix}
              label={settings.requirePrefix ? t("Disable command-only TTS") : t("Enable command-only TTS")}
            />
          </div>
        </li>
        <li className={`qt-step${chips[1] === "fail" ? " is-fail" : ""}`}>
          <span className="qt-n">2</span>
          <div className="qt-t" title={t("Shorter or longer messages are skipped")}>
            <b>
              {t("Message length")}
              <StepChip state={chips[1]} result={result} />
            </b>
          </div>
          <div className="qt-ctl">
            <Stepper
              value={settings.minMessageLength}
              onCommit={model.setMinMessageLength}
              step={1}
              min={0}
              label={t("Minimum message length")}
              lessLabel={t("Shorter minimum")}
              moreLabel={t("Longer minimum")}
            />
            <span className="qt-to">{t("to")}</span>
            <Stepper
              value={settings.maxCommentLength}
              onCommit={model.setMaxCommentLength}
              step={10}
              min={1}
              width="n4"
              label={t("Max comment length")}
              lessLabel={t("Shorter maximum")}
              moreLabel={t("Longer maximum")}
            />
            <span className="qt-to">{t("letters")}</span>
          </div>
        </li>
        <li className={`qt-step${chips[2] === "fail" ? " is-fail" : ""}`}>
          <span className="qt-n">3</span>
          <div className="qt-t">
            <b>
              {t("Skip spam")}
              <StepChip state={chips[2]} result={result} />
            </b>
            <span className="qt-sr" id={`${ids}-spam`}>
              {t("Skip messages with:")}
            </span>
          </div>
          <fieldset className="qt-ctl" aria-labelledby={`${ids}-spam`}>
            <label
              className={`qt-chk${settings.blockLetterSpam ? " is-on" : ""}`}
              title={t("The same letter 5 or more times in a row")}
            >
              <input
                type="checkbox"
                className="qt-sr"
                checked={settings.blockLetterSpam}
                onChange={(e) => model.setBlockLetterSpam(e.currentTarget.checked)}
              />
              <span className="qt-chk-box" />
              {t("Repeated letters (fffff)")}
            </label>
            <label className={`qt-chk${settings.blockMentions ? " is-on" : ""}`}>
              <input
                type="checkbox"
                className="qt-sr"
                checked={settings.blockMentions}
                onChange={(e) => model.setBlockMentions(e.currentTarget.checked)}
              />
              <span className="qt-chk-box" />
              {t("@mentions")}
            </label>
            <label
              className="qt-pfx qt-words"
              title={t("Messages with any of these words or phrases are never read. Separate them with commas.")}
            >
              <span className="qt-words-lbl">{t("Blocked words")}</span>
              <input
                value={wordsDraft ?? settings.blockedWords.join(", ")}
                aria-label={t("Blocked words, separated by commas")}
                placeholder={t("word, phrase")}
                spellCheck={false}
                onChange={(e) => setWordsDraft(e.currentTarget.value)}
                onBlur={() => {
                  if (wordsDraft !== null) model.commitBlockedWords(wordsDraft);
                  setWordsDraft(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
              />
            </label>
          </fieldset>
        </li>
        <li className="qt-step qt-step--wide">
          <span className="qt-n">4</span>
          <div className="qt-t">
            <b>{t("Who can be read")}</b>
            <span className="qt-lo" title={on ? t("Checked when LIVE") : undefined}>
              {who.meaning}
              <span className="qt-ex2">
                {" "}
                {rich(t("{always} skip this."), { always: <em>{t("Always-read viewers")}</em> })}
              </span>
            </span>
          </div>
          <div className="qt-ctl">
            <fieldset className="qt-seg">
              <legend className="qt-sr">{t("Who can trigger TTS")}</legend>
              {whoOptions(canFollow, canFanClub, settings.allowedUsers).map((opt) => (
                <label key={opt} className={settings.allowedUsers === opt ? "is-on" : undefined}>
                  <input
                    type="radio"
                    className="qt-sr"
                    name={`${ids}-who`}
                    checked={settings.allowedUsers === opt}
                    onChange={() => model.setAllowedUsers(opt)}
                  />
                  {whoCopy(t, opt, platform).label}
                </label>
              ))}
            </fieldset>
            {settings.allowedUsers === "fan_club" && (
              <Stepper
                value={settings.fanClubMinLevel}
                onCommit={model.setFanClubMinLevel}
                step={1}
                min={1}
                unit={t("level and up")}
                label={t("Lowest fan club level")}
                lessLabel={t("Lower fan club level")}
                moreLabel={t("Higher fan club level")}
              />
            )}
            {(canModerators || settings.allowModerators) && (
              <label
                className={`qt-chk${settings.allowModerators ? " is-on" : ""}`}
                title={t("Your moderators are read even if they don't match who can be read. Spam rules still apply.")}
              >
                <input
                  type="checkbox"
                  className="qt-sr"
                  checked={settings.allowModerators}
                  onChange={(e) => model.setAllowModerators(e.currentTarget.checked)}
                />
                <span className="qt-chk-box" />
                {t("Always read moderators")}
              </label>
            )}
          </div>
        </li>
        <li className="qt-step">
          <span className="qt-n">5</span>
          <div
            className="qt-t"
            title={
              cooldownSec > 0
                ? t("Each viewer is read at most once every {count} sec", { count: cooldownSec })
                : t("Off · a viewer can be read back to back")
            }
          >
            <b>{t("One at a time per viewer")}</b>
          </div>
          <div className="qt-ctl">
            <Stepper
              value={cooldownSec}
              onCommit={model.setUserCooldownSeconds}
              step={1}
              min={0}
              unit={t("sec")}
              label={t("User cooldown (seconds)")}
              lessLabel={t("Shorter cooldown")}
              moreLabel={t("Longer cooldown")}
            />
          </div>
        </li>
      </ol>
      <Verdict
        result={result}
        on={on}
        random={settings.randomMode}
        voiceName={voiceName}
        ends={who.ends}
        playing={testPlaying}
        onHear={hear}
      />
    </section>
  );
}

function StepChip({ state, result }) {
  const t = useT();
  if (state === "pass")
    return (
      <span className="qt-vtag qt-vtag--ok">
        <TtsIcon name="check" />
        {t("Passes")}
      </span>
    );
  if (state === "fail" && result.kind === "fail")
    return (
      <span className="qt-vtag qt-vtag--no">
        <TtsIcon name="x" />
        {shortReason(t, result)}
      </span>
    );
  return null;
}
function shortReason(t, result) {
  switch (result.failure.reason) {
    case "no-prefix":
      return t("No symbol");
    case "empty-after-prefix":
      return t("Nothing after it");
    case "too-short":
      return t("Too short");
    case "too-long":
      return t("Too long");
    case "letter-spam":
      return t("Repeated letters");
    case "mention":
      return t("Has a mention");
    case "blocked-word":
      return t("Blocked word");
  }
}
function longReason(t, result) {
  const f = result.failure;
  switch (f.reason) {
    case "no-prefix":
      return t("it doesn't start with {prefix}", { prefix: f.prefix });
    case "empty-after-prefix":
      return t("there's nothing after {prefix}", { prefix: f.prefix });
    case "too-short":
      return t("shorter than {count} letters", { count: f.limit });
    case "too-long":
      return t("longer than {count} letters", { count: f.limit });
    case "letter-spam":
      return t("the same letter 5 times in a row");
    case "mention":
      return t("it mentions someone with @");
    case "blocked-word":
      return t("it contains the blocked word “{word}”", { word: f.word });
  }
}
function Verdict({ result, on, random, voiceName, ends, playing, onHear }) {
  const t = useT();
  if (result.kind === "fail") {
    return (
      <div className="qt-ends">
        <span className="qt-n qt-n--no">
          <TtsIcon name="x" />
        </span>
        <span className="qt-msg-v">
          <b>{t("Skipped at step {step}", { step: result.failure.step })}</b>
          {" · "}
          {longReason(t, result)}
        </span>
      </div>
    );
  }
  if (!on) {
    return (
      <div className="qt-ends">
        <span className="qt-n qt-n--idle">
          <TtsIcon name="power" />
        </span>
        <span className="qt-msg-v">
          <b>{t("Not read: text to speech is off")}</b>
          {" ·"} {result.kind === "empty" ? t("type a message to test steps 1–5") : t("it passes steps 1–3")}
        </span>
      </div>
    );
  }
  if (result.kind === "empty") {
    return (
      <div className="qt-ends">
        <span className="qt-n qt-n--idle">
          <TtsIcon name="chat" />
        </span>
        <span className="qt-msg-v">
          <b>{t("Type a message above")}</b>
          {" · "}
          {t("see if it would be read, and hear it")}
        </span>
      </div>
    );
  }
  return (
    <div className="qt-ends">
      <span className="qt-n">
        <TtsIcon name="speaker" />
      </span>
      <span className="qt-msg-v">
        <b>{random ? t("Would be read in a random voice") : t("Would be read in {voice}", { voice: voiceName })}</b>
        {" ·"} {ends}
      </span>
      <button
        type="button"
        className="qt-btn qt-btn--sm qt-btn--sec qt-hear"
        title={t("Plays this message in your voice through your sound output.")}
        onClick={() => onHear(result.spoken)}
      >
        <TtsIcon name={playing ? "stop" : "play"} />
        {playing ? t("Stop") : t("Hear it")}
      </button>
    </div>
  );
}
