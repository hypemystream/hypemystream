import { useState, useId } from "react";
import { TriggerPicker } from "../../triggers/TriggerPicker";
import { Switch } from "../entry/fields";
import { GiftPicker } from "../mapping-window/TriggerEditor";
import { TRIGGER_ICON } from "../webhooks/WebhooksPageView";
import {
  SentenceTile,
  useTriggerLabel,
  TriggerTile,
  Ask,
  WaitPicker,
  SoundPicker,
  CoinRangePicker,
  LikesPicker,
  ChatWordField,
  TriggerNote,
} from "./EditorParts";
import { SIcon, SPlay } from "./SndIcons";
import { SndModal } from "./SndModal";
import { EscHint, Unit, GiftArt, Choice, Range } from "./controls";
import {
  waitText,
  soundProblems,
  supportedTriggers,
  isByValue,
  coinRangeName,
  mappingName,
  glowFor,
  isDirty,
  withTrigger,
  coinRangeShort,
  priceText,
  coinOverlaps,
  coinRangeOk,
  scareProblems,
  shownPictureName,
  SCARE_DURATION,
  IMAGE_MAX_MB,
  secondsText,
  SCARE_SIZE,
  FADE_IN_S,
  FADE_OUT_S,
} from "./model";
import { tCount } from "@hms/i18n";
import { useT, useTGift } from "@hms/i18n/react";
import { IpcError } from "@hms/query-client";

export function uploadErrorText(err, t, fileName) {
  if (err instanceof IpcError && err.code === "CANCELLED") return null;
  if (err instanceof Error && err.message === "UNSUPPORTED_AUDIO_TYPE")
    return t("That file type isn't supported. Use MP3, WAV, OGG or WebM.");
  if (err instanceof IpcError && err.code === "LIMIT_REACHED")
    return fileName
      ? t("{name} wasn't added. Your library is full: delete a sound to make room.", { name: fileName })
      : t("Your library is full: delete a sound to make room.");
  return err instanceof Error && err.message ? err.message : t("Upload failed. Please try again.");
}

