import { useReducer, useRef, useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULT_BANNER_STYLE, buildBannerOverlayState } from "../../../shared/banner-overlay-state";
import { projectBannerOrderOntoPlatforms, sortPlatformMajor } from "../../../shared/banner-v2/order";
import { buildBannerGameSettingsPayload, applyBannerMappingOverridePatch } from "../../../shared/banner-v2/overrides";
import { bannerSceneSize, bannerStyleV2Of, withBannerStyleV2 } from "../../../shared/banner-v2/state";
import { effectiveBannerLayout, colorsForBackgroundPreset } from "../../../shared/banner-v2/types";
import {
  useBannerOverlayQuery,
  useBannerOverlayGameStateQuery,
  useUpdateBannerOverlayStyle,
  useUpdateBannerOverlayGameSettings,
  useUpdateBannerMappingOverride,
  useUploadBannerOverlayCardArt,
  useRevertBannerOverlayCardArt,
  bannerOverlayOpts,
  useRotateBannerOverlaySecret,
  bannerOverlayKeys,
} from "./banner-overlays";
import { useGameCommands, useGifts, useTriggerMappings, useReorderTriggerMappings } from "./mappings";
import { useLocale } from "@hms/i18n/react";
import { useQueryClient } from "@tanstack/react-query";

const clamp = (value, min, max) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : 0));
function withImageFit(overrides, mappingId, fit) {
  const next = { ...(overrides ?? {}) };
  const current = next[mappingId];
  if (!current?.imageUrl) return next;
  next[mappingId] = {
    ...current,
    ...(fit.scale !== undefined ? { imageScale: Math.round(clamp(fit.scale, 0.4, 2) * 10) / 10 } : {}),
    ...(fit.offsetX !== undefined ? { imageOffsetX: Math.round(clamp(fit.offsetX, -60, 60)) } : {}),
    ...(fit.offsetY !== undefined ? { imageOffsetY: Math.round(clamp(fit.offsetY, -60, 60)) } : {}),
  };
  return next;
}

export function moveCardId(ids, from, to) {
  const next = [...ids];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

function maskBannerUrl(url) {
  const dots = "••••••••••••••••";
  if (!url) return dots;
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const prefix = segments.length > 1 ? `/${segments.slice(0, -1).join("/")}/` : "/";
    return `${parsed.host}${prefix}${dots}`;
  } catch {
    return dots;
  }
}

export function bannerPages(visible, layout, per) {
  if (effectiveBannerLayout(layout) === "carousel" || visible.length === 0) return [[...visible]];
  const size = Math.max(1, per);
  const pages = [];
  for (let i = 0; i < visible.length; i += size) pages.push(visible.slice(i, i + size));
  return pages;
}

export function cardsPerPage(style) {
  if (effectiveBannerLayout(style.layout) === "carousel") return Number.POSITIVE_INFINITY;
  return bannerSceneSize(style);
}

export function resetLookStyle(style) {
  return {
    ...DEFAULT_BANNER_STYLE,
    backgroundColors: [...DEFAULT_BANNER_STYLE.backgroundColors],
    layout: style.layout,
  };
}

