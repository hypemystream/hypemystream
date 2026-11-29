import "../../../assets/QuietSoundsPage-CW59o8U8.css";
import { useMemo, useCallback } from "react";
import { mediaFilesCap, heldTierLabel } from "../../../data/access-display";
import { useMe, useTiers } from "../../../data/auth";
import { useReconciledCap } from "../../../data/list-cap";
import { useActivePlatform, useLiveCapabilities } from "../../../data/live";
import {
  useGifts,
  useSoundboardSettings,
  useSoundboardMappings,
  useJumpscareSettings,
  useJumpscareMappings,
  useJumpscareDisplayMode,
  triggerMappingOpts,
  useSetSoundboardEnabled,
  useSetJumpscareEnabled,
  useSetJumpscareDisplayMode,
  useCreateSoundboardMapping,
  useUpdateSoundboardMapping,
  useDeleteSoundboardMapping,
  useCreateJumpscareMapping,
  useUpdateJumpscareMapping,
  useDeleteJumpscareMapping,
  usePickJumpscareMedia,
  useTestJumpscare,
} from "../../../data/mappings";
import { useUserAudio, usePickAndUploadAudio, useUploadAudioFile, useDeleteAudio } from "../../../data/media";
import { usePaymentsEnabled } from "../../../data/payments";
import { useWebhookMappings } from "../../../data/webhooks";
import { playOnConfiguredAudioOutput } from "../../../lib/audio-output";
import { GiftRemovalNotice } from "../../GiftRemovalNotice";
import { tierDividers } from "../../TierDivider";
import { useUpgrade } from "../../UpgradeModal";
import { useLiveGame } from "../LiveGameContext";
import { SoundsView } from "./SoundsView";
import { forPlatform, soundPayload, scarePayload, pictureName } from "./model";
import { usePreviewPlayer } from "./player";
import { useT } from "@hms/i18n/react";
import { unwrapIpc } from "@hms/query-client";
import { useQueries, useQuery } from "@tanstack/react-query";

export const audioOutputKey = ["sounds-page", "audioOutput"];

export function capSegments(tiers, feature, count, cap) {
  const markers = tiers ? tierDividers(tiers, feature, count, cap) : [];
  return markers.map((m, i) => ({ from: m.index, to: markers[i + 1]?.index ?? count, label: m.label }));
}