function useEditorUpload(actions, choose) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (go, name) => {
    setError(null);
    setBusy(true);
    try {
      const added = await go();
      if (added) choose(added.id);
    } catch (err) {
      setError(uploadErrorText(err, t, name));
    } finally {
      setBusy(false);
    }
  };
  return {
    busy,
    error,
    pick: () => void run(actions.pickAudio),
    drop: (files) => {
      const file = files[0];
      if (file) void run(() => actions.uploadAudioFile(file), file.name);
    },
  };
}
function Sheet({ kind, title, context, nav, dirty, enabled, onEnabled, onClose, sentence, columns, footer }) {
  const t = useT();
  const titleId = useId();
  const navTitle = dirty ? t("Save or cancel your changes first") : undefined;
  return (
    <SndModal className={`snd-sheet is-${kind}`} labelledBy={titleId} onClose={onClose}>
      <header className="snd-shd">
        <span className="snd-emb" aria-hidden="true">
          <SIcon name={kind === "scare" ? "ghost" : "eq"} />
        </span>
        <h2 id={titleId}>{title}</h2>
        <span className="snd-ctx">{context}</span>
        {nav && nav.total > 1 && (
          <div className="snd-nav">
            <button
              type="button"
              aria-label={kind === "scare" ? t("Previous jumpscare") : t("Previous sound")}
              title={navTitle}
              disabled={dirty || nav.index === 0}
              onClick={nav.onPrev}
            >
              <SIcon name="left" />
            </button>
            <span className="ql-num">{t("{n} of {total}", { n: nav.index + 1, total: nav.total })}</span>
            <button
              type="button"
              aria-label={kind === "scare" ? t("Next jumpscare") : t("Next sound")}
              title={navTitle}
              disabled={dirty || nav.index >= nav.total - 1}
              onClick={nav.onNext}
            >
              <SIcon name="right" />
            </button>
          </div>
        )}
        <span className="snd-flex" />
        <div className="snd-onl">
          <span aria-hidden="true">{enabled ? t("On") : t("Off")}</span>
          <Switch
            on={enabled}
            label={kind === "scare" ? t("This jumpscare is on") : t("This sound is on")}
            onChange={onEnabled}
          />
        </div>
        <span className="snd-vsep" />
        <button type="button" className="snd-iconbtn" aria-label={t("Close")} onClick={onClose}>
          <SIcon name="x" />
        </button>
      </header>
      <div className="snd-sent">{sentence}</div>
      <div className="snd-sb">{columns}</div>
      <footer className="snd-sf">{footer}</footer>
    </SndModal>
  );
}
function ReadyPill({ count, tried }) {
  const t = useT();
  if (count === 0)
    return (
      <output className="snd-ready">
        <SIcon name="check" />
        {t("Ready to save")}
      </output>
    );
  if (!tried) return null;
  return (
    <output className="snd-ready is-bad">
      <SIcon name="alert" />
      {tCount(count, "{count} thing to fix", "{count} things to fix")}
    </output>
  );
}
function Lead({ trigger }) {
  const t = useT();
  const text =
    trigger === "chat_command"
      ? t("When a viewer types")
      : trigger === "follower" || trigger === "share"
        ? t("When there's")
        : t("When a viewer sends");
  return <span className="snd-w is-lead">{text}</span>;
}
function Arrow() {
  return (
    <span className="snd-op" aria-hidden="true">
      <SIcon name="arrow" />
    </span>
  );
}
function Footer({ onDelete, onCancel, onSave, saving, saveLabel, error }) {
  const t = useT();
  return (
    <>
      {onDelete && (
        <button type="button" className="snd-btn is-dngt" onClick={onDelete}>
          <SIcon name="trash" />
          {t("Delete")}
        </button>
      )}
      <span className="snd-flex" />
      {error && (
        <span className="snd-saverr" role="alert">
          <SIcon name="alert" />
          {error}
        </span>
      )}
      <EscHint />
      <button type="button" className="snd-btn is-sec" onClick={onCancel}>
        {t("Cancel")}
      </button>
      <button type="button" className="snd-btn is-pri" onClick={onSave} disabled={saving}>
        {saving ? t("Saving…") : saveLabel}
      </button>
    </>
  );
}
function WaitTile({ ms, again }) {
  const t = useT();
  return (
    <SentenceTile
      className="is-cd"
      art={<SIcon name="hour" />}
      title={ms > 0 ? waitText(ms, t) : t("No wait")}
      sub={ms > 0 ? again : t("it can go off again at once")}
    />
  );
}
function useSave(save, onClose) {
  const t = useT();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const run = async (d) => {
    setSaving(true);
    setError(null);
    try {
      await save(d);
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("Save failed"));
    } finally {
      setSaving(false);
    }
  };
  return { saving, error, run };
}
export function SoundEditor({ base, initialTried = false, ...c }) {
  const t = useT();
  const tGift = useTGift();
  const triggerLabel = useTriggerLabel();
  const { data, giftMap, actions, player, usage, onClose, nav, onDelete } = c;
  const [d, setD] = useState(base);
  const [tried, setTried] = useState(initialTried);
  const set = (patch) => setD((cur) => ({ ...cur, ...patch }));
  const upload = useEditorUpload(actions, (id) => set({ audioUploadId: id }));
  const save = useSave(actions.saveSound, onClose);
  const problems = soundProblems(d);
  const triggers = supportedTriggers(data.caps);
  const options = triggers.includes(d.trigger) ? triggers : [...triggers, d.trigger];
  const byValue = isByValue(d);
  const gift = d.trigger === "gift" && !byValue && d.giftId ? (giftMap.get(d.giftId) ?? null) : null;
  const sound = d.audioUploadId ? (data.sounds.find((a) => a.id === d.audioUploadId) ?? null) : null;
  const name = byValue
    ? coinRangeName(d.minCoins, d.maxCoins, data.platform, t)
    : mappingName(d, giftMap, t, tGift, data.platform);
  const platform = data.platform === "youtube" ? "YouTube" : "TikTok";
  const hearKey = "draft-sound";
  const hearing = player.playing === hearKey;
  const hear = () => {
    if (sound) player.toggle(hearKey, sound.url, d.volume);
  };
  const submit = () => {
    if (problems.length > 0) {
      setTried(true);
      return;
    }
    void save.run(d);
  };
  const glow = glowFor(d);
  return (
    <Sheet
      kind="sound"
      title={d.id ? t("Edit sound") : t("New sound")}
      context={
        <>
          {t("for your Soundboard on")} <b>{platform}</b>
        </>
      }
      nav={nav}
      dirty={isDirty(d, base)}
      enabled={d.enabled}
      onEnabled={(on) => set({ enabled: on })}
      onClose={onClose}
      sentence={
        <>
          <Lead trigger={d.trigger} />
          <TriggerTile
            trigger={d.trigger}
            gift={gift}
            platform={data.platform}
            likes={d.likesRequired}
            chat={d.chatCommand}
            name={name}
            byValue={byValue}
          />
          <Arrow />
          <span className="snd-w">{t("play")}</span>
          <SentenceTile
            art={<SIcon name={sound ? "note" : "mute"} />}
            title={sound?.originalName ?? t("No sound")}
            sub={t("{percent}% volume", { percent: Math.round(d.volume * 100) })}
            missing={tried && !sound}
          />
          <span className="snd-w is-and">{t("then wait")}</span>
          <WaitTile ms={d.cooldownMs} again={t("before it can play again")} />
          <ReadyPill count={problems.length} tried={tried} />
        </>
      }
      columns={
        <>
          <div className="snd-col">
            <Ask n={1} title={t("What sets it off?")} />
            <TriggerPicker value={d.trigger} options={options} onChange={(tr) => setD((cur) => withTrigger(cur, tr))} />
            <TriggerBody
              d={d}
              set={set}
              data={data}
              tried={tried}
              chatPlaceholder={t("e.g. !airhorn")}
              chatIdeas={["!airhorn", "!hype", "!fail"]}
              goesOff={t("plays")}
              coinKeys={data.soundboard.mappings}
            />
            <WaitPicker
              key={d.id ?? "new"}
              value={d.cooldownMs}
              onChange={(ms) => set({ cooldownMs: ms })}
              label={t("Wait before it can play again")}
            />
          </div>
          <div className="snd-col is-mid">
            <Ask n={2} title={d.id ? t("Your key") : t("Your new key")} sub={t("How it looks on your soundboard")} />
            <div className="snd-stagep" style={{ "--gl": glow }}>
              <div className={`snd-bigpad${hearing ? " is-air" : ""}${d.enabled ? "" : " is-off"}`}>
                <div className="snd-bptop">
                  <span className="snd-trgc">
                    {byValue ? (
                      <>
                        <Unit platform={data.platform} />
                        {coinRangeShort(d.minCoins, d.maxCoins)}
                      </>
                    ) : d.trigger === "gift" && gift ? (
                      <>
                        <Unit platform={data.platform} />
                        {priceText(gift.coinValue, data.platform, t)}
                      </>
                    ) : (
                      <>
                        <SIcon name={TRIGGER_ICON[d.trigger]} />
                        {triggerLabel(d.trigger)}
                      </>
                    )}
                  </span>
                  <span className="snd-tg is-sm is-fake" aria-hidden="true" data-on={d.enabled} />
                </div>
                <div className="snd-key">
                  {d.trigger === "gift" && gift?.iconUrl ? (
                    <GiftArt src={gift.iconUrl} className="snd-keyimg" />
                  ) : (
                    <span className="snd-orb">
                      <SIcon name={TRIGGER_ICON[d.trigger]} />
                    </span>
                  )}
                  <button
                    type="button"
                    className={`snd-kplay${hearing ? " is-stop" : ""}`}
                    disabled={!sound}
                    aria-label={hearing ? t("Stop {name}", { name }) : t("Preview {name}", { name })}
                    onClick={hear}
                  >
                    <SPlay stop={hearing} />
                  </button>
                </div>
                <div className="snd-bpn">{name}</div>
                <div className="snd-bps">
                  <SIcon name="note" />
                  {sound?.originalName ?? t("No sound")}
                </div>
                <div className="snd-bpm">
                  <SIcon name="speaker" />
                  <b className="ql-num">{Math.round(d.volume * 100)}%</b>
                  {d.cooldownMs > 0 && (
                    <>
                      {" · "}
                      {t("waits")} <b>{waitText(d.cooldownMs, t)}</b>
                    </>
                  )}
                </div>
                {hearing && <Progress at={player.at} dur={player.dur} />}
              </div>
            </div>
            <OutputLine label={data.outputLabel} onChange={actions.openAudioSettings} />
            <div className="snd-note">
              <SIcon name="info" />
              <span>
                {t(
                  "Plays alongside your game events and is never cut off by Sound overlap. On stream it plays only while you're LIVE.",
                )}
              </span>
            </div>
            <div className="snd-test">
              <p>{t("Hear it now plays it through your speakers, as your viewers will hear it.")}</p>
              <button type="button" className="snd-btn is-sec" disabled={!sound} onClick={hear}>
                <SPlay stop={hearing} />
                {hearing ? t("Stop") : t("Hear it now")}
              </button>
            </div>
          </div>
          <div className="snd-col">
            <Ask
              n={3}
              title={t("Which sound?")}
              right={<b className="ql-num">{t("{count} in Your sounds", { count: data.sounds.length })}</b>}
            />
            <SoundPicker
              sounds={data.sounds}
              value={d.audioUploadId}
              onChange={(id) => set({ audioUploadId: id })}
              allowNone={false}
              usage={usage}
              player={player}
              volume={d.volume}
              onVolume={(v) => set({ volume: v })}
              onUpload={upload.pick}
              onDropFiles={upload.drop}
              uploading={upload.busy}
              uploadError={upload.error}
              error={tried && problems.includes("sound") ? t("Pick a sound to play.") : null}
            />
          </div>
        </>
      }
      footer={
        <Footer
          onDelete={onDelete}
          onCancel={onClose}
          onSave={submit}
          saving={save.saving}
          saveLabel={d.id ? t("Save changes") : t("Add sound")}
          error={save.error}
        />
      }
    />
  );
}
function TriggerBody({ d, set, data, tried, chatPlaceholder, chatIdeas, goesOff, coinKeys }) {
  const t = useT();
  switch (d.trigger) {
    case "gift": {
      const picker = (
        <GiftPicker
          gifts={data.gifts}
          platform={data.platform}
          value={d.giftId}
          onChange={(id) => set({ giftId: id })}
        />
      );
      if (!coinKeys) return picker;
      const overlaps = coinOverlaps(d, coinKeys).map((m) => coinRangeShort(m.minCoins ?? 1, m.maxCoins ?? null));
      return (
        <>
          <Choice
            legend={t("Which gifts?")}
            className="snd-trg snd-gmode"
            value={d.giftMode}
            onChange={(mode) => set({ giftMode: mode })}
            options={[
              { value: "one", label: t("One gift"), icon: "gift" },
              { value: "value", label: t("By coin value"), icon: "dia" },
            ]}
          />
          {d.giftMode === "value" ? (
            <CoinRangePicker
              gifts={data.gifts}
              platform={data.platform}
              min={d.minCoins}
              max={d.maxCoins}
              onChange={(minCoins, maxCoins) => set({ minCoins, maxCoins })}
              overlaps={overlaps}
              error={
                tried && !coinRangeOk(d)
                  ? t("Set the lowest price to at least 1, and the highest to no lower than that.")
                  : null
              }
            />
          ) : (
            picker
          )}
        </>
      );
    }
    case "like":
      return (
        <LikesPicker
          value={d.likesRequired}
          onChange={(n) => set({ likesRequired: n })}
          perViewer={data.caps.perViewerLikes}
          goesOff={goesOff}
        />
      );
    case "chat_command":
      return (
        <ChatWordField
          value={d.chatCommand}
          onChange={(v) => set({ chatCommand: v })}
          error={
            tried && !d.chatCommand.trim() ? t("Enter a chat word, like {example}.", { example: chatIdeas[0] }) : null
          }
          placeholder={chatPlaceholder}
          ideas={chatIdeas}
        />
      );
    default:
      return <TriggerNote trigger={d.trigger} />;
  }
}

