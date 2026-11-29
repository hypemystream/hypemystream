import "../../../assets/QuietWebhooksPage-CfTK5LU_.css";
import { useState, useMemo, useCallback } from "react";
import { useMe, useTiers } from "../../../data/auth";
import { useReconciledCap } from "../../../data/list-cap";
import { useActivePlatform, useLiveCapabilities } from "../../../data/live";
import { giftOpts, soundboardOpts, jumpscareOpts, soundboardKeys, jumpscareKeys } from "../../../data/mappings";
import { mediaOpts, mediaKeys } from "../../../data/media";
import { usePaymentsEnabled } from "../../../data/payments";
import { useWebhookMappings, useWebhookSettings, useWebhookProfiles, webhookKeys } from "../../../data/webhooks";
import { playOnConfiguredAudioOutput } from "../../../lib/audio-output";
import { notify } from "../../../lib/toast";
import { GiftRemovalNotice } from "../../GiftRemovalNotice";
import { tierDividerMap } from "../../TierDivider";
import { useUpgrade } from "../../UpgradeModal";
import { useLiveGame } from "../LiveGameContext";
import { setUpgradeReason } from "../popups/upgrade-reason";
import { platformLabel } from "../system/runtime";
import { WebhookEditor } from "./WebhookEditor";
import { WebhooksPageView } from "./WebhooksPageView";
import { WhConfirm } from "./WhConfirm";
import { WhPrompt } from "./WhPrompt";
import { savePayload, draftOf } from "./draft";
import {
  useTestOutcomes,
  DEFAULT_PROFILE_ID,
  platformOf,
  profileOf,
  setTestOutcome,
  hostLabel,
  describeAddress,
  FALLBACK_GIFT,
} from "./model";
import { tCount } from "@hms/i18n";
import { useT, useTGift } from "@hms/i18n/react";
import { useQueryClient, useQuery } from "@tanstack/react-query";

export const HIDE_KEY = "hms:webhooks:hideAddressesOnLive";

export function readHide() {
  try {
    return localStorage.getItem(HIDE_KEY) !== "false";
  } catch {
    return true;
  }
}

export function storeHide(value) {
  try {
    localStorage.setItem(HIDE_KEY, String(value));
  } catch {}
}

export const IDEA_PRESETS = {
  lights: { draft: { trigger: "gift", name: "" }, rose: true },
  action: { draft: { trigger: "chat_command", chatCommand: "!hype" } },
  follower: { draft: { trigger: "follower", cooldownMs: 0 } },
  server: { draft: { trigger: "gift" } },
};

