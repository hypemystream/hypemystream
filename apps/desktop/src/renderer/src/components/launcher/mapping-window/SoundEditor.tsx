import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { usePickAndUploadAudio, useUploadAudioFile, useDeleteAudio } from "../../../data/media";
import { playAudioWithRetry } from "../../../lib/asset-resilience";
import { QgPopover, QgMenuItem, QgConfirm } from "../quiet-game/QgPopover";
import { MwIcon, MwStop, MwPlay } from "./MwIcons";
import { Check } from "./Sentence";
import { EditedTag, Switch } from "./controls";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

export function soundName(a) {
  return a.originalName.replace(/\.(mp3|wav|ogg|webm|m4a)$/i, "");
}

function filterSounds(audio, query) {
  const q = query.trim().toLocaleLowerCase();
  return q ? audio.filter((a) => a.originalName.toLocaleLowerCase().includes(q)) : [...audio];
}

export function SoundEditor({ draft, update, sessionKey, updateIn, audio, priorityMode, onConfirmOpen, edited = [] }) {
  const t2 = useT();
  const pickAndUpload = usePickAndUploadAudio();
  const uploadFile = useUploadAudioFile();
  const deleteAudio = useDeleteAudio();
  const [search, setSearch] = useState("");
  const [playing, setPlaying] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [menu, setMenu] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const player = useRef(null);
  const searchRef = useRef(null);
  const selected = draft.audioUploadId ? (audio.find((a) => a.id === draft.audioUploadId) ?? null) : null;
  const uploading = pickAndUpload.isPending || uploadFile.isPending;
  const closeMenu = useCallback(() => setMenu(null), []);
  const chosenRef = useRef(draft.audioUploadId);
  chosenRef.current = draft.audioUploadId;
  const stop = () => {
    player.current?.pause();
    player.current = null;
    setPlaying(null);
  };
  useEffect(() => () => player.current?.pause(), []);
  useEffect(() => onConfirmOpen(confirmDelete !== null), [confirmDelete, onConfirmOpen]);
  const play = (a, volume2) => {
    if (playing === a.id) {
      stop();
      return;
    }
    player.current?.pause();
    player.current = playAudioWithRetry(a.url, volume2, {
      onEnded: () => setPlaying(null),
      onFailed: () => setPlaying(null),
    });
    setPlaying(a.id);
  };
  const q = search.trim();
  const list = useMemo(() => filterSounds(audio, search), [audio, search]);
  const chooseUploaded = (result, startedOn) => {
    if (!result) return;
    setSearch("");
    updateIn(startedOn, { audioUploadId: result.id });
  };
  const failed = (err) => {
    setUploadError(
      err instanceof Error && err.message === "UNSUPPORTED_AUDIO_TYPE"
        ? t2("That file type isn't supported. Use MP3, WAV, OGG or WebM.")
        : err instanceof Error && err.message
          ? err.message
          : t2("Upload failed. Please try again."),
    );
  };
  const pick = async () => {
    setUploadError("");
    const startedOn = sessionKey;
    try {
      chooseUploaded(await pickAndUpload.mutateAsync(), startedOn);
    } catch (err) {
      failed(err);
    }
  };
  const drop = async (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file || uploading) return;
    setUploadError("");
    const startedOn = sessionKey;
    try {
      chooseUploaded(await uploadFile.mutateAsync(file), startedOn);
    } catch (err) {
      failed(err);
    }
  };
  const remove = async (a) => {
    try {
      await deleteAudio.mutateAsync(a.id);
    } catch {
      return;
    }
    if (chosenRef.current === a.id) update({ audioUploadId: null });
  };
  const [dropBefore, dropAfter = ""] = t2(
    "Drop a file here or {choose}. MP3, WAV, OGG or WebM. It joins your sounds.",
  ).split("{choose}");
  const hasFiles = (e) => Array.from(e.dataTransfer.types ?? []).includes("Files");
  return (
    <section className="qmw-pane" aria-label={t2("Sound")}>
      <div className="qmw-phd">
        <h2>{t2("Sound")}</h2>
        <span className="qmw-sub">{t2("Plays on your stream when this fires. Optional.")}</span>
      </div>
      <div className="qmw-snd">
        <div className="qmw-slist">
          {audio.length > 0 && (
            <label className="qmw-inp qmw-ssearch">
              <MwIcon name="search" size={17} />
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && search) {
                    e.preventDefault();
                    e.stopPropagation();
                    setSearch("");
                  }
                }}
                placeholder={tCount(audio.length, "Search your {count} sound", "Search your {count} sounds")}
                aria-label={t2("Search your sounds")}
              />
              {q && (
                <>
                  <span className="qmw-cnt ql-num" aria-live="polite">
                    {t2("{n} of {total}", { n: list.length, total: audio.length })}
                  </span>
                  <button
                    type="button"
                    className="qmw-sclr"
                    aria-label={t2("Clear search")}
                    onClick={() => {
                      setSearch("");
                      searchRef.current?.focus();
                    }}
                  >
                    <MwIcon name="x" size={14} />
                  </button>
                </>
              )}
            </label>
          )}
          <div className="qmw-srows qmw-scroll">
            {!q && (
              <div className={`qmw-srow is-none${draft.audioUploadId ? "" : " is-sel"}`}>
                <button
                  type="button"
                  className="qmw-shit"
                  aria-pressed={!draft.audioUploadId}
                  onClick={() => update({ audioUploadId: null })}
                >
                  <span className="qmw-si">
                    <MwIcon name="mute" />
                  </span>
                  <span className="qmw-tx">
                    <b>{t2("No sound")}</b>
                    <span>{t2("Only the game event")}</span>
                  </span>
                </button>
                {!draft.audioUploadId && <Check />}
              </div>
            )}
            {list.map((a) => {
              const on2 = a.id === draft.audioUploadId;
              return (
                <div key={a.id} className={`qmw-srow${on2 ? " is-sel" : ""}`} title={a.originalName}>
                  <button
                    type="button"
                    className="qmw-shit"
                    aria-pressed={on2}
                    onClick={() => update({ audioUploadId: on2 ? null : a.id })}
                  >
                    <span className="qmw-si">
                      <MwIcon name="note" />
                    </span>
                    <span className="qmw-tx">
                      <b className="qmw-fname">{soundName(a)}</b>
                      <span>{t2("In your sounds")}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="qmw-pb"
                    aria-label={playing === a.id ? t2("Stop preview") : t2("Preview {name}", { name: soundName(a) })}
                    onClick={() => play(a, 1)}
                  >
                    {playing === a.id ? <MwStop /> : <MwPlay />}
                  </button>
                  {on2 && <Check />}
                  <button
                    type="button"
                    className="qmw-iconbtn qmw-smore"
                    aria-label={t2("More for {name}", { name: soundName(a) })}
                    aria-haspopup="menu"
                    aria-expanded={menu?.sound.id === a.id}
                    onClick={(e) => {
                      const anchor = e.currentTarget;
                      setMenu((cur) => (cur?.sound.id === a.id ? null : { anchor, sound: a }));
                    }}
                  >
                    <MwIcon name="more" size={18} />
                  </button>
                </div>
              );
            })}
            {audio.length === 0 && <p className="qmw-help qmw-sempty">{t2("You haven't added any sounds yet.")}</p>}
            {q && list.length === 0 && (
              <div className="qmw-snone">
                <b>{t2("No sounds match “{query}”", { query: q })}</b>
                <button
                  type="button"
                  className="qmw-lnk"
                  onClick={() => {
                    setSearch("");
                    searchRef.current?.focus();
                  }}
                >
                  {t2("Clear search")}
                </button>
              </div>
            )}
          </div>
          <div
            className={`qmw-drop${dragging ? " is-over" : ""}${uploading ? " is-busy" : ""}`}
            onDragEnter={(e) => {
              if (!hasFiles(e)) return;
              e.preventDefault();
              setDragging(true);
            }}
            onDragOver={(e) => {
              if (!hasFiles(e)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
            }}
            onDrop={(e) => void drop(e)}
          >
            <MwIcon name="upload" size={22} />
            <b>{uploading ? t2("Uploading…") : dragging ? t2("Drop to add it") : t2("Add a new sound")}</b>
            <span>
              {dropBefore}
              <button type="button" className="qmw-lnk" onClick={() => void pick()} disabled={uploading}>
                {t2("choose one")}
              </button>
              {dropAfter}
            </span>
            {uploadError && (
              <span className="qmw-err" role="alert">
                {uploadError}
              </span>
            )}
          </div>
        </div>
        <div className="qmw-scard">
          {selected ? (
            <>
              <div className="qmw-fr qmw-fr-1">
                <div className="qmw-lb">
                  {t2("Volume")}
                  <EditedTag on={edited.includes("volume")} />
                </div>
                <div className="qmw-ctl">
                  <div className="qmw-rng">
                    <MwIcon name="vol" />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(draft.volume * 100)}
                      aria-label={t2("Volume")}
                      onChange={(e) => update({ volume: Number(e.target.value) / 100 })}
                    />
                    <output className="ql-num">{Math.round(draft.volume * 100)}%</output>
                  </div>
                  <button
                    type="button"
                    className="ql-btn ql-btn-secondary ql-btn-sm qmw-prev"
                    onClick={() => play(selected, draft.volume)}
                  >
                    {playing === selected.id ? <MwStop /> : <MwPlay />}
                    {playing === selected.id
                      ? t2("Stop preview")
                      : t2("Preview at {percent}%", { percent: Math.round(draft.volume * 100) })}
                  </button>
                </div>
              </div>
              {priorityMode && (
                <div className="qmw-fr qmw-fr-1">
                  <div className="qmw-lb">
                    {t2("Priority")}
                    <EditedTag on={edited.includes("priority")} />
                    <small>
                      {t2("Sound overlap is set to Priority, so a higher number cuts through other sounds.")}
                    </small>
                  </div>
                  <div className="qmw-ctl">
                    <div className="qmw-rng">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={draft.priority}
                        aria-label={t2("Priority")}
                        onChange={(e) => update({ priority: Number(e.target.value) })}
                      />
                      <output className="ql-num">{draft.priority}</output>
                    </div>
                  </div>
                </div>
              )}
              {draft.trigger === "gift" && (
                <div className="qmw-row2">
                  <div className="qmw-lb">
                    {t2("Repeat on combo")}
                    <EditedTag on={edited.includes("repeatSoundOnCombo")} />
                    <small>
                      {t2("Off: plays once when a combo starts. On: plays again for every gift in the streak.")}
                    </small>
                  </div>
                  <Switch
                    checked={draft.repeatSoundOnCombo}
                    label={t2("Repeat on combo")}
                    onChange={(v) => update({ repeatSoundOnCombo: v })}
                  />
                </div>
              )}
            </>
          ) : (
            <p className="qmw-help">{t2("Pick a sound to set its volume.")}</p>
          )}
        </div>
      </div>
      {menu && (
        <QgPopover anchor={menu.anchor} onClose={closeMenu} align="right" label={soundName(menu.sound)}>
          <QgMenuItem
            icon={playing === menu.sound.id ? <MwStop size={15} /> : <MwPlay size={15} />}
            onClick={() => {
              play(menu.sound, 1);
              closeMenu();
            }}
          >
            {playing === menu.sound.id ? t2("Stop preview") : t2("Preview")}
          </QgMenuItem>
          <QgMenuItem
            danger
            icon={<MwIcon name="trash" size={16} />}
            onClick={() => {
              setConfirmDelete(menu.sound);
              closeMenu();
            }}
          >
            {t2("Delete from your sounds")}
          </QgMenuItem>
        </QgPopover>
      )}
      {confirmDelete && (
        <QgConfirm
          title={t2("Delete this sound?")}
          body={
            <>
              <p className="qg-dlg-what">{confirmDelete.originalName}</p>
              <p>{t2("It is removed from your sounds for every gift event. This can't be undone.")}</p>
            </>
          }
          confirmLabel={t2("Delete")}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            const a = confirmDelete;
            setConfirmDelete(null);
            if (playing === a.id) stop();
            void remove(a);
          }}
        />
      )}
    </section>
  );
}