export function Progress({ at, dur }) {
  const p = dur > 0 ? Math.min(100, (at / dur) * 100) : 0;
  return <span className="snd-prog" style={{ width: `${p}%` }} aria-hidden="true" />;
}

function OutputLine({ label, onChange }) {
  const t = useT();
  return (
    <div className="snd-outl">
      <SIcon name="speaker" />
      {t("Plays through")} <b>{label ?? t("System default")}</b>
      {onChange && (
        <button type="button" onClick={onChange}>
          {t("Change")}
        </button>
      )}
    </div>
  );
}

export function ScareEditor({ base, initialTried = false, initialPickError = null, ...c }) {
  const t = useT();
  const tGift = useTGift();
  const { data, giftMap, actions, player, usage, onClose, nav, onDelete } = c;
  const [d, setD] = useState(base);
  const [tried, setTried] = useState(initialTried);
  const [picking, setPicking] = useState(false);
  const [pickError, setPickError] = useState(initialPickError);
  const [pickedName, setPickedName] = useState(null);
  const set = (patch) => setD((cur) => ({ ...cur, ...patch }));
  const upload = useEditorUpload(actions, (id) => set({ audioUploadId: id }));
  const save = useSave(actions.saveScare, onClose);
  const problems = scareProblems(d);
  const triggers = supportedTriggers(data.caps);
  const options = triggers.includes(d.trigger) ? triggers : [...triggers, d.trigger];
  const gift = d.trigger === "gift" && d.giftId ? (giftMap.get(d.giftId) ?? null) : null;
  const sound = d.audioUploadId ? (data.sounds.find((a) => a.id === d.audioUploadId) ?? null) : null;
  const name = mappingName(d, giftMap, t, tGift);
  const platform = data.platform === "youtube" ? "YouTube" : "TikTok";
  const picture = pickedName ?? shownPictureName(d.mediaUrl);
  const durMax = Math.max(SCARE_DURATION.max, d.displayDurationMs);
  const mode = data.jumpscares.displayMode === "external" ? t("Window for OBS") : t("Over my screen");
  const mediaMissing = tried && problems.includes("media");
  const canTest = Boolean(d.mediaUrl || d.audioUploadId);
  const pick = async () => {
    setPickError(null);
    setPicking(true);
    try {
      const picked = await actions.pickImage();
      if (picked) {
        set({ mediaUrl: picked.url, mediaType: "image" });
        setPickedName(picked.fileName || null);
      }
    } catch (err) {
      if (err instanceof IpcError && err.code === "CANCELLED") return;
      setPickError(
        err instanceof IpcError && err.code === "FILE_TOO_LARGE"
          ? t("That picture is too big. Pictures can be up to {mb} MB, so your current picture is kept.", {
              mb: IMAGE_MAX_MB,
            })
          : t("{message} Your current picture is kept.", {
              message: err instanceof Error && err.message ? err.message : t("Upload failed."),
            }),
      );
    } finally {
      setPicking(false);
    }
  };
  const submit = () => {
    if (problems.length > 0) {
      setTried(true);
      return;
    }
    void save.run(d);
  };
  const scale = d.mediaSize / 100;
  return (
    <Sheet
      kind="scare"
      title={d.id ? t("Edit jumpscare") : t("New jumpscare")}
      context={
        <>
          {t("on")} <b>{platform}</b>
          {" · "}
          {t("nothing changes on stream until you save")}
        </>
      }
      nav={nav}
      dirty={isDirty(d, base)}
      enabled={d.enabled}
      onEnabled={(on) => set({ enabled: on })}
      onClose={onClose}
      sentence={
        <>
          <Lead trigger={d.trigger} />
          <TriggerTile
            trigger={d.trigger}
            gift={gift}
            platform={data.platform}
            likes={d.likesRequired}
            chat={d.chatCommand}
            name={name}
          />
          <Arrow />
          <span className="snd-w">{t("show")}</span>
          <SentenceTile
            art={d.mediaUrl ? <img className="snd-ph" src={d.mediaUrl} alt="" /> : <SIcon name="image" />}
            title={d.mediaUrl ? t("A picture") : t("No picture")}
            sub={t("{seconds} s · {percent}% size", {
              seconds: secondsText(d.displayDurationMs),
              percent: d.mediaSize,
            })}
            missing={mediaMissing}
          />
          <span className="snd-w is-and">{t("and play")}</span>
          <span className="snd-op is-alt" aria-hidden="true">
            <SIcon name="plus" />
          </span>
          <SentenceTile
            art={<SIcon name={sound ? "note" : "mute"} />}
            title={sound?.originalName ?? t("No sound")}
            sub={t("{percent}% volume", { percent: Math.round(d.volume * 100) })}
            missing={mediaMissing}
          />
          <span className="snd-w is-and">{t("then wait")}</span>
          <WaitTile ms={d.cooldownMs} again={t("before it can show again")} />
          <ReadyPill count={problems.length} tried={tried} />
        </>
      }
      columns={
        <>
          <div className="snd-col">
            <Ask n={1} title={t("What sets it off?")} />
            <TriggerPicker value={d.trigger} options={options} onChange={(tr) => setD((cur) => withTrigger(cur, tr))} />
            <TriggerBody
              d={d}
              set={set}
              data={data}
              tried={tried}
              chatPlaceholder={t("e.g. !scare")}
              chatIdeas={["!scare", "!boo", "!jump"]}
              goesOff={t("shows")}
            />
            <WaitPicker
              key={d.id ?? "new"}
              value={d.cooldownMs}
              onChange={(ms) => set({ cooldownMs: ms })}
              label={t("Wait before it can show again")}
            />
          </div>
          <div className="snd-col is-mid">
            <Ask
              n={2}
              title={t("What do viewers see?")}
              sub={data.game ? t("Preview over {game}", { game: data.game.name }) : undefined}
            />
            <div className={`snd-mon${mediaMissing || pickError ? " is-bad" : ""}`}>
              {data.game?.art && <img className="snd-monbg" src={data.game.art} alt="" draggable={false} />}
              <div className="snd-monvg" />
              {d.mediaUrl ? (
                <>
                  <img
                    className="snd-monsc"
                    src={d.mediaUrl}
                    alt={t("Jumpscare picture")}
                    style={{ "--s": Math.min(scale, 1.7) }}
                  />
                  <div className="snd-montl">
                    <span className="snd-pill">
                      <SIcon name="monitor" />
                      {mode}
                      <span>
                        {"· "}
                        {d.mediaSize}%
                      </span>
                    </span>
                  </div>
                  <div className="snd-montr">
                    <button type="button" className="snd-pill" onClick={() => void pick()} disabled={picking}>
                      <SIcon name="image" />
                      {picking ? t("Uploading…") : t("Change picture")}
                    </button>
                    <button
                      type="button"
                      className="snd-pill is-ic"
                      aria-label={t("Remove picture")}
                      onClick={() => set({ mediaUrl: null })}
                    >
                      <SIcon name="trash" />
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  className={`snd-mdrop${mediaMissing ? " is-bad" : ""}`}
                  onClick={() => void pick()}
                  disabled={picking}
                >
                  <span className="snd-mui">
                    <SIcon name="image" />
                  </span>
                  <b>{picking ? t("Uploading…") : t("Choose a picture")}</b>
                  <span className="snd-mf">{t("PNG, JPG, GIF or WebP · up to {mb} MB", { mb: IMAGE_MAX_MB })}</span>
                </button>
              )}
            </div>
            {pickError ? (
              <div className="snd-ferr" role="alert">
                <SIcon name="alert" />
                <span>{pickError}</span>
              </div>
            ) : mediaMissing ? (
              <div className="snd-verr" role="alert">
                <SIcon name="alert" />
                {t("Add a picture or a sound. A jumpscare needs at least one.")}
              </div>
            ) : (
              d.mediaUrl && (
                <div className="snd-fmt">
                  <SIcon name="image" />
                  <b>{picture ?? t("Your picture")}</b>
                  <span className="snd-fmtt">
                    {"· "}
                    {t("PNG, JPG, GIF or WebP up to {mb} MB", { mb: IMAGE_MAX_MB })}
                  </span>
                </div>
              )
            )}
            <div className="snd-pair">
              <div className="snd-slr">
                <div className="snd-lab">
                  {t("How long it stays")}
                  <span className="snd-labv ql-num">
                    {t("{seconds} s", { seconds: secondsText(d.displayDurationMs) })}
                  </span>
                </div>
                <Range
                  value={d.displayDurationMs}
                  min={SCARE_DURATION.min}
                  max={durMax}
                  step={SCARE_DURATION.step}
                  label={t("How long it stays on screen")}
                  onChange={(v) => set({ displayDurationMs: v })}
                />
                <div className="snd-ends">
                  <span>{t("{seconds} s", { seconds: secondsText(SCARE_DURATION.min) })}</span>
                  <span>{t("{seconds} s", { seconds: Math.round(durMax / 1000) })}</span>
                </div>
              </div>
              <div className="snd-slr">
                <div className="snd-lab">
                  {t("How big")}
                  <span className="snd-labv ql-num">{d.mediaSize}%</span>
                </div>
                <div className="snd-rng" style={{ "--at": (100 - SCARE_SIZE.min) / (SCARE_SIZE.max - SCARE_SIZE.min) }}>
                  <span className="snd-tick" aria-hidden="true" />
                  <Range
                    value={d.mediaSize}
                    min={SCARE_SIZE.min}
                    max={SCARE_SIZE.max}
                    label={t("How big")}
                    onChange={(v) => set({ mediaSize: v })}
                  />
                </div>
                <div
                  className="snd-ends"
                  style={{ "--at": (100 - SCARE_SIZE.min) / (SCARE_SIZE.max - SCARE_SIZE.min) }}
                >
                  <span>{t("Tiny")}</span>
                  <span className="snd-endm">{t("Normal")}</span>
                  <span>{t("Huge")}</span>
                </div>
              </div>
            </div>
            <div className="snd-tlx" aria-hidden="true">
              <div className="snd-tbar">
                <i className="is-fi" />
                <i className="is-on" />
                <i className="is-fo" />
              </div>
              <div className="snd-tk">
                <span>{t("Fades in {seconds} s", { seconds: FADE_IN_S })}</span>
                <span>
                  <b>{t("{seconds} s", { seconds: secondsText(d.displayDurationMs) })}</b> {t("on screen")}
                </span>
                <span>{t("Fades out {seconds} s", { seconds: FADE_OUT_S })}</span>
              </div>
            </div>
            <div className="snd-test">
              <p>
                {t(
                  "Test on my screen shows it full size over your desktop and plays the sound, like a viewer sent it.",
                )}
              </p>
              <button type="button" className="snd-btn is-sec" disabled={!canTest} onClick={() => actions.testScare(d)}>
                <SPlay />
                {t("Test on my screen")}
              </button>
            </div>
          </div>
          <div className="snd-col">
            <Ask
              n={3}
              title={t("And a sound?")}
              sub={mediaMissing ? undefined : t("Optional")}
              right={<b className="ql-num">{t("{count} in Your sounds", { count: data.sounds.length })}</b>}
            />
            <SoundPicker
              sounds={data.sounds}
              value={d.audioUploadId}
              onChange={(id) => set({ audioUploadId: id })}
              allowNone
              usage={usage}
              player={player}
              volume={d.volume}
              onVolume={(v) => set({ volume: v })}
              onUpload={upload.pick}
              onDropFiles={upload.drop}
              uploading={upload.busy}
              uploadError={upload.error}
              error={mediaMissing ? t("Or pick a sound here") : null}
            />
          </div>
        </>
      }
      footer={
        <Footer
          onDelete={onDelete}
          onCancel={onClose}
          onSave={submit}
          saving={save.saving}
          saveLabel={d.id ? t("Save changes") : t("Add jumpscare")}
          error={save.error}
        />
      }
    />
  );
}