export function QuietWebhooksPage({ onBack } = {}) {
  const t = useT();
  const tGift = useTGift();
  const qc = useQueryClient();
  const platform = useActivePlatform();
  const caps = useLiveCapabilities();
  const { data: me } = useMe();
  const { data: tiersData } = useTiers();
  const paymentsEnabled = usePaymentsEnabled();
  const { openUpgrade } = useUpgrade();
  const { liveGame, live } = useLiveGame();
  const mappingsQuery = useWebhookMappings();
  const settingsQuery = useWebhookSettings();
  const profilesQuery = useWebhookProfiles();
  const giftsQuery = useQuery(giftOpts.list(platform));
  const soundsQuery = useQuery(mediaOpts.userAudio());
  const outcomes = useTestOutcomes();
  const [selectedId, setSelectedId] = useState(null);
  const [editor, setEditor] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [profileDialog, setProfileDialog] = useState(null);
  const [masterPending, setMasterPending] = useState(null);
  const [masterFailed, setMasterFailed] = useState(null);
  const [hideOnLive, setHideOnLive] = useState(readHide);
  const [testing, setTesting] = useState(new Set());
  const soundboardQuery = useQuery({ ...soundboardOpts.mappings(), enabled: editor !== null });
  const jumpscareQuery = useQuery({ ...jumpscareOpts.mappings(), enabled: editor !== null });
  const all = mappingsQuery.data ?? [];
  const gifts = giftsQuery.data ?? [];
  const sounds = soundsQuery.data ?? [];
  const giftMap = useMemo(() => new Map(gifts.map((g) => [g.id, g])), [gifts]);
  const profilesData = profilesQuery.data;
  const profilesLocked = profilesData?.locked ?? true;
  const activeProfileId = profilesData?.activeProfileId ?? DEFAULT_PROFILE_ID;
  const onPlatform = useMemo(() => all.filter((m) => platformOf(m) === platform), [all, platform]);
  const profileViews = useMemo(
    () =>
      (profilesData?.profiles ?? []).map((p, i) => ({
        id: p.id,
        name: p.name ?? t("Profile {n}", { n: i + 1 }),
        isDefault: p.isDefault,
        active: p.id === activeProfileId,
        count: onPlatform.filter((m) => profileOf(m) === p.id).length,
      })),
    [profilesData, activeProfileId, onPlatform, t],
  );
  const profileNameOf = (id) => profileViews.find((p) => p.id === id)?.name ?? t("Profile {n}", { n: 1 });
  const visible = useMemo(
    () => onPlatform.filter((m) => profileOf(m) === activeProfileId),
    [onPlatform, activeProfileId],
  );
  const showProfiles = !profilesLocked;
  const showLockedStrip = profilesLocked && paymentsEnabled;
  const cap = useReconciledCap(me?.activeLimits?.webhooks ?? null, visible);
  const triggers = ["gift", ...(caps.follow ? ["follower"] : []), ...(caps.share ? ["share"] : []), "chat_command"];
  const social = caps.follow || caps.share;
  const sampleGift = useMemo(
    () =>
      gifts.find((g) => g.isActive && g.name.toLowerCase() === "rose") ??
      [...gifts].filter((g) => g.isActive).sort((a, b) => a.coinValue - b.coinValue)[0] ??
      null,
    [gifts],
  );
  const titleOf = useCallback(
    (m) => {
      if (m.name) return m.name;
      if (m.trigger === "gift") {
        const gift = m.giftId ? giftMap.get(m.giftId) : null;
        return gift ? tGift(gift.name) : t("Any gift");
      }
      if (m.trigger === "chat_command") return m.chatCommand ?? t("Chat command");
      return m.trigger === "follower" ? t("New follower") : t("Share event");
    },
    [giftMap, t, tGift],
  );
  const dividers = tierDividerMap(tiersData?.tiers, "webhooks", visible.length, cap);
  const tierLines = [...dividers.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([index, tier], i, list) => ({ index, tier, unlocks: (list[i + 1]?.[0] ?? visible.length) - index }));
  const rows = visible.map((m, index) => {
    const gift = m.trigger === "gift" && m.giftId ? (giftMap.get(m.giftId) ?? null) : null;
    const line = [...tierLines].reverse().find((l) => l.index <= index);
    return {
      mapping: m,
      title: titleOf(m),
      gift,
      giftLabel: gift ? tGift(gift.name) : null,
      audio: m.audioUploadId ? (sounds.find((s) => s.id === m.audioUploadId) ?? null) : null,
      locked: m.locked ?? false,
      lockTier: line?.tier ?? null,
      gone: gift?.availability === "unavailable",
      outcome: outcomes.get(m.id) ?? null,
      testing: testing.has(m.id),
    };
  });
  const setMappings = (fn) => {
    qc.setQueryData(webhookKeys.mappings(), (cur) => fn(cur ?? []));
  };
  const setProfiles = (fn) => {
    qc.setQueryData(webhookKeys.profiles(), (cur) => (cur ? fn(cur) : cur));
  };
  const rowOf = (id) => rows.find((r) => r.mapping.id === id);
  const masterOn = masterPending ?? settingsQuery.data?.enabled ?? false;
  const toggleMaster = async () => {
    if (masterPending !== null) return;
    const next = !masterOn;
    setMasterFailed(null);
    setMasterPending(next);
    try {
      const res = await window.api.setWebhookMappingEnabled(next);
      if (res.ok) {
        qc.setQueryData(webhookKeys.settings(), (cur) => ({
          enabled: next,
          activeProfileId: cur?.activeProfileId ?? activeProfileId,
        }));
        await qc.invalidateQueries({ queryKey: webhookKeys.settings() });
      } else {
        setMasterFailed(res.message || t("Could not save webhook settings"));
      }
    } catch (err) {
      setMasterFailed(err instanceof Error ? err.message : t("Could not save webhook settings"));
    } finally {
      setMasterPending(null);
    }
  };
  const toggleRow = async (id) => {
    const m = all.find((x) => x.id === id);
    if (!m) return;
    const enabled = !m.enabled;
    setMappings((list) => list.map((x) => (x.id === id ? { ...x, enabled } : x)));
    const res = await window.api.updateWebhookMapping({ id, enabled });
    if (!res.ok) {
      setMappings((list) => list.map((x) => (x.id === id ? { ...x, enabled: m.enabled } : x)));
      notify.error(t("Couldn't change {name}", { name: titleOf(m) }), { description: res.message });
    }
  };
  const playSound = (audioId, volume) => {
    const audio = audioId ? (sounds.find((s) => s.id === audioId) ?? null) : null;
    if (audio) {
      const el = new Audio(audio.url);
      el.volume = Math.max(0, Math.min(1, volume));
      playOnConfiguredAudioOutput(el).catch(() => {});
    }
    return audio;
  };
  const runTest = async (input) => {
    const audio = playSound(input.audioUploadId, input.volume);
    const sound = audio?.originalName ?? null;
    try {
      const res = await window.api.testWebhookMapping({
        url: input.url.trim(),
        method: input.method,
        trigger: input.trigger,
      });
      if (res.ok) {
        return { ok: res.data.ok, status: res.data.status, statusText: res.data.statusText, error: null, sound };
      }
      return { ok: false, status: null, statusText: "", error: res.message, sound };
    } catch (err) {
      return {
        ok: false,
        status: null,
        statusText: "",
        error: err instanceof Error ? err.message : String(err),
        sound,
      };
    }
  };
  const testRow = async (id) => {
    const m = all.find((x) => x.id === id);
    if (!m || testing.has(id)) return;
    setTesting((cur) => new Set(cur).add(id));
    try {
      setTestOutcome(id, await runTest(m));
    } finally {
      setTesting((cur) => {
        const next = new Set(cur);
        next.delete(id);
        return next;
      });
    }
  };
  const removeRow = async (id) => {
    const m = all.find((x) => x.id === id);
    const res = await window.api.deleteWebhookMapping(id);
    if (!res.ok) {
      notify.error(t("Couldn't delete {name}", { name: m ? titleOf(m) : t("this webhook") }), {
        description: res.message,
      });
      return false;
    }
    setMappings((list) => list.filter((x) => x.id !== id));
    setTestOutcome(id, null);
    if (selectedId === id) setSelectedId(null);
    return true;
  };
  const saveDraft = async (state2, draft) => {
    const payload = savePayload(draft);
    if (state2.mapping) {
      const res = await window.api.updateWebhookMapping({ id: state2.mapping.id, ...payload, enabled: draft.enabled });
      if (!res.ok) return res.message;
      const locked = state2.mapping.locked;
      setMappings((list) =>
        list.map((x) => (x.id === res.data.id ? { ...res.data, locked: res.data.locked ?? locked } : x)),
      );
      setSelectedId(res.data.id);
    } else {
      const res = await window.api.createWebhookMapping({ ...payload, platform });
      if (!res.ok) return res.message;
      const locked = cap !== null && visible.length >= cap && profileOf(res.data) === activeProfileId;
      const created = { ...res.data, locked };
      setMappings((list) => [...list, created]);
      setSelectedId(created.id);
    }
    setEditor(null);
    return null;
  };
  const uploadSound = async () => {
    const res = await window.api.pickAndUploadAudio();
    if (!res.ok) {
      if (res.code !== "CANCELLED") notify.error(t("Couldn't add that sound"), { description: res.message });
      return null;
    }
    qc.setQueryData(mediaKeys.userAudio(), (cur) =>
      cur?.some((s) => s.id === res.data.id) ? cur : [res.data, ...(cur ?? [])],
    );
    void qc.invalidateQueries({ queryKey: mediaKeys.userAudio() });
    return res.data;
  };
  const removeSound = async (id) => {
    const name = sounds.find((s) => s.id === id)?.originalName ?? "";
    const res = await window.api.deleteAudio(id);
    if (!res.ok) {
      notify.error(t("Couldn't remove {name}", { name }), { description: res.message });
      return false;
    }
    qc.setQueryData(mediaKeys.userAudio(), (cur) => cur?.filter((s) => s.id !== id));
    setMappings((list) => list.map((x) => (x.audioUploadId === id ? { ...x, audioUploadId: null } : x)));
    void qc.invalidateQueries({ queryKey: mediaKeys.userAudio() });
    void qc.invalidateQueries({ queryKey: soundboardKeys.mappings() });
    void qc.invalidateQueries({ queryKey: jumpscareKeys.mappings() });
    notify.success(t("Removed {name}", { name }));
    return true;
  };
  const switchProfile = async (id) => {
    if (id === activeProfileId) return;
    const previous = activeProfileId;
    setProfiles((s) => ({ ...s, activeProfileId: id }));
    setSelectedId(null);
    const res = await window.api.setActiveWebhookProfile(id);
    if (!res.ok) {
      setProfiles((s) => ({ ...s, activeProfileId: previous }));
      notify.error(t("Couldn't switch to {profile}", { profile: profileNameOf(id) }), { description: res.message });
      return;
    }
    void qc.invalidateQueries({ queryKey: webhookKeys.settings() });
    void qc.invalidateQueries({ queryKey: webhookKeys.mappings() });
  };
  const newProfile = async () => {
    const res = await window.api.createWebhookProfile({});
    if (!res.ok) {
      notify.error(t("Couldn't add a profile"), { description: res.message });
      return;
    }
    setProfiles((s) => ({ ...s, profiles: [...s.profiles, res.data] }));
    await switchProfile(res.data.id);
  };
  const renameProfile = async (id, name) => {
    const trimmed = name.trim();
    const res = await window.api.updateWebhookProfile({ id, name: trimmed.length > 0 ? trimmed : null });
    if (!res.ok) {
      notify.error(t("Couldn't rename {profile}", { profile: profileNameOf(id) }), { description: res.message });
      return false;
    }
    setProfiles((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === id ? { ...p, name: res.data.name } : p)) }));
    return true;
  };
  const deleteProfile = async (id) => {
    const name = profileNameOf(id);
    const res = await window.api.deleteWebhookProfile(id);
    if (!res.ok) {
      notify.error(t("Couldn't delete {profile}", { profile: name }), { description: res.message });
      return false;
    }
    setProfiles((s) => ({
      ...s,
      activeProfileId: s.activeProfileId === id ? DEFAULT_PROFILE_ID : s.activeProfileId,
      profiles: s.profiles.filter((p) => p.id !== id),
    }));
    setMappings((list) => list.filter((m) => profileOf(m) !== id));
    void qc.invalidateQueries({ queryKey: webhookKeys.settings() });
    void qc.invalidateQueries({ queryKey: webhookKeys.mappings() });
    notify.success(t("Deleted {profile}", { profile: name }));
    return true;
  };
  const moveRow = async (id, profileId) => {
    const m = all.find((x) => x.id === id);
    if (!m) return;
    const res = await window.api.updateWebhookMapping({ id, profileId });
    if (!res.ok) {
      notify.error(t("Couldn't move {name}", { name: titleOf(m) }), { description: res.message });
      return;
    }
    setMappings((list) => list.map((x) => (x.id === id ? { ...x, ...res.data, locked: false } : x)));
    if (selectedId === id) setSelectedId(null);
    notify.success(t("Moved {name} to {profile}", { name: titleOf(m), profile: profileNameOf(profileId) }));
    void qc.invalidateQueries({ queryKey: webhookKeys.mappings() });
  };
  const copyRow = async (id, profileId) => {
    const m = all.find((x) => x.id === id);
    if (!m) return;
    const res = await window.api.createWebhookMapping({
      ...savePayload(draftOf(m)),
      profileId,
      platform: m.platform ?? "tiktok",
    });
    if (!res.ok) {
      notify.error(t("Couldn't copy {name}", { name: titleOf(m) }), { description: res.message });
      return;
    }
    setMappings((list) => [...list, { ...res.data, locked: false }]);
    notify.success(t("Copied {name} to {profile}", { name: titleOf(m), profile: profileNameOf(profileId) }));
  };
  const triggerWhat = (m) => {
    if (m.trigger === "gift") {
      const gift = m.giftId ? giftMap.get(m.giftId) : null;
      return gift ? tGift(gift.name) : t("Any gift");
    }
    if (m.trigger === "follower") return t("New follower");
    if (m.trigger === "share") return t("Share event");
    if (m.trigger === "like") return t("{count} likes", { count: m.likesRequired ?? 0 });
    return m.chatCommand ?? "";
  };
  const soundUses = (id) => {
    const iconOf = (giftId) => (giftId ? (giftMap.get(giftId)?.iconUrl ?? null) : null);
    const hooks = all
      .filter((m) => m.audioUploadId === id)
      .map((m) => ({
        key: `w-${m.id}`,
        label: titleOf(m),
        icon:
          m.trigger === "chat_command"
            ? "chat"
            : m.trigger === "gift"
              ? "gift"
              : m.trigger === "follower"
                ? "follow"
                : "share",
        iconUrl: m.trigger === "gift" ? iconOf(m.giftId) : null,
        effect: "Still sends, no sound",
      }));
    const pads = (soundboardQuery.data ?? [])
      .filter((m) => m.audioUploadId === id)
      .map((m) => ({
        key: `s-${m.id}`,
        label: `${t("Soundboard")} · ${triggerWhat(m)}`,
        icon: "note",
        iconUrl: m.trigger === "gift" ? iconOf(m.giftId) : null,
        effect: "Plays nothing until you pick another sound",
      }));
    const scares = (jumpscareQuery.data ?? [])
      .filter((m) => m.audioUploadId === id)
      .map((m) => ({
        key: `j-${m.id}`,
        label: `${t("Jumpscare")} · ${triggerWhat(m)}`,
        icon: "eye",
        iconUrl: m.trigger === "gift" ? iconOf(m.giftId) : null,
        effect: "Shows with no sound",
      }));
    return [...hooks, ...pads, ...scares];
  };
  const openEditor = (id, focus, idea) => {
    const mapping = id ? (all.find((m) => m.id === id) ?? null) : null;
    if (mapping) {
      setSelectedId(mapping.id);
      setEditor({ mapping, initial: draftOf(mapping), focus });
      return;
    }
    const preset = idea ? IDEA_PRESETS[idea] : null;
    const draft = { ...(preset?.draft ?? {}), profileId: activeProfileId };
    if (preset?.rose && sampleGift) draft.giftId = sampleGift.id;
    setEditor({ mapping: null, initial: draftOf(null, draft), focus });
  };
  const settingsFailed = settingsQuery.isError && settingsQuery.data === undefined;
  const profilesFailed = profilesQuery.isError && profilesQuery.data === undefined;
  const state =
    mappingsQuery.isError || settingsFailed || profilesFailed
      ? "error"
      : mappingsQuery.isPending || settingsQuery.isPending || profilesQuery.isPending
        ? "loading"
        : "ready";
  const loadError = mappingsQuery.isError
    ? mappingsQuery.error
    : settingsFailed
      ? settingsQuery.error
      : profilesFailed
        ? profilesQuery.error
        : undefined;
  const deleting = deleteId ? rowOf(deleteId) : undefined;
  const isLive = live.isLive;
  const dialogProfile = profileDialog ? profileViews.find((p) => p.id === profileDialog.id) : undefined;
  return (
    <>
      <GiftRemovalNotice
        scope="webhooks"
        describeMapping={(mappingId) => {
          const m = all.find((x) => x.id === mappingId);
          if (!m) return null;
          return m.name ?? (hostLabel(describeAddress(m.url)) || m.url);
        }}
      />
      <WebhooksPageView
        state={state}
        rows={rows}
        platformName={platformLabel(platform)}
        social={social}
        master={
          state === "ready" || settingsQuery.data
            ? { on: masterOn, saving: masterPending !== null, failed: masterFailed !== null, detail: masterFailed }
            : null
        }
        isLive={isLive}
        hideOnLive={hideOnLive}
        onHideOnLive={(hide) => {
          setHideOnLive(hide);
          storeHide(hide);
        }}
        art={liveGame?.bannerUrl ?? liveGame?.posterUrl ?? null}
        sample={{
          gift: sampleGift ? { id: sampleGift.id, name: sampleGift.name } : FALLBACK_GIFT,
          iconUrl: sampleGift?.iconUrl ?? null,
        }}
        cap={cap}
        tierLines={tierLines}
        paymentsEnabled={paymentsEnabled}
        profiles={showProfiles ? profileViews : null}
        profilesLocked={showLockedStrip}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onBack={onBack}
        onToggleMaster={() => void toggleMaster()}
        onAdd={(idea) => openEditor(null, undefined, idea)}
        onEdit={(id, focus) => openEditor(id, focus)}
        onToggle={(id) => void toggleRow(id)}
        onTest={(id) => void testRow(id)}
        onDelete={setDeleteId}
        onUpgrade={() => {
          setUpgradeReason({ kind: "webhooks" });
          openUpgrade();
        }}
        onSwitchProfile={(id) => void switchProfile(id)}
        onNewProfile={() => void newProfile()}
        onRenameProfile={(id) => setProfileDialog({ kind: "rename", id })}
        onDeleteProfile={(id) => setProfileDialog({ kind: "delete", id })}
        onMoveRow={(id, profileId) => void moveRow(id, profileId)}
        onCopyRow={(id, profileId) => void copyRow(id, profileId)}
        onUnlockProfiles={() => {
          setUpgradeReason({ kind: "webhooks" });
          openUpgrade();
        }}
        onRetry={() => {
          void mappingsQuery.refetch();
          void settingsQuery.refetch();
          void profilesQuery.refetch();
        }}
        loadError={loadError}
        retrying={
          state === "error" && (mappingsQuery.isFetching || settingsQuery.isFetching || profilesQuery.isFetching)
        }
      />
      {deleting && (
        <WhConfirm
          title={t("Delete {name}?", { name: deleting.title })}
          body={<p>{t("This can't be undone.")}</p>}
          confirmLabel={t("Delete")}
          onCancel={() => setDeleteId(null)}
          onConfirm={async () => {
            const id = deleting.mapping.id;
            await removeRow(id);
            setDeleteId(null);
          }}
        />
      )}
      {profileDialog?.kind === "rename" && dialogProfile && (
        <WhPrompt
          title={t("Rename {profile}", { profile: dialogProfile.name })}
          label={t("Profile name")}
          initial={profilesData?.profiles.find((p) => p.id === dialogProfile.id)?.name ?? ""}
          placeholder={dialogProfile.name}
          maxLength={40}
          confirmLabel={t("Rename")}
          onCancel={() => setProfileDialog(null)}
          onConfirm={async (name) => {
            const ok = await renameProfile(dialogProfile.id, name);
            if (ok) setProfileDialog(null);
          }}
        />
      )}
      {profileDialog?.kind === "delete" && dialogProfile && (
        <WhConfirm
          title={t("Delete {profile}?", { profile: dialogProfile.name })}
          body={
            <p>
              {dialogProfile.count === 0
                ? t("It has no webhooks. This can't be undone.")
                : tCount(
                    dialogProfile.count,
                    "Its {count} webhook is deleted with it. This can't be undone.",
                    "Its {count} webhooks are deleted with it. This can't be undone.",
                  )}
            </p>
          }
          confirmLabel={t("Delete profile")}
          onCancel={() => setProfileDialog(null)}
          onConfirm={async () => {
            await deleteProfile(dialogProfile.id);
            setProfileDialog(null);
          }}
        />
      )}
      {editor && (
        <WebhookEditor
          key={editor.mapping?.id ?? "new"}
          mapping={editor.mapping}
          initial={editor.initial}
          focus={editor.focus}
          gifts={gifts}
          sounds={sounds}
          platform={platform}
          platformName={platformLabel(platform)}
          triggers={
            editor.mapping && !triggers.includes(editor.mapping.trigger)
              ? [...triggers, editor.mapping.trigger]
              : triggers
          }
          profiles={showProfiles ? profileViews.map((p) => ({ id: p.id, name: p.name })) : null}
          hideAddress={isLive && hideOnLive}
          lastOutcome={editor.mapping ? (outcomes.get(editor.mapping.id) ?? null) : null}
          onClose={() => setEditor(null)}
          onSave={(draft) => saveDraft(editor, draft)}
          onDelete={
            editor.mapping
              ? async () => {
                  const id = editor.mapping?.id;
                  if (!id) return false;
                  const gone = await removeRow(id);
                  if (gone) setEditor(null);
                  return gone;
                }
              : undefined
          }
          onTest={async (draft) => {
            const outcome = await runTest(draft);
            const m = editor.mapping;
            if (m && m.url === draft.url.trim() && m.method === draft.method && m.trigger === draft.trigger) {
              setTestOutcome(m.id, outcome);
            }
            return outcome;
          }}
          onUploadSound={uploadSound}
          onRemoveSound={removeSound}
          soundUses={soundUses}
        />
      )}
    </>
  );
}
