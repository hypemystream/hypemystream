import { useMemo, useCallback, useState, useEffect } from "react";
import { PlatformMark } from "../chrome/icons";
import { setUpgradeReason } from "../popups/upgrade-reason";
import { JumpscarePanel } from "./JumpscarePanel";
import { LibraryPanel } from "./LibraryPanel";
import { SIcon } from "./SndIcons";
import { SoundboardPanel } from "./SoundboardPanel";
import { GiftSizeSetup, ConfirmDelete, DeleteSoundDialog } from "./dialogs";
import { uploadErrorText, ScareEditor, SoundEditor } from "./editors";
import { usageText, usesOf, soundDraftOf, scareDraftOf, newSoundDraft, newScareDraft, mappingName } from "./model";
import { tCount } from "@hms/i18n";
import { useT, useTGift } from "@hms/i18n/react";
import { IpcError } from "@hms/query-client";

let newKey = 0;
const freshKey = () => `new-${++newKey}`;
const PLATFORM_NAMES = { tiktok: "TikTok", youtube: "YouTube", twitch: "Twitch", kick: "Kick" };

export function SoundsView({ focus, data, actions, player, initialUploadError }) {
  const t = useT();
  const tGift = useTGift();
  const giftMap = useMemo(() => new Map(data.gifts.map((g) => [g.id, g])), [data.gifts]);
  const usageMap = useMemo(
    () => new Map(data.sounds.map((a) => [a.id, usageText(usesOf(a.id, data.usage), t, tCount)])),
    [data.sounds, data.usage, t],
  );
  const usage = useCallback((id) => usageMap.get(id) ?? null, [usageMap]);
  const [sub, setSub] = useState(focus);
  const [editor, setEditor] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [giftSizes, setGiftSizes] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(initialUploadError ?? null);
  const upgradeSoundboard = () => {
    setUpgradeReason({ kind: "soundboard" });
    actions.openUpgrade();
  };
  useEffect(() => setSub(focus), [focus]);
  const switchTo = (next) => {
    if (next === sub) return;
    setSub(next);
    actions.onSwitch?.(next);
  };
  const sb = data.soundboard;
  const js = data.jumpscares;
  const firstRun = sb.mappings.length === 0 && js.mappings.length === 0;
  const editableKeys = sb.mappings.filter((m) => !m.locked);
  const openSound = (m) => setEditor({ kind: "sound", base: soundDraftOf(m), key: m.id });
  const openScare = (m) => setEditor({ kind: "scare", base: scareDraftOf(m), key: m.id });
  const navFor = (list, id, open) => {
    const index = id ? list.findIndex((m) => m.id === id) : -1;
    if (index < 0) return undefined;
    return {
      index,
      total: list.length,
      onPrev: () => list[index - 1] && open(list[index - 1]),
      onNext: () => list[index + 1] && open(list[index + 1]),
    };
  };
  const uploadFiles = async (files) => {
    setUploadError(null);
    setUploading(true);
    try {
      let room = data.filesAllowed === null ? Number.POSITIVE_INFINITY : data.filesAllowed - data.sounds.length;
      for (const file of files) {
        if (room <= 0) {
          setUploadError(uploadErrorText(new IpcError("LIMIT_REACHED", ""), t, file.name));
          break;
        }
        try {
          await actions.uploadAudioFile(file);
          room -= 1;
        } catch (err) {
          setUploadError(uploadErrorText(err, t, file.name));
          break;
        }
      }
    } finally {
      setUploading(false);
    }
  };
  const chooseFiles = async () => {
    setUploadError(null);
    setUploading(true);
    try {
      await actions.pickAudio();
    } catch (err) {
      setUploadError(uploadErrorText(err, t));
    } finally {
      setUploading(false);
    }
  };
  const platformName = PLATFORM_NAMES[data.platform] ?? "TikTok";
  const common = {
    data,
    giftMap,
    actions,
    player,
    usage,
    onClose: () => setEditor(null),
  };
  return (
    <div className="snd">
      <div className="snd-root">
        {data.game?.art && (
          <div className="snd-ambient" aria-hidden="true">
            <img src={data.game.art} alt="" draggable={false} />
          </div>
        )}
        <div className="snd-page">
          <div className="snd-head">
            <h1>{t("Sounds & Scares")}</h1>
            <p>
              {data.platform === "youtube"
                ? t("Sounds and full-screen pictures your viewers set off with gifts and chat words.")
                : t(
                    "Sounds and full-screen pictures your viewers set off with gifts, follows, shares, likes and chat.",
                  )}
            </p>
            <span className="snd-flex" />
            <span className="snd-chip is-out">
              <SIcon name="speaker" />
              {t("Plays through")} <b>{data.outputLabel ?? t("System default")}</b>
              {actions.openAudioSettings && (
                <button type="button" onClick={actions.openAudioSettings}>
                  {t("Change")}
                </button>
              )}
            </span>
            <span className="snd-chip">
              <PlatformMark platform={data.platform} />
              {t("For {platform} events", { platform: platformName })}
            </span>
          </div>
          <div className="snd-grid">
            <div className="snd-main">
              <div
                className="snd-tabs"
                role="tablist"
                aria-label={t("Sounds & Scares")}
                onKeyDown={(e) => {
                  const next =
                    e.key === "ArrowRight" || e.key === "ArrowLeft"
                      ? sub === "soundboard"
                        ? "jumpscare"
                        : "soundboard"
                      : e.key === "Home"
                        ? "soundboard"
                        : e.key === "End"
                          ? "jumpscare"
                          : null;
                  if (!next) return;
                  e.preventDefault();
                  switchTo(next);
                  document.getElementById(next === "soundboard" ? "snd-tab-sb" : "snd-tab-js")?.focus();
                }}
              >
                <SubTab
                  id="snd-tab-sb"
                  icon="eq"
                  title={t("Soundboard")}
                  hint={t("Sounds that play when viewers send gifts")}
                  count={sb.mappings.length}
                  selected={sub === "soundboard"}
                  onSelect={() => switchTo("soundboard")}
                />
                <SubTab
                  id="snd-tab-js"
                  icon="ghost"
                  title={t("Jumpscares")}
                  hint={t("Pictures that pop up on your stream")}
                  count={js.mappings.length}
                  selected={sub === "jumpscare"}
                  onSelect={() => switchTo("jumpscare")}
                />
              </div>
              <div
                className="snd-sub"
                id="snd-sub"
                role="tabpanel"
                aria-labelledby={sub === "soundboard" ? "snd-tab-sb" : "snd-tab-js"}
              >
                {sub === "soundboard" ? (
                  <SoundboardPanel
                    data={data}
                    giftMap={giftMap}
                    player={player}
                    onAdd={(preset) => setEditor({ kind: "sound", base: newSoundDraft(preset), key: freshKey() })}
                    onGiftSizes={() => setGiftSizes(true)}
                    onEdit={openSound}
                    onDelete={(m) => setConfirm({ kind: "key", m })}
                    onToggle={(m) => void actions.toggleSound(m).catch(() => {})}
                    onEnabled={actions.setSoundboardEnabled}
                    onUpgrade={upgradeSoundboard}
                  />
                ) : (
                  <JumpscarePanel
                    data={data}
                    giftMap={giftMap}
                    onAdd={(preset) => setEditor({ kind: "scare", base: newScareDraft(preset), key: freshKey() })}
                    onEdit={openScare}
                    onDelete={(m) => setConfirm({ kind: "scare", m })}
                    onToggle={(m) => void actions.toggleScare(m).catch(() => {})}
                    onTest={(m) => actions.testScare(m)}
                    onEnabled={actions.setJumpscaresEnabled}
                    onMode={actions.setDisplayMode}
                    onUpgrade={upgradeSoundboard}
                  />
                )}
              </div>
            </div>
            <LibraryPanel
              data={data}
              player={player}
              usage={usage}
              firstRun={firstRun}
              uploading={uploading}
              uploadError={uploadError}
              onDismissError={() => setUploadError(null)}
              onChoose={() => void chooseFiles()}
              onDropFiles={(files) => void uploadFiles(files)}
              onDelete={(a) => setConfirm({ kind: "audio", a })}
              onUpgrade={actions.openUpgrade}
            />
          </div>
        </div>
      </div>
      {editor?.kind === "sound" && (
        <SoundEditor
          key={editor.key}
          base={editor.base}
          {...common}
          nav={navFor(editableKeys, editor.base.id, openSound)}
          onDelete={
            editor.base.id
              ? () => {
                  const m = sb.mappings.find((x) => x.id === editor.base.id);
                  if (m) setConfirm({ kind: "key", m });
                }
              : undefined
          }
        />
      )}
      {editor?.kind === "scare" && (
        <ScareEditor
          key={editor.key}
          base={editor.base}
          {...common}
          nav={navFor(js.mappings, editor.base.id, openScare)}
          onDelete={
            editor.base.id
              ? () => {
                  const m = js.mappings.find((x) => x.id === editor.base.id);
                  if (m) setConfirm({ kind: "scare", m });
                }
              : undefined
          }
        />
      )}
      {giftSizes && (
        <GiftSizeSetup
          sounds={data.sounds}
          platform={data.platform}
          room={
            data.soundboard.cap === null ? null : Math.max(0, data.soundboard.cap - data.soundboard.mappings.length)
          }
          onSave={async (tiers) => {
            for (const tier of tiers) {
              await actions.saveSound(
                newSoundDraft({
                  trigger: "gift",
                  giftMode: "value",
                  minCoins: tier.min,
                  maxCoins: tier.max,
                  audioUploadId: tier.audioUploadId,
                }),
              );
            }
          }}
          onCancel={() => setGiftSizes(false)}
        />
      )}
      {confirm?.kind === "key" && (
        <ConfirmDelete
          title={t("Delete {name}?", { name: mappingName(confirm.m, giftMap, t, tGift) })}
          body={<p>{t("It comes off your soundboard. The sound file stays in Your sounds.")}</p>}
          confirmLabel={t("Delete")}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            await actions.deleteSound(confirm.m.id);
            if (player.playing === `pad:${confirm.m.id}`) player.stop();
            setConfirm(null);
            if (editor?.base.id === confirm.m.id) setEditor(null);
          }}
        />
      )}
      {confirm?.kind === "scare" && (
        <ConfirmDelete
          title={t("Delete {name}?", { name: mappingName(confirm.m, giftMap, t, tGift) })}
          body={<p>{t("It's removed from your jumpscares. Its sound stays in Your sounds.")}</p>}
          confirmLabel={t("Delete")}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            await actions.deleteScare(confirm.m.id);
            setConfirm(null);
            if (editor?.base.id === confirm.m.id) setEditor(null);
          }}
        />
      )}
      {confirm?.kind === "audio" && (
        <DeleteSoundDialog
          sound={confirm.a}
          uses={usesOf(confirm.a.id, data.usage)}
          giftMap={giftMap}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            if (player.playing?.endsWith(confirm.a.id)) player.stop();
            await actions.deleteAudio(confirm.a.id);
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}

function SubTab({ id, icon, title, hint, count, selected, onSelect }) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      className="snd-tab"
      aria-selected={selected}
      aria-controls="snd-sub"
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
    >
      <span className="snd-tabic" aria-hidden="true">
        <SIcon name={icon} />
      </span>
      <span className="snd-tabtx">
        <span className="snd-tabt">
          {title}
          <span className="snd-count ql-num">{count}</span>
        </span>
        <span className="snd-tabh">{hint}</span>
      </span>
    </button>
  );
}
