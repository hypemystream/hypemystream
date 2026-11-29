import { useState, useRef, useEffect, useMemo } from "react";
import { buildBannerOverlayState, DEFAULT_BANNER_STYLE } from "../../../../shared/banner-overlay-state";
import { BANNER_LAYOUTS } from "../../../../shared/banner-overlay-types";
import {
  bannerStyleV2Of,
  bannerItemsV2Of,
  bannerSceneSize,
  withBannerStyleV2,
} from "../../../../shared/banner-v2/state";
import {
  useBannerOverlayQuery,
  useBannerOverlayGameStateQuery,
  useUpdateBannerOverlayStyle,
} from "../../data/banner-overlays";
import { useLocale } from "@hms/i18n/react";

export function useBannerOverlayControls({
  game: game2,
  mappings,
  commands,
  allGifts,
  showActionError,
  onOpenBannerOverlay,
}) {
  const locale = useLocale();
  const { data: bannerOverlay, isError: bannerOverlayLoadFailed } = useBannerOverlayQuery();
  const bannerOverlayId = bannerOverlay?.bannerOverlay.id ?? null;
  const { data: bannerOverlayStateData, isError: bannerOverlayStateLoadFailed } = useBannerOverlayGameStateQuery(
    bannerOverlayId,
    game2.id,
  );
  const updateBannerOverlayStyle = useUpdateBannerOverlayStyle();
  const [bannerOverlayMenuOpen, setBannerOverlayMenuOpen] = useState(false);
  const [bannerOverlayCopyStatus, setBannerOverlayCopyStatus] = useState("idle");
  const bannerOverlayCopyTimeoutRef = useRef(null);
  useEffect(() => {
    return () => {
      if (bannerOverlayCopyTimeoutRef.current) clearTimeout(bannerOverlayCopyTimeoutRef.current);
    };
  }, []);
  const bannerOverlayState = bannerOverlayStateData?.state ?? null;
  const localBannerOverlayState = useMemo(
    () =>
      buildBannerOverlayState({
        bannerOverlayId: bannerOverlayId ?? "local-preview",
        activeGameId: bannerOverlay?.bannerOverlay.activeGameId ?? null,
        gameId: game2.id,
        overlayEnabled: bannerOverlay?.bannerOverlay.enabled ?? true,
        gameEnabled: bannerOverlayState?.gameEnabled,
        style: bannerOverlayState?.style ?? bannerOverlay?.bannerOverlay.styleConfig ?? DEFAULT_BANNER_STYLE,
        settings: bannerOverlayState?.settings ?? null,
        mappings,
        commands,
        gifts: allGifts,
      }),
    [
      bannerOverlayId,
      bannerOverlay?.bannerOverlay.activeGameId,
      bannerOverlay?.bannerOverlay.enabled,
      bannerOverlay?.bannerOverlay.styleConfig,
      bannerOverlayState?.gameEnabled,
      bannerOverlayState?.settings,
      bannerOverlayState?.style,
      commands,
      game2.id,
      allGifts,
      mappings,
      locale,
    ],
  );
  const effectiveBannerOverlayState =
    bannerOverlayState && (bannerOverlayState.items.length > 0 || localBannerOverlayState.items.length === 0)
      ? bannerOverlayState
      : localBannerOverlayState;
  const bannerOverlayItems = effectiveBannerOverlayState.visibleItems;
  const bannerOverlayStyle = effectiveBannerOverlayState.style;
  const bannerOverlayPreviewItems =
    bannerOverlayStyle.layout === "carousel" ? bannerOverlayItems : (effectiveBannerOverlayState.scenes[0] ?? []);
  const bannerOverlayUrl = bannerOverlay?.obsUrl ?? null;
  const bannerOverlayUnavailable =
    (bannerOverlayLoadFailed || bannerOverlayStateLoadFailed || !bannerOverlay) &&
    effectiveBannerOverlayState.items.length === 0;
  const handleCycleBannerLayout = (delta) => {
    if (!bannerOverlayId || bannerOverlayUnavailable) return;
    const current2 = BANNER_LAYOUTS.includes(bannerOverlayStyle.layout) ? bannerOverlayStyle.layout : "boxes";
    const index = BANNER_LAYOUTS.indexOf(current2);
    const next = BANNER_LAYOUTS[(index + delta + BANNER_LAYOUTS.length) % BANNER_LAYOUTS.length];
    updateBannerOverlayStyle.mutate({
      bannerOverlayId,
      style: { ...bannerOverlayStyle, layout: next },
    });
  };
  const bannerLayout = bannerOverlayStyle.layout;
  const storedClassicStyle = bannerOverlay?.bannerOverlay.styleConfig ?? null;
  const v2Style = useMemo(
    () => bannerStyleV2Of(storedClassicStyle ?? bannerOverlayStyle),
    [storedClassicStyle, bannerOverlayStyle],
  );
  const v2PreviewItems = useMemo(() => {
    const shown = effectiveBannerOverlayState.enabled
      ? bannerItemsV2Of(effectiveBannerOverlayState, mappings).filter((card) => card.showOnBanner)
      : [];
    return v2Style.layout === "carousel" ? shown : shown.slice(0, bannerSceneSize(v2Style));
  }, [effectiveBannerOverlayState, mappings, v2Style]);
  const setV2Layout = (layout) => {
    if (!bannerOverlayId || bannerOverlayUnavailable || !storedClassicStyle || layout === v2Style.layout) return;
    updateBannerOverlayStyle.mutate({
      bannerOverlayId,
      style: withBannerStyleV2(storedClassicStyle, { ...v2Style, layout }),
    });
  };
  const handleCopyBannerOverlayUrl = async () => {
    if (bannerOverlayCopyTimeoutRef.current) clearTimeout(bannerOverlayCopyTimeoutRef.current);
    if (!bannerOverlayUrl) {
      setBannerOverlayCopyStatus("error");
      showActionError("Banner overlay URL is not available");
      bannerOverlayCopyTimeoutRef.current = setTimeout(() => {
        setBannerOverlayCopyStatus("idle");
        bannerOverlayCopyTimeoutRef.current = null;
      }, 1800);
      return;
    }
    try {
      if (bannerOverlayId) {
        const activeGameResult = await window.api.setBannerOverlayActiveGame({ bannerOverlayId, gameId: game2.id });
        if (!activeGameResult.ok) throw new Error(activeGameResult.message);
      }
      const result = await window.api.copyText(bannerOverlayUrl);
      if (!result.ok) throw new Error(result.message);
      setBannerOverlayCopyStatus("copied");
    } catch (err) {
      setBannerOverlayCopyStatus("error");
      showActionError(err instanceof Error ? err.message : "Failed to copy banner overlay URL");
    }
    bannerOverlayCopyTimeoutRef.current = setTimeout(() => {
      setBannerOverlayCopyStatus("idle");
      bannerOverlayCopyTimeoutRef.current = null;
    }, 1800);
  };
  return {
    bannerOverlayId,
    bannerOverlayMenuOpen,
    toggleBannerOverlayMenu: () => setBannerOverlayMenuOpen((open) => !open),
    bannerOverlayItems,
    bannerOverlayStyle,
    bannerOverlayPreviewItems,
    bannerOverlayUrl,
    bannerOverlayUnavailable,
    stylePending: updateBannerOverlayStyle.isPending,
    handleCycleBannerLayout,
    bannerLayout,
    /** The Quiet Launcher banner (`@shared/banner-v2`), for the Quiet game page only. */
    v2: { style: v2Style, previewItems: v2PreviewItems, layout: v2Style.layout, setLayout: setV2Layout },
    bannerOverlayCopyStatus,
    handleCopyBannerOverlayUrl,
    openBannerOverlayEditor: () => onOpenBannerOverlay(game2),
    /** The banner settings opened on one gift event's card (the Quiet Launcher's gift event window); null = none. */
    openBannerOverlayEditorAt: (cardId) => onOpenBannerOverlay(game2, cardId ?? undefined),
  };
}
