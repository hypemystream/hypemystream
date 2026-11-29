import { useState, useRef, useEffect, useCallback } from "react";
import { normalizeNickname } from "../../../../shared/normalize-nickname";
import { NICKNAME_SETTINGS_DEFAULTS, useNicknameSettings } from "../../data/live";
import { useCreateTriggerMapping, useUpdateTriggerMapping, useDeleteTriggerMapping } from "../../data/mappings";
import { playCachedAudio } from "../../lib/audio-cache";
import { useMappingDrag } from "./useMappingDrag";
import { pickPoolEvents } from "@hms/api-contract";
import { translateCatalog } from "@hms/i18n";
import { useT, useLocale } from "@hms/i18n/react";

function testParams(cmd, commandParams, nicknameSettings) {
  let params = null;
  if (commandParams) {
    try {
      params = JSON.parse(commandParams);
    } catch {}
  }
  if (cmd.fields) {
    try {
      const fields = JSON.parse(cmd.fields);
      for (const f of fields) {
        if (f.defaultValue && (!params || !(f.name in params))) {
          if (!params) params = {};
          params[f.name] = f.defaultValue;
        }
      }
    } catch {}
  }
  if (params) {
    const doNormalize = nicknameSettings?.normalizeNicknames ?? NICKNAME_SETTINGS_DEFAULTS.normalizeNicknames;
    const doStripEmoji = nicknameSettings?.stripEmoji ?? NICKNAME_SETTINGS_DEFAULTS.stripEmoji;
    for (const key of Object.keys(params)) {
      params[key] = params[key].replace(/\{nickname\}/gi, "HypeMyStream").replace(/\{username\}/gi, "HypeMyStream");
      if (doNormalize || doStripEmoji) {
        params[key] = normalizeNickname(params[key], { normalize: doNormalize, stripEmoji: doStripEmoji });
      }
      params[key] = params[key].replace(
        /\{userPicture\}/gi,
        "https://api.dicebear.com/9.x/initials/png?seed=Test%20User",
      );
    }
  }
  return params;
}

