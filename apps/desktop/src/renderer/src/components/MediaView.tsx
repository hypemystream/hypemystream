import { useState, useRef } from "react";
import { useUserAudio, usePickAndUploadAudio, useDeleteAudio } from "../data/media";
import { playOnConfiguredAudioOutput } from "../lib/audio-output";
import { useT } from "@hms/i18n/react";

export function MediaView({ mediaFilesAllowed }) {
  const t = useT();
  const { data: uploads } = useUserAudio();
  const uploadAudio = usePickAndUploadAudio();
  const deleteAudio = useDeleteAudio();
  const [playingId, setPlayingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const audioRef = useRef(null);
  const handleUpload = async () => {
    try {
      const result = await uploadAudio.mutateAsync();
      if (result === null) return;
    } catch {}
  };
  const handleDelete = async (id) => {
    if (playingId === id) {
      audioRef.current?.pause();
      setPlayingId(null);
    }
    setDeletingId(id);
    try {
      await deleteAudio.mutateAsync(id);
    } finally {
      setDeletingId(null);
    }
  };
  const handlePlay = (upload) => {
    if (playingId === upload.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(upload.url);
    audio.onended = () => setPlayingId(null);
    playOnConfiguredAudioOutput(audio).catch(() => setPlayingId(null));
    audioRef.current = audio;
    setPlayingId(upload.id);
  };
  const formatSize = (bytes) => {
    if (bytes < 1024 * 1024) return t("{size} KB", { size: (bytes / 1024).toFixed(0) });
    return t("{size} MB", { size: (bytes / (1024 * 1024)).toFixed(1) });
  };
  const uploading = uploadAudio.isPending;
  const usedPct = mediaFilesAllowed > 0 ? Math.min(100, (uploads.length / mediaFilesAllowed) * 100) : 0;
  const atLimit = uploads.length >= mediaFilesAllowed;
  return (
    <div>
      <h1 className="page-title">{t("Media")}</h1>
      <p className="page-subtitle">{t("Manage your MP3 uploads for stream alerts")}</p>
      <div className="media-usage-bar-wrap">
        <div className="media-usage-label">
          <span>{t("{used} / {total} uploads used", { used: uploads.length, total: mediaFilesAllowed })}</span>
          {atLimit && <span className="media-limit-badge">{t("Limit reached")}</span>}
        </div>
        <div className="media-usage-track">
          <div className="media-usage-fill" style={{ width: `${usedPct}%` }} />
        </div>
      </div>
      <button
        type="button"
        className={`btn ${atLimit ? "btn--secondary" : "btn--primary"}`}
        style={{ marginBottom: 24 }}
        onClick={handleUpload}
        disabled={uploading || atLimit}
      >
        {uploading ? t("Uploading...") : atLimit ? t("Upload limit reached") : t("Upload MP3")}
      </button>
      {uploads.length === 0 && (
        <div className="media-empty">
          <MusicIcon />
          <p>{t("No audio files uploaded yet.")}</p>
          <p style={{ fontSize: 12 }}>{t("Upload an MP3 to play sounds during stream events.")}</p>
        </div>
      )}
      {uploads.length > 0 && (
        <ul className="media-list">
          {uploads.map((upload) => (
            <li key={upload.id} className="media-item">
              <div className="media-item-icon">
                <MusicNoteIcon />
              </div>
              <div className="media-item-info">
                <span className="media-item-name">{upload.originalName}</span>
                <span className="media-item-size">{formatSize(upload.sizeBytes)}</span>
              </div>
              <div className="media-item-actions">
                <button
                  type="button"
                  className={`media-btn media-btn-play ${playingId === upload.id ? "active" : ""}`}
                  onClick={() => handlePlay(upload)}
                  title={playingId === upload.id ? t("Stop") : t("Preview")}
                >
                  {playingId === upload.id ? <StopIcon /> : <PlayIcon />}
                </button>
                <button
                  type="button"
                  className="media-btn media-btn-delete"
                  onClick={() => handleDelete(upload.id)}
                  disabled={deletingId === upload.id}
                  title={t("Delete")}
                >
                  <TrashIcon />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const PlayIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
    <path d="M3 2.5l8 4.5-8 4.5V2.5z" />
  </svg>
);
export const StopIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
    <rect x="3" y="3" width="8" height="8" rx="1" />
  </svg>
);

export const TrashIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M2 3.5h10M5 3.5V2.5a.5.5 0 0 1 .5-.5h3a.5.5 0 0 1 .5.5v1M5.5 6v4M8.5 6v4M3.5 3.5l.5 8h6l.5-8" />
  </svg>
);

export const MusicNoteIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M5 10V3l7-1.5V9" />
    <circle cx="3.5" cy="10" r="1.5" />
    <circle cx="10.5" cy="9" r="1.5" />
  </svg>
);

export const MusicIcon = () => (
  <svg
    width="40"
    height="40"
    viewBox="0 0 40 40"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M14 30V11l20-4.5V26" />
    <circle cx="10" cy="30" r="4" />
    <circle cx="30" cy="26" r="4" />
  </svg>
);
