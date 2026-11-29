import "../../../assets/QuietSettingsPage-sawHs8do.css";
import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useChangePassword, useTiers } from "../../../data/auth";
import { useFeatureFlag } from "../../../data/feature-flags";
import { useSetTikTokRegion } from "../../../data/gift-market";
import {
  useActivePlatform,
  useLiveCapabilities,
  useSetLiveHandle,
  useSetNormalizeNicknames,
  useSetStripEmoji,
  useNicknameSettings,
  NICKNAME_SETTINGS_DEFAULTS,
  useTikTokLiveSettings,
  useSetTikTokSignKey,
  useSetTikTokLiveSimulation,
} from "../../../data/live";
import { giftOpts } from "../../../data/mappings";
import {
  useSubscription,
  usePaymentHistory,
  useCancelSubscription,
  useOpenBillingPortal,
  isLiveSubscription,
  usePaymentsEnabled,
} from "../../../data/payments";
import { useSoundOverlapSettings, useUpdateSoundOverlapSetting } from "../../../data/sound-overlap";
import { useAppVersion, useAutoUpdateStatus, useInstallUpdate } from "../../../data/system";
import { listAudioOutputDevices, setConfiguredAudioOutput } from "../../../lib/audio-output";
import { playConnectSound } from "../../../lib/system-sounds";
import { useUpgrade, formatTierPrice } from "../../UpgradeModal";
import { useLiveGame } from "../LiveGameContext";
import { posterArt } from "../art";
import { cleanHandle } from "../chrome/model";
import { SettingsScreen } from "./SettingsScreen";
import { setLocale } from "@hms/i18n";
import { useT, useLocale } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

export const OVERLAP_DEFAULTS = {
  mode: "off",
  bouncer_max: 3,
  bouncer_overflow: "stop-oldest",
  priority_default: 50,
  priority_overlap: "duck",
  cooldown_ms: 500,
  cooldown_scope: "category",
};

export function useSaveTracker() {
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(null);
  const trackRef = useRef(() => {});
  const track = useCallback((key, run) => {
    setPending((n) => n + 1);
    run().then(
      () => {
        setFailed((f) => (f?.key === key ? null : f));
        setPending((n) => n - 1);
      },
      () => {
        setFailed({ key, retry: () => trackRef.current(key, run) });
        setPending((n) => n - 1);
      },
    );
  }, []);
  trackRef.current = track;
  const state = pending > 0 ? { kind: "saving" } : failed ? { kind: "error", retry: failed.retry } : { kind: "saved" };
  return { state, track };
}

export const FAMILIAR = [
  "rose",
  "gg",
  "finger heart",
  "perfume",
  "doughnut",
  "hand heart",
  "hand hearts",
  "money gun",
  "galaxy",
];

export function orderGifts(list) {
  const seen = new Set();
  const known = (g) => (FAMILIAR.includes(g.name.toLowerCase()) ? 0 : 1);
  return list
    .filter((g) => g.isActive !== false && g.availability !== "unavailable")
    .sort((a, b) => known(a) - known(b) || a.coinValue - b.coinValue || a.name.localeCompare(b.name))
    .filter((g) => {
      if (seen.has(g.name)) return false;
      seen.add(g.name);
      return true;
    });
}

export function okOrThrow(result) {
  if (!result.ok) throw new Error("save failed");
}