export function useMappingsController({
  game: game2,
  liveGame,
  platform,
  visibleMappings,
  commandsById,
  audioUploadsById,
  isKeyboard,
  keyboardTestCountdownRef,
  startKeyboardTest,
  cancelKeyboardTest,
  sendGameCommand,
  showActionError,
}) {
  const t2 = useT();
  const locale = useLocale();
  const { data: nicknameSettings } = useNicknameSettings();
  const { mutateAsync: createMapping } = useCreateTriggerMapping();
  const { mutateAsync: updateMapping } = useUpdateTriggerMapping();
  const { mutateAsync: deleteMapping } = useDeleteTriggerMapping();
  const drag = useMappingDrag({ visibleMappings, gameId: game2.id, platform });
  const [addingMapping, setAddingMapping] = useState(false);
  const [mappingTestStates, setMappingTestStates] = useState(new Map());
  const timeoutRefs = useRef(new Map());
  const duplicateLastRun = useRef(0);
  const [editingMapping, setEditingMapping] = useState(null);
  const [editInitialSection, setEditInitialSection] = useState("trigger");
  const [newMapping, setNewMapping] = useState(null);
  useEffect(() => {
    return () => {
      for (const t22 of timeoutRefs.current.values()) clearTimeout(t22);
    };
  }, []);
  const handleAddMapping = async () => {
    setAddingMapping(true);
    try {
      const created = await createMapping({
        gameId: game2.id,
        platform,
        trigger: platform === "youtube" ? "gift" : "follower",
      });
      setEditingMapping(created);
    } catch {
      showActionError(t2("Failed to add mapping"));
    } finally {
      setAddingMapping(false);
    }
  };
  const openNewMapping = useCallback((commandId = null, params) => {
    setEditingMapping(null);
    setNewMapping({ commandId, params: params ? { ...params } : null });
  }, []);
  const closeNewMapping = useCallback(() => setNewMapping(null), []);
  const handleToggleEnabled = useCallback(
    async (m2) => {
      try {
        await updateMapping({ id: m2.id, gameId: game2.id, enabled: !m2.enabled });
      } catch {
        showActionError(t2("Failed to toggle mapping"));
      }
    },
    [updateMapping, game2.id, showActionError, t2],
  );
  const handleDeleteMapping = useCallback(
    async (id2) => {
      try {
        await deleteMapping({ id: id2, gameId: game2.id });
        setEditingMapping((cur) => (cur?.id === id2 ? null : cur));
      } catch {
        showActionError(t2("Failed to delete mapping"));
      }
    },
    [deleteMapping, game2.id, showActionError, t2],
  );
  const handleDuplicateMapping = useCallback(
    async (m2) => {
      if (Date.now() - duplicateLastRun.current < 2000) return;
      duplicateLastRun.current = Date.now();
      try {
        await createMapping({
          gameId: game2.id,
          platform: m2.platform ?? platform,
          trigger: m2.trigger,
          giftId: m2.giftId,
          commandId: m2.commandId,
          commandParams: m2.commandParams,
          audioUploadId: m2.audioUploadId,
          volume: m2.volume,
          likesRequired: m2.likesRequired,
          recurrence: m2.recurrence,
          delayMs: m2.delayMs,
          repeatSoundOnCombo: m2.repeatSoundOnCombo,
          chatCommand: m2.chatCommand,
          cooldownMs: m2.cooldownMs,
          userCooldownMs: m2.userCooldownMs,
          subscribersOnly: m2.subscribersOnly,
          eventPool: m2.eventPool ?? null,
        });
      } catch {
        showActionError(t2("Failed to duplicate mapping"));
      } finally {
        duplicateLastRun.current = Date.now();
      }
    },
    [createMapping, game2.id, platform, showActionError, t2],
  );
  const handleTestMapping = useCallback(
    async (m2) => {
      if (isKeyboard) {
        const keys2 = (() => {
          if (!m2.keyboardKeys) return [];
          try {
            const p = JSON.parse(m2.keyboardKeys);
            return Array.isArray(p) ? p.map((k) => String(k).toLowerCase()) : [];
          } catch {
            return [];
          }
        })();
        if (keys2.length === 0) {
          showActionError(t2("This mapping has no keybind set — click the event slot to pick one."));
          return;
        }
        const countdown = keyboardTestCountdownRef.current;
        if (countdown?.mappingId === m2.id) {
          cancelKeyboardTest();
          return;
        }
        if (countdown) return;
        const durationMs = m2.keyboardDurationMs ?? 300;
        startKeyboardTest(m2.id, () => {
          window.api.testKeyboardCommand({ gameId: liveGame.id, keys: keys2, durationMs, delayMs: 0 }).then((res) => {
            setMappingTestStates((prev) =>
              new Map(prev).set(m2.id, {
                loading: false,
                result: res.ok ? `✓ ${t2("Queued")}` : `✗ ${res.message}`,
              }),
            );
            const timer2 = setTimeout(() => {
              setMappingTestStates((prev) => {
                const next = new Map(prev);
                next.delete(m2.id);
                return next;
              });
            }, 3000);
            timeoutRefs.current.set(`mapping-test-${m2.id}`, timer2);
          });
        });
        return;
      }
      if (!m2.commandId) return;
      const cmd = commandsById.get(m2.commandId);
      if (!cmd) return;
      const pool =
        m2.eventPool && m2.eventPool.events.length >= 2
          ? { ...m2.eventPool, events: m2.eventPool.events.filter((e) => commandsById.get(e.commandId)?.enabled) }
          : null;
      const roll = () =>
        pool && pool.events.length > 0
          ? pickPoolEvents(pool).flatMap((e) => {
              const c = commandsById.get(e.commandId);
              return c ? [{ cmd: c, commandParams: e.commandParams }] : [];
            })
          : [{ cmd, commandParams: m2.commandParams }];
      const pickedNames = [];
      const mappedAudio = m2.audioUploadId ? (audioUploadsById.get(m2.audioUploadId) ?? null) : null;
      setMappingTestStates((prev) => new Map(prev).set(m2.id, { loading: true, result: null }));
      const delayMs = Math.max(0, m2.delayMs ?? 0);
      const recurrence = Math.max(1, m2.recurrence ?? 1);
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      let firstError = null;
      let successCount = 0;
      for (let i = 0; i < recurrence; i++) {
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, 100));
        if (mappedAudio && i === 0) {
          playCachedAudio(mappedAudio.url, m2.volume ?? 1);
        }
        let repOk = true;
        for (const [pickIndex, pick] of roll().entries()) {
          if (pickIndex > 0) await new Promise((resolve) => setTimeout(resolve, 100));
          if (i === 0 && pool)
            pickedNames.push(pick.cmd.name ? translateCatalog(locale, pick.cmd.name) : pick.cmd.code);
          try {
            const data = await sendGameCommand({
              engine: liveGame.engine,
              gameId: liveGame.id,
              command: pick.cmd.code,
              params: testParams(pick.cmd, pick.commandParams, nicknameSettings),
              webhookUrl: pick.cmd.webhookUrl,
            });
            if (data.success === false) {
              repOk = false;
              if (!firstError) firstError = data.message || t2("Command failed");
            }
          } catch (err) {
            repOk = false;
            if (!firstError) {
              firstError = err instanceof Error ? err.message : t2("Command failed");
            }
          }
        }
        if (repOk) successCount += 1;
      }
      const result =
        firstError == null
          ? recurrence === 1
            ? pickedNames.length > 0
              ? `✓ ${t2("Picked {events}", { events: pickedNames.join(", ") })}`
              : `✓ ${t2("Sent")}`
            : `✓ ${t2("Sent {count}×", { count: successCount })}`
          : successCount > 0
            ? `✗ ${t2("Sent {success}/{total}: {message}", { success: successCount, total: recurrence, message: firstError })}`
            : `✗ ${firstError}`;
      setMappingTestStates((prev) => new Map(prev).set(m2.id, { loading: false, result }));
      const timer = setTimeout(() => {
        setMappingTestStates((prev) => {
          const next = new Map(prev);
          next.delete(m2.id);
          return next;
        });
      }, 3000);
      timeoutRefs.current.set(`mapping-test-${m2.id}`, timer);
    },
    [
      isKeyboard,
      keyboardTestCountdownRef,
      startKeyboardTest,
      cancelKeyboardTest,
      liveGame,
      commandsById,
      audioUploadsById,
      sendGameCommand,
      t2,
      showActionError,
      nicknameSettings,
      locale,
    ],
  );
  const handleTestCommand = useCallback(
    async (commandId, commandParams) => {
      const cmd = commandsById.get(commandId);
      if (!cmd) return { ok: false, message: t2("Command failed") };
      try {
        const data = await sendGameCommand({
          engine: liveGame.engine,
          gameId: liveGame.id,
          command: cmd.code,
          params: testParams(cmd, commandParams, nicknameSettings),
          webhookUrl: cmd.webhookUrl,
        });
        return data.success !== false
          ? { ok: true, message: t2("Sent") }
          : { ok: false, message: data.message || t2("Command failed") };
      } catch (err) {
        return { ok: false, message: err instanceof Error && err.message ? err.message : t2("Command failed") };
      }
    },
    [commandsById, sendGameCommand, liveGame, nicknameSettings, t2],
  );
  const closeEditModal = () => {
    setEditingMapping(null);
  };
  const handleEditMapping = useCallback((m2, section) => {
    setNewMapping(null);
    setEditInitialSection(section);
    setEditingMapping(m2);
  }, []);
  return {
    drag,
    addingMapping,
    handleAddMapping,
    openNewMapping,
    closeNewMapping,
    newMapping,
    handleToggleEnabled,
    handleDeleteMapping,
    handleDuplicateMapping,
    handleTestMapping,
    handleTestCommand,
    mappingTestStates,
    editingMapping,
    editInitialSection,
    handleEditMapping,
    closeEditModal,
  };
}