const CARD_ART_MAX_DIMENSION = 512;
class BannerCardArtError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
async function encodeCardArtPng(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const ratio = Math.min(1, CARD_ART_MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return null;
  return new Uint8Array(await blob.arrayBuffer());
}
function useSaveQueue() {
  const [, bump] = useReducer((n) => n + 1, 0);
  const chain = useRef(Promise.resolve());
  const inflight = useRef(0);
  const timers = useRef(new Map());
  const failed = useRef(new Map());
  const run = useCallback((key, op, options = {}) => {
    const record = options.record ?? true;
    inflight.current += 1;
    bump();
    const result = chain.current.then(op);
    chain.current = result.then(
      () => undefined,
      () => undefined,
    );
    return result.then(
      () => {
        inflight.current -= 1;
        if (failed.current.delete(key)) bump();
        bump();
      },
      (error) => {
        inflight.current -= 1;
        if (record) failed.current.set(key, op);
        bump();
        if (!record) throw error;
      },
    );
  }, []);
  const schedule = useCallback(
    (key, delayMs, op) => {
      const existing = timers.current.get(key);
      if (existing) clearTimeout(existing.timer);
      if (delayMs <= 0) {
        timers.current.delete(key);
        void run(key, op);
        return;
      }
      const timer = setTimeout(() => {
        timers.current.delete(key);
        void run(key, op);
      }, delayMs);
      timers.current.set(key, { timer, op });
      bump();
    },
    [run],
  );
  const retry = useCallback(() => {
    const ops = [...failed.current.entries()];
    failed.current.clear();
    for (const [key, op] of ops) void run(key, op);
  }, [run]);
  useEffect(() => {
    const pending = timers.current;
    const onPageHide = () => {
      for (const { timer, op } of pending.values()) {
        clearTimeout(timer);
        void op().catch(() => undefined);
      }
      pending.clear();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      for (const [key, { timer, op }] of pending) {
        clearTimeout(timer);
        void run(key, op);
      }
      pending.clear();
    };
  }, [run]);
  const status =
    inflight.current > 0 || timers.current.size > 0 ? "saving" : failed.current.size > 0 ? "error" : "saved";
  return { status, run, schedule, retry };
}
function without(record, key) {
  if (!(key in record)) return record;
  const next = { ...record };
  delete next[key];
  return next;
}

export function useBannerEditor(game) {
  const qc = useQueryClient();
  const locale = useLocale();
  const overlayQuery = useBannerOverlayQuery();
  const current = overlayQuery.data;
  const overlayId = current?.bannerOverlay.id ?? null;
  const gameStateQuery = useBannerOverlayGameStateQuery(overlayId, game.id);
  const { data: commands } = useGameCommands(game.id);
  const { data: gifts } = useGifts();
  const { data: mappings } = useTriggerMappings(game.id);
  const { mutateAsync: saveStyleAsync } = useUpdateBannerOverlayStyle();
  const { mutateAsync: putSettingsAsync } = useUpdateBannerOverlayGameSettings();
  const { mutateAsync: patchOverrideAsync } = useUpdateBannerMappingOverride();
  const { mutateAsync: reorderAsync } = useReorderTriggerMappings();
  const { mutateAsync: uploadArtAsync } = useUploadBannerOverlayCardArt();
  const { mutateAsync: revertArtAsync } = useRevertBannerOverlayCardArt();
  const queue = useSaveQueue();
  const serverSettings = gameStateQuery.data?.state.settings ?? null;
  const settingsLoaded = Boolean(overlayId) && gameStateQuery.data !== undefined;
  const settingsLoadFailed = Boolean(overlayId) && gameStateQuery.isError && gameStateQuery.data === undefined;
  const loading =
    (overlayQuery.data === undefined && !overlayQuery.isError) ||
    (Boolean(overlayId) && gameStateQuery.data === undefined && !gameStateQuery.isError);
  const settingsLoadedRef = useRef(settingsLoaded);
  settingsLoadedRef.current = settingsLoaded;
  const mappingsRef = useRef(mappings);
  mappingsRef.current = mappings;
  const overlayIdRef = useRef(overlayId);
  overlayIdRef.current = overlayId;
  const { refetch: refetchOverlay } = overlayQuery;
  const { refetch: refetchGameState } = gameStateQuery;
  const reload = useCallback(() => {
    void refetchOverlay();
    if (overlayIdRef.current) void refetchGameState();
  }, [refetchGameState, refetchOverlay]);
  const serverStyleKey = JSON.stringify(current?.bannerOverlay.styleConfig ?? null);
  const serverClassic = useMemo(() => JSON.parse(serverStyleKey), [serverStyleKey]);
  const serverStyle = useMemo(() => bannerStyleV2Of(serverClassic), [serverClassic]);
  const classicRef = useRef(serverClassic);
  classicRef.current = serverClassic;
  const [style, setStyle] = useState(serverStyle);
  const styleRef = useRef(style);
  const styleDirty = useRef(false);
  useEffect(() => {
    if (styleDirty.current) return;
    styleRef.current = serverStyle;
    setStyle(serverStyle);
  }, [serverStyle]);
  const saveStyleNow = useCallback(async () => {
    if (!styleDirty.current) return;
    const id = overlayIdRef.current;
    if (!id) return;
    const classic = classicRef.current;
    if (!classic) return;
    const sent = styleRef.current;
    await saveStyleAsync({ bannerOverlayId: id, style: withBannerStyleV2(classic, sent) });
    if (styleRef.current === sent) styleDirty.current = false;
  }, [saveStyleAsync]);
  const { schedule, run } = queue;
  const updateStyle = useCallback(
    (patch) => {
      if (!overlayIdRef.current) return;
      const next = { ...styleRef.current, ...patch };
      if (patch.backgroundPreset && !patch.backgroundColors) {
        next.backgroundColors = colorsForBackgroundPreset(patch.backgroundPreset);
      }
      styleRef.current = next;
      styleDirty.current = true;
      setStyle(next);
      schedule("style", 550, saveStyleNow);
    },
    [saveStyleNow, schedule],
  );
  const [enabledDraft, setEnabledDraft] = useState(null);
  const [orderDraft, setOrderDraft] = useState(null);
  const [patches, setPatches] = useState({});
  const [fits, setFits] = useState({});
  const version = useRef(0);
  const enabledRef = useRef(enabledDraft);
  enabledRef.current = enabledDraft;
  const orderRef = useRef(orderDraft);
  orderRef.current = orderDraft;
  const patchesRef = useRef(patches);
  patchesRef.current = patches;
  const fitsRef = useRef(fits);
  fitsRef.current = fits;
  const putSettings = useCallback(
    async (change) => {
      const id = overlayIdRef.current;
      if (!id) return;
      const fresh = await qc.fetchQuery({ ...bannerOverlayOpts.gameState(id, game.id), staleTime: 0 });
      const stored = fresh.state.settings;
      let overrides = stored?.mappingOverrides ?? {};
      if (change.fit) overrides = withImageFit(overrides, change.fit.id, change.fit.fit);
      const payload = buildBannerGameSettingsPayload({
        settings: stored,
        enabled: change.enabled ?? enabledRef.current?.value,
        mappingOverrides: overrides,
      });
      await putSettingsAsync({ bannerOverlayId: id, gameId: game.id, ...payload });
    },
    [game.id, putSettingsAsync, qc],
  );
  const setGameEnabled = useCallback(
    (enabled) => {
      const v = ++version.current;
      const draft = { value: enabled, v };
      enabledRef.current = draft;
      setEnabledDraft(draft);
      schedule("enabled", 0, async () => {
        const sent = enabledRef.current;
        if (!sent) return;
        await putSettings({ enabled: sent.value });
        if (enabledRef.current?.v === sent.v) setEnabledDraft(null);
      });
    },
    [putSettings, schedule],
  );
  const saveOrderNow = useCallback(async () => {
    const draft = orderRef.current;
    if (!draft) return;
    for (const partition of projectBannerOrderOntoPlatforms(mappingsRef.current, draft.value)) {
      if (!partition.changed) continue;
      await reorderAsync({ gameId: game.id, platform: partition.platform, orderedIds: partition.orderedIds });
    }
    if (orderRef.current?.v === draft.v) setOrderDraft(null);
  }, [game.id, reorderAsync]);
  const reorderCards = useCallback(
    (orderedIds, options = {}) => {
      if (!settingsLoadedRef.current) return;
      const platformById = new Map(mappingsRef.current.map((mapping) => [mapping.id, mapping.platform]));
      const draft = { value: sortPlatformMajor(orderedIds, (id) => platformById.get(id)), v: ++version.current };
      orderRef.current = draft;
      setOrderDraft(draft);
      schedule("order", options.debounceMs ?? 0, saveOrderNow);
    },
    [saveOrderNow, schedule],
  );
  const patchCard = useCallback(
    (mappingId, patch, options = {}) => {
      const merged = { value: { ...patchesRef.current[mappingId]?.value, ...patch }, v: ++version.current };
      patchesRef.current = { ...patchesRef.current, [mappingId]: merged };
      setPatches(patchesRef.current);
      schedule(`card:${mappingId}`, options.debounceMs ?? 0, async () => {
        const id = overlayIdRef.current;
        const sent = patchesRef.current[mappingId];
        if (!id || !sent) return;
        await patchOverrideAsync({ bannerOverlayId: id, gameId: game.id, mappingId, ...sent.value });
        if (patchesRef.current[mappingId]?.v === sent.v) {
          patchesRef.current = without(patchesRef.current, mappingId);
          setPatches(patchesRef.current);
        }
      });
    },
    [game.id, patchOverrideAsync, schedule],
  );
  const setCardImageFit = useCallback(
    (mappingId, fit) => {
      const merged = { value: { ...fitsRef.current[mappingId]?.value, ...fit }, v: ++version.current };
      fitsRef.current = { ...fitsRef.current, [mappingId]: merged };
      setFits(fitsRef.current);
      schedule(`fit:${mappingId}`, 450, async () => {
        const sent = fitsRef.current[mappingId];
        if (!sent) return;
        await putSettings({ fit: { id: mappingId, fit: sent.value } });
        if (fitsRef.current[mappingId]?.v === sent.v) {
          fitsRef.current = without(fitsRef.current, mappingId);
          setFits(fitsRef.current);
        }
      });
    },
    [putSettings, schedule],
  );
  const uploadCardArt = useCallback(
    async (mappingId, file) => {
      const id = overlayIdRef.current;
      if (!id) return;
      const bytes = await encodeCardArtPng(file);
      if (!bytes) throw new BannerCardArtError("unreadable");
      await run(
        `art:${mappingId}`,
        async () => {
          await uploadArtAsync({
            bannerOverlayId: id,
            gameId: game.id,
            mappingId,
            fileName: "card-art.png",
            bytes,
          });
          fitsRef.current = without(fitsRef.current, mappingId);
          setFits(fitsRef.current);
        },
        { record: false },
      );
    },
    [game.id, run, uploadArtAsync],
  );
  const revertCardArt = useCallback(
    async (mappingId) => {
      const id = overlayIdRef.current;
      if (!id) return;
      await run(
        `art:${mappingId}`,
        async () => {
          await revertArtAsync({ bannerOverlayId: id, gameId: game.id, mappingId });
          fitsRef.current = without(fitsRef.current, mappingId);
          setFits(fitsRef.current);
        },
        { record: false },
      );
    },
    [game.id, revertArtAsync, run],
  );
  const effectiveSettings = useMemo(() => {
    const hasDrafts = enabledDraft !== null || Object.keys(patches).length > 0 || Object.keys(fits).length > 0;
    if (!serverSettings && !hasDrafts) return null;
    let overrides = serverSettings?.mappingOverrides ?? {};
    for (const [id, patch] of Object.entries(patches))
      overrides = applyBannerMappingOverridePatch(overrides, id, patch.value);
    for (const [id, fit] of Object.entries(fits)) overrides = withImageFit(overrides, id, fit.value);
    return {
      id: serverSettings?.id ?? "draft",
      bannerOverlayId: serverSettings?.bannerOverlayId ?? overlayId ?? "local-preview",
      gameId: game.id,
      createdAt: serverSettings?.createdAt ?? "",
      updatedAt: serverSettings?.updatedAt ?? "",
      enabled: enabledDraft?.value ?? serverSettings?.enabled ?? true,
      mappingOrder: serverSettings?.mappingOrder ?? [],
      mappingOverrides: overrides,
    };
  }, [enabledDraft, fits, game.id, overlayId, patches, serverSettings]);
  const cards = useMemo(() => {
    const state = buildBannerOverlayState({
      bannerOverlayId: overlayId ?? "local-preview",
      gameId: game.id,
      style,
      settings: effectiveSettings,
      mappings,
      commands,
      gifts,
      locale,
    });
    const mappingById = new Map(mappings.map((mapping) => [mapping.id, mapping]));
    const giftById = new Map(gifts.map((gift) => [gift.id, gift]));
    const overrides = effectiveSettings?.mappingOverrides ?? {};
    const list = state.items.map((item) => {
      const mapping = mappingById.get(item.id);
      const gift = mapping?.giftId ? giftById.get(mapping.giftId) : undefined;
      return {
        ...item,
        platform: mapping?.platform ?? "tiktok",
        coins: item.trigger === "gift" && gift ? gift.coinValue : null,
        anyGift: item.trigger === "gift" && !mapping?.giftId,
        renamed: Boolean(overrides[item.id]?.textOverride?.trim()),
        customImageUrl: overrides[item.id]?.imageUrl ?? null,
        locked: mapping?.locked === true,
      };
    });
    if (!orderDraft) return list;
    const position = new Map(orderDraft.value.map((id, index) => [id, index]));
    return [...list].sort(
      (a, b) => (position.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (position.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );
  }, [commands, effectiveSettings, game.id, gifts, locale, mappings, orderDraft, overlayId, style]);
  const visibleCards = useMemo(() => cards.filter((card) => card.showOnBanner && !card.locked), [cards]);
  return {
    canPersist: Boolean(overlayId),
    unavailable: overlayQuery.isError,
    settingsLoaded,
    settingsLoadFailed,
    loading,
    reload,
    bannerOverlayId: overlayId,
    style,
    updateStyle,
    cards,
    visibleCards,
    gameEnabled: effectiveSettings?.enabled ?? true,
    setGameEnabled,
    reorderCards,
    patchCard,
    setCardImageFit,
    uploadCardArt,
    revertCardArt,
    save: { status: queue.status, retry: queue.retry },
  };
}

export function useBannerLink(gameId) {
  const qc = useQueryClient();
  const { data: current } = useBannerOverlayQuery();
  const rotate = useRotateBannerOverlaySecret();
  const [copyStatus, setCopyStatus] = useState("idle");
  const timer = useRef(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const overlayId = current?.bannerOverlay.id ?? null;
  const url = current?.obsUrl ?? null;
  const copy = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    try {
      if (!overlayId || !url) throw new Error("Banner link unavailable");
      const active = await window.api.setBannerOverlayActiveGame({ bannerOverlayId: overlayId, gameId });
      if (!active.ok) throw new Error(active.message);
      qc.setQueryData(bannerOverlayKeys.current(), (prev) =>
        prev ? { ...prev, bannerOverlay: { ...prev.bannerOverlay, activeGameId: gameId } } : prev,
      );
      const copied = await window.api.copyText(url);
      if (!copied.ok) throw new Error(copied.message);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
    timer.current = setTimeout(() => setCopyStatus("idle"), 1800);
  }, [gameId, overlayId, qc, url]);
  const { mutateAsync: rotateAsync } = rotate;
  const regenerate = useCallback(async () => {
    if (!overlayId) return false;
    try {
      await rotateAsync(overlayId);
      return true;
    } catch {
      return false;
    }
  }, [overlayId, rotateAsync]);
  return {
    maskedUrl: maskBannerUrl(url),
    available: Boolean(overlayId && url),
    activeGameId: current?.bannerOverlay.activeGameId ?? null,
    copyStatus,
    copy,
    regenerate,
    regenerating: rotate.isPending,
  };
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(
    () => typeof window.matchMedia === "function" && window.matchMedia(query).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, [query]);
  return matches;
}

function useReducedMotion() {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