export function QuietSettingsPage({
  userEmail,
  localDevelopment = false,
  handle,
  availableGiftRegions,
  onUsernameUpdated,
  onShowChangelog,
  onBack,
  onOpenNews,
}) {
  const t = useT();
  const locale = useLocale();
  const platform = useActivePlatform();
  const caps = useLiveCapabilities();
  const { libraryGames, liveGame } = useLiveGame();
  const { state: save, track } = useSaveTracker();
  const setLiveHandleMutation = useSetLiveHandle();
  const changePasswordMutation = useChangePassword();
  const setNormalizeNicknamesMutation = useSetNormalizeNicknames();
  const setStripEmojiMutation = useSetStripEmoji();
  const { data: soundOverlap } = useSoundOverlapSettings();
  const updateSoundOverlap = useUpdateSoundOverlapSetting();
  const { openUpgrade } = useUpgrade();
  const { data: tiersData } = useTiers();
  const subscriptionQuery = useSubscription();
  const historyQuery = usePaymentHistory();
  const cancelSubscription = useCancelSubscription();
  const openBillingPortal = useOpenBillingPortal();
  const [cancelError, setCancelError] = useState(null);
  const [billingError, setBillingError] = useState(null);
  const [justCancelled, setJustCancelled] = useState(false);
  const subscription = subscriptionQuery.data?.subscription ?? null;
  const billingPortal = subscriptionQuery.data?.billingPortal ?? false;
  const hasLiveSubscription = isLiveSubscription(subscription);
  const paymentsEnabled = usePaymentsEnabled();
  const showSubscriptionPanel = paymentsEnabled || subscription != null;
  const payments = historyQuery.data?.payments ?? [];
  const handleCancelSubscription = useCallback(async () => {
    setCancelError(null);
    try {
      await cancelSubscription.mutateAsync();
      setJustCancelled(true);
      return true;
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : t("Failed to cancel subscription"));
      return false;
    }
  }, [cancelSubscription, t]);
  const handleManageBilling = useCallback(async () => {
    setBillingError(null);
    try {
      await openBillingPortal.mutateAsync();
    } catch {
      setBillingError(t("Couldn't open your billing page — please try again."));
    }
  }, [openBillingPortal, t]);
  const money = (amount, currency) =>
    new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount / 100);
  const longDate = (iso) => {
    if (!iso) return null;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(date);
  };
  const rows = payments.map((p) => ({
    id: p.id,
    date: new Date(p.chargeDate ?? p.createdAt).toLocaleDateString(),
    amount: money(p.amount, p.currency),
    status: p.status,
  }));
  let plan = null;
  if (showSubscriptionPanel || rows.length > 0) {
    if (hasLiveSubscription && subscription) {
      plan = {
        kind: "sub",
        tierLabel:
          tiersData?.tiers.find((tier) => tier.roleKey === subscription.tierRoleKey)?.label ?? subscription.tierRoleKey,
        price: formatTierPrice({
          amount: subscription.amount,
          currency: subscription.currency,
          intervalUnit: subscription.intervalUnit ?? "monthly",
        }),
        discountPercent: subscription.discountPercent,
        status: subscription.status,
        // A scheduled cancellation wins: the plan ends then and nothing renews. Otherwise the next charge, else the
        // period end, and only while active (a past-due plan's next charge is a retry, not a renewal).
        endsOn: longDate(subscription.cancelAt),
        renewsOn:
          subscription.cancelAt || subscription.status !== "active"
            ? null
            : longDate(subscription.nextBilledAt ?? subscription.currentPeriodEnd ?? null),
        lastPayment: rows[0] ? { date: rows[0].date, amount: rows[0].amount } : null,
        payments: rows,
        cancelling: cancelSubscription.isPending,
        cancelError,
        onCancel: handleCancelSubscription,
        onManageBilling: billingPortal ? handleManageBilling : null,
        billingPending: openBillingPortal.isPending,
        billingError,
      };
    } else {
      plan = { kind: "free", canUpgrade: paymentsEnabled, onUpgrade: openUpgrade, justCancelled, payments: rows };
    }
  }
  const handleLanguageChange = (value) => {
    setLocale(value);
    track("language", () => window.api.setAppLanguage(value).then(okOrThrow));
  };
  const [audioOutputDeviceId, setAudioOutputDeviceId] = useState("");
  const [audioOutputDeviceLabel, setAudioOutputDeviceLabel] = useState(null);
  const [audioOutputDevices, setAudioOutputDevices] = useState([]);
  const [audioOutputError, setAudioOutputError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    const refreshDevices = async () => {
      const devices = await listAudioOutputDevices();
      if (!cancelled) setAudioOutputDevices(devices);
    };
    void Promise.all([window.api.getAudioOutput(), listAudioOutputDevices()]).then(([preference, devices]) => {
      if (cancelled) return;
      setAudioOutputDevices(devices);
      if (preference.ok) {
        setAudioOutputDeviceId(preference.data.deviceId ?? "");
        setAudioOutputDeviceLabel(preference.data.label);
      }
    });
    navigator.mediaDevices?.addEventListener("devicechange", refreshDevices);
    return () => {
      cancelled = true;
      navigator.mediaDevices?.removeEventListener("devicechange", refreshDevices);
    };
  }, []);
  const handleAudioOutputChange = (value) => {
    const previousId = audioOutputDeviceId;
    const previousLabel = audioOutputDeviceLabel;
    const label = value ? (audioOutputDevices.find((device) => device.deviceId === value)?.label ?? null) : null;
    track("audio", async () => {
      setAudioOutputError(null);
      setAudioOutputDeviceId(value);
      setAudioOutputDeviceLabel(label);
      try {
        const result = await window.api.setAudioOutput(value || null, label);
        if (result.ok) {
          setConfiguredAudioOutput(value || null);
          return;
        }
      } catch {}
      setAudioOutputDeviceId(previousId);
      setAudioOutputDeviceLabel(previousLabel);
      setAudioOutputError(t("Could not save audio output"));
      throw new Error("audio output not saved");
    });
  };
  const [tiktokRegion, setTiktokRegion] = useState("");
  const [regionError, setRegionError] = useState(null);
  const setTikTokRegionMutation = useSetTikTokRegion();
  const regionalGiftCatalog = useFeatureFlag("gifts.regional-catalog");
  useEffect(() => {
    if (!caps.regionOverride) return;
    void window.api.getTikTokRegion().then((res) => {
      if (res.ok) setTiktokRegion(res.data.region ?? "");
    });
  }, [caps.regionOverride]);
  const saveRegion = (region) => {
    track("region", () => {
      setRegionError(null);
      return setTikTokRegionMutation
        .mutateAsync(region)
        .then(() => setTiktokRegion(region ?? ""))
        .catch((err) => {
          setRegionError(err instanceof Error ? err.message : t("Could not save your streaming country"));
          throw err;
        });
    });
  };
  const showCountry = caps.regionOverride && regionalGiftCatalog && availableGiftRegions.length > 0;
  const [clearingCache, setClearingCache] = useState(false);
  const handleClearCache = async () => {
    setClearingCache(true);
    try {
      await window.api.clearCache();
    } finally {
      window.location.reload();
    }
  };
  const [isLive, setIsLive] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void window.api.getLiveStatus().then((res) => {
      if (cancelled) return;
      setIsLive(res.ok && res.data.state !== "disconnected");
    });
    const cleanup = window.api.onLiveStatus((status) => {
      setIsLive(status.state !== "disconnected");
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);
  const saveHandle = async (raw) => {
    if (!raw.trim()) return null;
    try {
      const data = await setLiveHandleMutation.mutateAsync({ platform, handle: cleanHandle(raw) });
      onUsernameUpdated(data.identity);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : t("Failed to update username");
    }
  };
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const submitPassword = async (current, next, confirm) => {
    setPasswordSuccess(false);
    if (next.length < 8) return { field: "new", message: t("New password must be at least 8 characters.") };
    if (next !== confirm) return { field: "confirm", message: t("Passwords do not match.") };
    try {
      await changePasswordMutation.mutateAsync({ currentPassword: current, newPassword: next });
      setPasswordSuccess(true);
      return null;
    } catch (err) {
      return { field: "server", message: err instanceof Error ? err.message : t("Failed to change password") };
    }
  };
  const { data: nicknameSettings } = useNicknameSettings();
  const normalizeNicknames = nicknameSettings?.normalizeNicknames ?? NICKNAME_SETTINGS_DEFAULTS.normalizeNicknames;
  const stripEmoji = nicknameSettings?.stripEmoji ?? NICKNAME_SETTINGS_DEFAULTS.stripEmoji;
  const showTikTokLive = localDevelopment && platform === "tiktok";
  const { data: tiktokLiveSettings } = useTikTokLiveSettings(showTikTokLive);
  const setTikTokSignKeyMutation = useSetTikTokSignKey();
  const setTikTokLiveSimulationMutation = useSetTikTokLiveSimulation();
  const saveTikTokSignKey = async (key) => {
    try {
      await setTikTokSignKeyMutation.mutateAsync(key);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : t("Could not save the sign key");
    }
  };
  const setOverlap = (key, value) => {
    track(`overlap:${key}`, () => updateSoundOverlap.mutateAsync({ key, value }));
  };
  const { data: versionInfo } = useAppVersion();
  const { data: updateState } = useAutoUpdateStatus();
  const { data: rawUpdate } = useQuery({
    queryKey: ["system", "autoUpdateRaw"],
    queryFn: () => window.api.getAutoUpdateStatus(),
    staleTime: 60000,
  });
  const installUpdate = useInstallUpdate();
  const update = versionInfo?.dev
    ? { kind: "dev" }
    : localDevelopment
      ? { kind: "manual" }
      : !updateState || updateState.state === "idle"
      ? rawUpdate?.phase === "not-available"
        ? { kind: "current" }
        : { kind: "unknown" }
      : updateState.state === "checking"
        ? { kind: "checking" }
        : updateState.state === "available"
          ? { kind: "available", version: updateState.info.version }
          : updateState.state === "downloading"
            ? { kind: "downloading", percent: updateState.info.percent }
            : updateState.state === "downloaded"
              ? { kind: "ready", version: updateState.info.version }
              : { kind: "error", message: updateState.message };
  const { data: giftData } = useQuery(giftOpts.list(platform));
  const gifts = useMemo(() => orderGifts(giftData ?? []), [giftData]);
  const posters = useMemo(
    () => libraryGames.map((g) => ({ id: g.id, name: g.name, src: posterArt(g) })),
    [libraryGames],
  );
  const artGame = liveGame ?? libraryGames[0] ?? null;
  const model = {
    platform,
    save,
    onBack,
    ambientArt: artGame ? (artGame.bannerUrl ?? artGame.posterUrl ?? null) : null,
    identity: { handle, isLive, saving: setLiveHandleMutation.isPending, saveHandle },
    country: showCountry
      ? {
          value: tiktokRegion,
          regions: availableGiftRegions,
          pending: setTikTokRegionMutation.isPending,
          error: regionError,
          onPick: (code) => saveRegion(code),
          onUnlisted: () => saveRegion(null),
        }
      : null,
    gifts,
    posters,
    account: {
      email: userEmail,
      localDevelopment,
      password: {
        pending: changePasswordMutation.isPending,
        success: passwordSuccess,
        onOpen: () => setPasswordSuccess(false),
        submit: submitPassword,
      },
      plan,
    },
    nicknames: {
      normalize: normalizeNicknames,
      strip: stripEmoji,
      onNormalize: (next) => track("normalize", () => setNormalizeNicknamesMutation.mutateAsync(next)),
      onStrip: (next) => track("strip-emoji", () => setStripEmojiMutation.mutateAsync(next)),
    },
    language: { locale, onChange: handleLanguageChange },
    audio: {
      deviceId: audioOutputDeviceId,
      label: audioOutputDeviceLabel,
      devices: audioOutputDevices,
      error: audioOutputError,
      onChange: handleAudioOutputChange,
      onTest: playConnectSound,
    },
    app: {
      version: versionInfo?.version ?? null,
      update,
      onWhatsNew: onOpenNews ?? onShowChangelog,
      onInstall: () => installUpdate.mutate(),
    },
    tiktokLive: showTikTokLive
      ? {
          hasSignKey: tiktokLiveSettings?.hasSignKey ?? false,
          signKeyHint: tiktokLiveSettings?.signKeyHint ?? null,
          simulation: tiktokLiveSettings?.simulation ?? false,
          simulationForced: tiktokLiveSettings?.simulationForced ?? false,
          saving: setTikTokSignKeyMutation.isPending,
          onSaveKey: saveTikTokSignKey,
          onSimulation: (next) =>
            track("tiktok-simulation", () => setTikTokLiveSimulationMutation.mutateAsync(next)),
        }
      : null,
    cache: { clearing: clearingCache, onClear: () => void handleClearCache() },
    overlap: { settings: soundOverlap ?? OVERLAP_DEFAULTS, onSet: setOverlap },
  };
  return <SettingsScreen model={model} />;
}
