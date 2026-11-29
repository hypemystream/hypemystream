import { useState, useRef, useCallback, useEffect } from "react";
import { DEFAULT_TTS_SETTINGS } from "../../../../../shared/ipc-api";
import { clampFanClubLevel } from "../../../../../shared/tts-audience";
import { parseBlockedWords, serializeBlockedWords } from "../../../../../shared/tts-filters";
import { findVoiceById } from "../../../../../shared/tts-voices";
import { notify } from "../../../lib/toast";
import { useT } from "@hms/i18n/react";

const UNDO_MS = 6000;

export function useTtsModel({ api, play, onSettingsChanged }) {
  const t = useT();
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_TTS_SETTINGS);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [overrides, setOverrides] = useState([]);
  const [overridesError, setOverridesError] = useState(null);
  const loadSeq = useRef(0);
  const load = useCallback(() => {
    const seq = ++loadSeq.current;
    setStatus("loading");
    setLoadError(null);
    Promise.all([api.getTtsSettings(), api.getTtsUserOverrides()])
      .then(([settingsRes, overridesRes]) => {
        if (seq !== loadSeq.current) return;
        if (overridesRes.ok) {
          setOverrides(overridesRes.data);
          setOverridesError(null);
        } else {
          setOverridesError(overridesRes.message);
        }
        if (settingsRes.ok) {
          setSettings({
            ...settingsRes.data,
            blockedWords: settingsRes.data.blockedWords ?? [],
            fanClubMinLevel: settingsRes.data.fanClubMinLevel ?? 1,
            allowModerators: settingsRes.data.allowModerators ?? false,
          });
          setStatus("ready");
        } else {
          setLoadError(settingsRes.message);
          setStatus("error");
        }
      })
      .catch(() => {
        if (seq !== loadSeq.current) return;
        setLoadError(t("Failed to load TTS settings"));
        setStatus("error");
      });
  }, [api, t]);
  useEffect(() => {
    load();
  }, [load]);
  const reloadOverrides = useCallback(() => {
    setOverridesError(null);
    api
      .getTtsUserOverrides()
      .then((res) => {
        if (res.ok) setOverrides(res.data);
        else setOverridesError(res.message);
      })
      .catch(() => setOverridesError(t("Failed to load TTS settings")));
  }, [api, t]);
  const failedWrites = useRef(new Map());
  const [saveFailed, setSaveFailed] = useState(false);
  const [saving, setSaving] = useState(0);
  const retryRef = useRef(() => {});
  const save = useCallback(
    (key, run) => {
      setSaving((n) => n + 1);
      const settle = (ok, message) => {
        if (ok) failedWrites.current.delete(key);
        else failedWrites.current.set(key, run);
        setSaveFailed(failedWrites.current.size > 0);
        setSaving((n) => n - 1);
        if (!ok) {
          notify.error(t("Couldn't save your text to speech change"), {
            id: "tts-save",
            description: message ?? t("Your change is kept here; press Retry to send it again."),
            action: { label: t("Retry"), onClick: () => retryRef.current() },
          });
        }
        return ok;
      };
      return run().then(
        (res) => settle(res.ok, res.ok ? undefined : res.message),
        () => settle(false),
      );
    },
    [t],
  );
  const retrySaves = useCallback(() => {
    const pending = [...failedWrites.current];
    for (const [key, run] of pending) void save(key, run);
  }, [save]);
  retryRef.current = retrySaves;
  const patch = useCallback((next) => {
    setSettings((s) => ({ ...s, ...next }));
  }, []);
  const loadedAt = useRef(0);
  useEffect(() => {
    if (status === "ready") loadedAt.current = Date.now();
  }, [status]);
  const syncLock = useCallback(
    (lock) => {
      if (status !== "ready" || lock.at <= loadedAt.current) return;
      const s = settingsRef.current;
      if (s.voiceLocked === lock.voiceLocked && s.effectiveVoice === lock.effectiveVoice) return;
      patch({ voiceLocked: lock.voiceLocked, effectiveVoice: lock.effectiveVoice });
    },
    [patch, status],
  );
  const setEnabled = useCallback(
    (enabled) => {
      patch({ enabled });
      void save("enabled", () => api.setTtsEnabled(enabled)).then(onSettingsChanged);
    },
    [api, patch, save, onSettingsChanged],
  );
  const setRandomMode = useCallback(
    (randomMode) => {
      patch({ randomMode });
      void save("random_mode", () => api.setTtsRandomMode(randomMode)).then(onSettingsChanged);
    },
    [api, patch, save, onSettingsChanged],
  );
  const chooseVoice = useCallback(
    (voiceId, { randomOff = false } = {}) => {
      const voice = findVoiceById(voiceId);
      if (!voice) return;
      const prev = settingsRef.current;
      patch({ voice: voiceId, language: voice.language, ...(randomOff ? { randomMode: false } : {}) });
      const writes = [];
      if (voice.language !== prev.language) writes.push(save("language", () => api.setTtsLanguage(voice.language)));
      if (voiceId !== prev.voice) writes.push(save("voice", () => api.setTtsVoice(voiceId)));
      if (randomOff && prev.randomMode) writes.push(save("random_mode", () => api.setTtsRandomMode(false)));
      void Promise.all(writes).then(onSettingsChanged);
    },
    [api, patch, save, onSettingsChanged],
  );
  const setAllowedUsers = useCallback(
    (allowedUsers) => {
      patch({ allowedUsers });
      const level = settingsRef.current.fanClubMinLevel;
      void save("allowed_users", () => api.setTtsAllowedUsers(allowedUsers, level));
    },
    [api, patch, save],
  );
  const setFanClubMinLevel = useCallback(
    (value) => {
      const next = clampFanClubLevel(value);
      patch({ fanClubMinLevel: next });
      if (settingsRef.current.allowedUsers !== "fan_club") return;
      void save("allowed_users", () => api.setTtsAllowedUsers("fan_club", next));
    },
    [api, patch, save],
  );
  const setAllowModerators = useCallback(
    (allowModerators) => {
      patch({ allowModerators });
      void save("allow_moderators", () => api.setTtsAllowModerators(allowModerators));
    },
    [api, patch, save],
  );
  const setRequirePrefix = useCallback(
    (requirePrefix) => {
      patch({ requirePrefix });
      void save("require_prefix", () => api.setTtsRequirePrefix(requirePrefix));
    },
    [api, patch, save],
  );
  const commitCommandPrefix = useCallback(
    (draft) => {
      const cleaned = draft.replace(/\s/g, "").slice(0, 3);
      const next = cleaned.length > 0 ? cleaned : settingsRef.current.commandPrefix || "!";
      if (next !== settingsRef.current.commandPrefix) {
        patch({ commandPrefix: next });
        void save("command_prefix", () => api.setTtsCommandPrefix(next));
      }
      return next;
    },
    [api, patch, save],
  );
  const setMinMessageLength = useCallback(
    (value) => {
      const next = Math.max(0, Math.floor(value) || 0);
      patch({ minMessageLength: next });
      void save("min_message_length", () => api.setTtsMinMessageLength(next));
    },
    [api, patch, save],
  );
  const setMaxCommentLength = useCallback(
    (value) => {
      const next = Math.max(1, Math.floor(value) || 280);
      patch({ maxCommentLength: next });
      void save("max_comment_length", () => api.setTtsMaxCommentLength(next));
    },
    [api, patch, save],
  );
  const setUserCooldownSeconds = useCallback(
    (seconds) => {
      const ms = Math.max(0, Math.floor(seconds) || 0) * 1000;
      patch({ userCooldownMs: ms });
      void save("user_cooldown_ms", () => api.setTtsUserCooldown(ms));
    },
    [api, patch, save],
  );
  const setPlaybackGapMs = useCallback(
    (value) => {
      const ms = Math.max(0, Math.round(value) || 0);
      patch({ playbackGapMs: ms });
      void save("playback_gap_ms", () => api.setTtsPlaybackGap(ms));
    },
    [api, patch, save],
  );
  const setBlockLetterSpam = useCallback(
    (blockLetterSpam) => {
      patch({ blockLetterSpam });
      void save("block_letter_spam", () => api.setTtsBlockLetterSpam(blockLetterSpam));
    },
    [api, patch, save],
  );
  const setBlockMentions = useCallback(
    (blockMentions) => {
      patch({ blockMentions });
      void save("block_mentions", () => api.setTtsBlockMentions(blockMentions));
    },
    [api, patch, save],
  );
  const commitBlockedWords = useCallback(
    (draft) => {
      const next = parseBlockedWords(draft);
      if (serializeBlockedWords(next) !== serializeBlockedWords(settingsRef.current.blockedWords)) {
        patch({ blockedWords: next });
        void save("blocked_words", () => api.setTtsBlockedWords(next));
      }
      return next;
    },
    [api, patch, save],
  );
  const dragVolume = useCallback(
    (volume) => {
      patch({ volume: Math.max(0, Math.min(1, volume)) });
    },
    [patch],
  );
  const commitVolume = useCallback(() => {
    const volume = settingsRef.current.volume;
    void save("volume", () => api.setTtsVolume(volume));
  }, [api, save]);
  const addOverride = useCallback(
    async (username, voice) => {
      const handle = username.trim().replace(/^@+/, "");
      if (!handle) return { ok: false, error: t("Username is required.") };
      let res;
      try {
        res = await api.createTtsUserOverride({ tiktokUsername: handle, voice });
      } catch {
        return { ok: false, error: t("Couldn't add this viewer. Try again.") };
      }
      if (!res.ok) {
        return { ok: false, error: res.code === "DUPLICATE" ? t("This user is already on the list.") : res.message };
      }
      const created = res.data;
      setOverrides((prev) => [...prev, created]);
      return { ok: true };
    },
    [api, t],
  );
  const setOverrideVoice = useCallback(
    async (id, voice) => {
      let res;
      try {
        res = await api.updateTtsUserOverride({ id, voice });
      } catch {
        return { ok: false, error: t("Couldn't save this voice. Try again.") };
      }
      if (!res.ok) return { ok: false, error: res.message };
      setOverrides((prev) => prev.map((o) => (o.id === id ? { ...o, voice } : o)));
      return { ok: true };
    },
    [api, t],
  );
  const toggleOverride = useCallback(
    (override) => {
      const enabled = !override.enabled;
      setOverrides((prev) => prev.map((o) => (o.id === override.id ? { ...o, enabled } : o)));
      const rollback = () => {
        setOverrides((prev) => prev.map((o) => (o.id === override.id ? { ...o, enabled: override.enabled } : o)));
        notify.error(t("Couldn't change @{name}", { name: override.tiktokUsername }), {
          description: t("Nothing was changed. Try again."),
        });
      };
      api.updateTtsUserOverride({ id: override.id, enabled }).then((res) => {
        if (!res.ok) rollback();
      }, rollback);
    },
    [api, t],
  );
  const [removing, setRemoving] = useState([]);
  const removeTimers = useRef(new Map());
  const sendDelete = useCallback(
    (id) => {
      removeTimers.current.delete(id);
      const restore = () => {
        setRemoving((r) => r.filter((x) => x !== id));
        notify.error(t("Couldn't remove this viewer"), { description: t("They're still on the list. Try again.") });
      };
      api.deleteTtsUserOverride(id).then((res) => {
        if (!res.ok) {
          restore();
          return;
        }
        setOverrides((prev) => prev.filter((o) => o.id !== id));
        setRemoving((r) => r.filter((x) => x !== id));
      }, restore);
    },
    [api, t],
  );
  const removeOverride = useCallback(
    (id) => {
      if (removeTimers.current.has(id)) return;
      setRemoving((r) => [...r, id]);
      removeTimers.current.set(
        id,
        setTimeout(() => sendDelete(id), UNDO_MS),
      );
    },
    [sendDelete],
  );
  const undoRemove = useCallback((id) => {
    const timer = removeTimers.current.get(id);
    if (timer) clearTimeout(timer);
    removeTimers.current.delete(id);
    setRemoving((r) => r.filter((x) => x !== id));
  }, []);
  const sendDeleteRef = useRef(sendDelete);
  sendDeleteRef.current = sendDelete;
  useEffect(() => {
    const timers = removeTimers.current;
    const flush = () => {
      for (const [id, timer] of [...timers]) {
        clearTimeout(timer);
        sendDeleteRef.current(id);
      }
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);
  const [previewing, setPreviewing] = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const stopRef = useRef(null);
  const previewSeq = useRef(0);
  const stopPreview = useCallback(() => {
    previewSeq.current++;
    stopRef.current?.();
    stopRef.current = null;
    setPreviewing(null);
  }, []);
  const preview = useCallback(
    async (key, voiceId, text, scope = "main") => {
      const wasKey = previewing?.key;
      stopPreview();
      if (wasKey === key) return;
      const seq = previewSeq.current;
      setPreviewError(null);
      setPreviewing({ key, voiceId });
      const fail = (message) => {
        if (seq !== previewSeq.current) return;
        setPreviewError({ scope, message });
        setPreviewing(null);
      };
      let res;
      try {
        res = await api.previewTts({ text, voice: voiceId });
      } catch {
        fail(t("Couldn't make the preview. Try again in a moment."));
        return;
      }
      if (seq !== previewSeq.current) return;
      if (!res.ok) {
        fail(t("Couldn't make the preview: {message}", { message: res.message }));
        return;
      }
      try {
        const handle = await play(res.data.audioBase64, settingsRef.current.volume, () => {
          if (seq !== previewSeq.current) return;
          stopRef.current = null;
          setPreviewing(null);
        });
        if (seq !== previewSeq.current) handle.stop();
        else stopRef.current = handle.stop;
      } catch {
        fail(t("Couldn't play the preview. Check your sound output, then try again."));
      }
    },
    [api, play, previewing?.key, stopPreview, t],
  );
  useEffect(() => () => stopRef.current?.(), []);
  return {
    status,
    loadError,
    reload: load,
    settings,
    save: { failed: saveFailed, saving: saving > 0, retry: retrySaves },
    setEnabled,
    setRandomMode,
    chooseVoice,
    syncLock,
    setAllowedUsers,
    setFanClubMinLevel,
    setAllowModerators,
    setRequirePrefix,
    commitCommandPrefix,
    setMinMessageLength,
    setMaxCommentLength,
    setUserCooldownSeconds,
    setPlaybackGapMs,
    setBlockLetterSpam,
    setBlockMentions,
    commitBlockedWords,
    dragVolume,
    commitVolume,
    overrides,
    overridesError,
    reloadOverrides,
    removing,
    addOverride,
    setOverrideVoice,
    toggleOverride,
    removeOverride,
    undoRemove,
    previewing,
    previewError,
    clearPreviewError: () => setPreviewError(null),
    preview,
    stopPreview,
  };
}