export function QuietSoundsPage({ focus, onOpenAudioSettings, onSwitch }) {
  const t = useT();
  const platform = useActivePlatform();
  const caps = useLiveCapabilities();
  const { data: me } = useMe();
  const { data: tiersData } = useTiers();
  const paymentsEnabled = usePaymentsEnabled();
  const { openUpgrade } = useUpgrade();
  const { data: gifts } = useGifts(platform);
  const { data: sounds } = useUserAudio();
  const { data: sbSettings } = useSoundboardSettings();
  const { data: sbAll } = useSoundboardMappings();
  const { data: jsSettings } = useJumpscareSettings();
  const { data: jsAll } = useJumpscareMappings();
  const { data: displayMode } = useJumpscareDisplayMode();
  const { data: webhooks } = useWebhookMappings();
  const { liveGame, libraryGames } = useLiveGame();
  const gameMappings = useQueries({ queries: libraryGames.map((g) => triggerMappingOpts.list(g.id)) });
  const { data: output } = useQuery({
    queryKey: audioOutputKey,
    queryFn: () => window.api.getAudioOutput().then(unwrapIpc),
    staleTime: 30000,
  });
  const setSoundboardEnabled = useSetSoundboardEnabled();
  const setJumpscareEnabled = useSetJumpscareEnabled();
  const setDisplayMode = useSetJumpscareDisplayMode();
  const createSound = useCreateSoundboardMapping();
  const updateSound = useUpdateSoundboardMapping();
  const deleteSound = useDeleteSoundboardMapping();
  const createScare = useCreateJumpscareMapping();
  const updateScare = useUpdateJumpscareMapping();
  const deleteScare = useDeleteJumpscareMapping();
  const pickMedia = usePickJumpscareMedia();
  const testJumpscare = useTestJumpscare();
  const pickAndUpload = usePickAndUploadAudio();
  const uploadFile = useUploadAudioFile();
  const deleteAudio = useDeleteAudio();
  const player = usePreviewPlayer();
  const sbMappings = useMemo(() => forPlatform(sbAll, platform), [sbAll, platform]);
  const jsMappings = useMemo(() => forPlatform(jsAll, platform), [jsAll, platform]);
  const cap = useReconciledCap(me?.activeLimits?.soundboard ?? null, sbMappings);
  const jsCap = useReconciledCap(me?.activeLimits?.jumpscares ?? null, jsMappings);
  const segments = useMemo(
    () => capSegments(tiersData?.tiers, "soundboard", sbMappings.length, cap),
    [tiersData, sbMappings.length, cap],
  );
  const jsSegments = useMemo(
    () => capSegments(tiersData?.tiers, "jumpscares", jsMappings.length, jsCap),
    [tiersData, jsMappings.length, jsCap],
  );
  const upgradeTier =
    tiersData?.tiers.find((tier) => (tier.price?.amount ?? 0) > 0)?.label ?? tiersData?.tiers[1]?.label ?? null;
  const games = useMemo(
    () =>
      libraryGames.flatMap((g, i) => {
        const rows = gameMappings[i]?.data;
        return rows ? [{ gameId: g.id, name: g.name, mappings: rows }] : [];
      }),
    [libraryGames, gameMappings],
  );
  const data = {
    platform,
    caps,
    gifts,
    sounds,
    filesAllowed: mediaFilesCap(me),
    // The tier is named only while payments are advertised (the lock-copy rule: nothing commercial while dark), and
    // from the user's roles (docs/access-model.md), never the retired plans row (#1798: Pro read "Free plan").
    planName:
      paymentsEnabled && tiersData
        ? t("{name} plan", { name: heldTierLabel(tiersData.tiers, me?.user.roles) ?? t("Free") })
        : null,
    soundboard: { enabled: sbSettings.enabled, mappings: sbMappings, cap, segments },
    jumpscares: {
      enabled: jsSettings.enabled,
      mappings: jsMappings,
      cap: jsCap,
      segments: jsSegments,
      displayMode: displayMode.mode,
      displayModeBusy: setDisplayMode.isPending,
    },
    usage: { soundboard: sbAll, jumpscares: jsAll, games, webhooks: webhooks ?? [] },
    outputLabel: output?.label ?? null,
    game: liveGame ? { name: liveGame.name, art: liveGame.bannerUrl ?? liveGame.posterUrl ?? null } : null,
    paymentsEnabled,
    upgradeTier,
  };
  const { mutate: mutateSoundboardEnabled } = setSoundboardEnabled;
  const { mutate: mutateJumpscareEnabled } = setJumpscareEnabled;
  const { mutate: mutateDisplayMode } = setDisplayMode;
  const { mutate: mutateTest } = testJumpscare;
  const playLocally = useCallback(
    (audioId, volume) => {
      const audio = audioId ? sounds.find((a) => a.id === audioId) : null;
      if (!audio) return;
      const el = new Audio(audio.url);
      el.volume = Math.max(0, Math.min(1, volume));
      playOnConfiguredAudioOutput(el).catch(() => {});
    },
    [sounds],
  );
  const actions = {
    setSoundboardEnabled: (on) => mutateSoundboardEnabled(on),
    setJumpscaresEnabled: (on) => mutateJumpscareEnabled(on),
    setDisplayMode: (mode) => mutateDisplayMode(mode),
    toggleSound: async (m) => {
      await updateSound.mutateAsync({ id: m.id, enabled: !m.enabled });
    },
    deleteSound: async (id) => {
      await deleteSound.mutateAsync(id);
    },
    saveSound: async (d) => {
      const payload = soundPayload(d);
      if (d.id) {
        const was = sbAll.find((m) => m.id === d.id);
        await updateSound.mutateAsync({
          id: d.id,
          ...payload,
          ...(was && was.enabled !== d.enabled ? { enabled: d.enabled } : {}),
        });
        return;
      }
      const created = await createSound.mutateAsync({ ...payload, platform });
      if (!d.enabled && created?.id) await updateSound.mutateAsync({ id: created.id, enabled: false });
    },
    toggleScare: async (m) => {
      await updateScare.mutateAsync({ id: m.id, enabled: !m.enabled });
    },
    deleteScare: async (id) => {
      await deleteScare.mutateAsync(id);
    },
    saveScare: async (d) => {
      const payload = scarePayload(d);
      if (d.id) {
        const was = jsAll.find((m) => m.id === d.id);
        await updateScare.mutateAsync({
          id: d.id,
          ...payload,
          ...(was && was.enabled !== d.enabled ? { enabled: d.enabled } : {}),
        });
        return;
      }
      const created = await createScare.mutateAsync({ ...payload, platform });
      if (!d.enabled && created?.id) await updateScare.mutateAsync({ id: created.id, enabled: false });
    },
    testScare: (s) => {
      playLocally(s.audioUploadId, s.volume);
      if (s.mediaUrl) {
        mutateTest({
          mediaUrl: s.mediaUrl,
          mediaType: s.mediaType,
          displayDurationMs: s.displayDurationMs,
          mediaSize: s.mediaSize,
        });
      }
    },
    pickAudio: () => pickAndUpload.mutateAsync(),
    uploadAudioFile: (file) => uploadFile.mutateAsync(file),
    deleteAudio: async (id) => {
      await deleteAudio.mutateAsync(id);
    },
    pickImage: async () => {
      const picked = await pickMedia.mutateAsync();
      return picked ? { url: picked.url, fileName: picked.fileName ?? pictureName(picked.url) ?? "" } : null;
    },
    openUpgrade,
    openAudioSettings: onOpenAudioSettings,
    onSwitch,
  };
  const describeSound = useCallback(
    (id) => {
      const audioId = sbAll.find((m) => m.id === id)?.audioUploadId;
      return audioId ? (sounds.find((a) => a.id === audioId)?.originalName ?? null) : null;
    },
    [sbAll, sounds],
  );
  const describeScare = useCallback(
    (id) => {
      const m = jsAll.find((x) => x.id === id);
      if (!m) return null;
      const audio = m.audioUploadId ? sounds.find((a) => a.id === m.audioUploadId) : null;
      return audio?.originalName ?? pictureName(m.mediaUrl);
    },
    [jsAll, sounds],
  );
  return (
    <>
      <GiftRemovalNotice scope="soundboard" describeMapping={describeSound} />
      <GiftRemovalNotice scope="jumpscare" describeMapping={describeScare} />
      <SoundsView focus={focus} data={data} actions={actions} player={player} />
    </>
  );
}
