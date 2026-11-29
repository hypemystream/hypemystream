import { sortPlatformMajor } from "./order";
import { DEFAULT_BANNER_LAYOUT, BANNER_BACKGROUND_COLORS, effectiveBannerLayout } from "./types";
import { translate, getLocale, translateCatalog, translateGift } from "@hms/i18n";

export const DEFAULT_BANNER_STYLE = {
  layout: DEFAULT_BANNER_LAYOUT,
  boxDesign: "boxes2",
  backgroundPreset: "streamGlow",
  backgroundColors: BANNER_BACKGROUND_COLORS.streamGlow,
  backgroundMotion: false,
  fontFamily: "Luckiest Guy",
  primaryColor: "#5865f2",
  secondaryColor: "#22d3ee",
  textColor: "#ffffff",
  textOutlineColor: "#050505",
  textOutlineWidth: 0.8,
  giftSize: 54,
  textSize: 22,
  boxGapX: 14,
  boxGapY: 21,
  maxBoxesPerScene: 10,
  sceneCardsPerScene: 5,
  sceneDuration: 7,
  carouselSpeed: 18,
  carouselGap: 28,
  carouselGiftSize: 96,
  carouselTextSize: 22,
  carouselTextCap: 180,
  showGiftName: false,
  showCoinValue: false,
  triggerEffect: "pulse",
  likePulse: false,
  verticalHeight: 520,
  verticalCardsPerSide: 5,
  verticalColumnWidth: 26,
  verticalGap: 8,
  verticalTransition: "none",
  verticalTransitionSpeed: "smooth",
  verticalLeftGiftX: 0,
  verticalLeftTextX: 0,
  verticalRightTextX: 0,
  verticalRightGiftX: 0,
  verticalLeftTextColor: null,
  verticalRightTextColor: null,
  verticalLeftOutlineColor: null,
  verticalRightOutlineColor: null,
};

export function normalizeBannerStyle(style) {
  const out = { ...DEFAULT_BANNER_STYLE };
  for (const [key, value] of Object.entries(style ?? {})) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

export function bannerStyleV2Of(classic) {
  const { v2, ...rest } = classic ?? {};
  const source = v2 && typeof v2 === "object" ? v2 : rest;
  const style = normalizeBannerStyle(source);
  return { ...style, layout: effectiveBannerLayout(style.layout) };
}

export function withBannerStyleV2(classic, v2) {
  return { ...classic, v2: { ...v2 } };
}

export function bannerItemsV2Of(state, mappings) {
  if (state.v2) return state.v2.items;
  const position = new Map(mappings.map((mapping, index) => [mapping.id, index]));
  const platformById = new Map(mappings.map((mapping) => [mapping.id, mapping.platform]));
  const byList = [...state.items].sort(
    (a, b) => (position.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (position.get(b.id) ?? Number.MAX_SAFE_INTEGER),
  );
  return sortPlatformMajor(byList, (card) => platformById.get(card.id)).map((card) => ({ ...card, giftCoins: null }));
}

export function bannerSceneSize(style) {
  const layout = effectiveBannerLayout(style.layout);
  if (layout === "vertical") return Math.max(1, style.verticalCardsPerSide) * 2;
  return style.sceneCardsPerScene;
}

function chunkBannerItems(items2, size2) {
  const chunks = [];
  for (let i = 0; i < items2.length; i += size2) chunks.push(items2.slice(i, i + size2));
  return chunks.length > 0 ? chunks : [[]];
}
function parseKeyboardLabel(keyboardKeys, locale) {
  if (!keyboardKeys) return null;
  try {
    const parsed = JSON.parse(keyboardKeys);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.map((key) => String(key).toUpperCase()).join(" + ");
  } catch {
    return translate(locale, "Keyboard Event");
  }
}
function resolveDefaultEventLabel(mapping, commandName, locale) {
  if (commandName?.trim()) return commandName.trim();
  const keyboard2 = parseKeyboardLabel(mapping.keyboardKeys, locale);
  if (keyboard2) return keyboard2;
  return translate(locale, "No event selected");
}
function isBannerSupportedMapping(mapping) {
  return (
    mapping.enabled && (mapping.trigger === "gift" || mapping.trigger === "follower" || mapping.trigger === "like")
  );
}
function buildBannerOverlayState(input) {
  const locale = input.locale ?? getLocale();
  const style = input.style ?? DEFAULT_BANNER_STYLE;
  const settings = input.settings ?? null;
  const gameEnabled = input.gameEnabled ?? settings?.enabled ?? true;
  const overlayEnabled = input.overlayEnabled ?? true;
  const giftsById = new Map(input.gifts.map((gift2) => [gift2.id, gift2]));
  const commandsById = new Map(input.commands.map((command2) => [command2.id, command2]));
  const overrides = settings?.mappingOverrides ?? {};
  const cards = input.mappings.filter(isBannerSupportedMapping).map((mapping) => {
    const gift2 = mapping.trigger === "gift" && mapping.giftId ? giftsById.get(mapping.giftId) : null;
    const command2 = mapping.commandId ? commandsById.get(mapping.commandId) : null;
    const defaultEventLabel = resolveDefaultEventLabel(
      mapping,
      command2 ? (command2.name ? translateCatalog(locale, command2.name) : command2.code) : null,
      locale,
    );
    const override = overrides[mapping.id];
    const customLabel = override?.textOverride?.trim();
    const customImageUrl = override?.imageUrl ?? null;
    const triggerLabel =
      mapping.trigger === "gift"
        ? gift2
          ? translateGift(locale, gift2.name)
          : translate(locale, "Gift")
        : mapping.trigger === "follower"
          ? translate(locale, "Follower")
          : translate(locale, "Likes");
    return {
      id: mapping.id,
      trigger: mapping.trigger,
      triggerLabel,
      eventLabel: customLabel || defaultEventLabel,
      defaultEventLabel,
      giftIconUrl: mapping.trigger === "gift" ? (gift2?.iconUrl ?? null) : null,
      // A user-uploaded image wins over the command's manifest art; its scale/offsets are
      // the override's own (tuned to the uploaded image), never the manifest-tuned ones.
      eventImageUrl: customImageUrl ?? command2?.bannerImageUrl ?? null,
      eventImageScale: customImageUrl ? (override?.imageScale ?? 1) : (command2?.bannerImageScale ?? 1),
      eventImageOffsetX: customImageUrl ? (override?.imageOffsetX ?? 0) : (command2?.bannerImageOffsetX ?? 0),
      eventImageOffsetY: customImageUrl ? (override?.imageOffsetY ?? 0) : (command2?.bannerImageOffsetY ?? 0),
      defaultEventImageUrl: command2?.bannerImageUrl ?? null,
      defaultEventImageScale: command2?.bannerImageScale ?? 1,
      defaultEventImageOffsetX: command2?.bannerImageOffsetX ?? 0,
      defaultEventImageOffsetY: command2?.bannerImageOffsetY ?? 0,
      likesRequired: mapping.trigger === "like" ? mapping.likesRequired : null,
      giftCoins: mapping.trigger === "gift" && gift2 ? gift2.coinValue : null,
      showOnBanner: override?.showOnBanner ?? true,
      showText: override?.showText ?? true,
    };
  });
  const platformById = new Map(input.mappings.map((mapping) => [mapping.id, mapping.platform]));
  const items2 = sortPlatformMajor(cards, (card) => platformById.get(card.id));
  const enabled = overlayEnabled && gameEnabled;
  const visibleItems = enabled ? items2.filter((item) => item.showOnBanner) : [];
  const sceneSize = bannerSceneSize(style);
  return {
    bannerOverlayId: input.bannerOverlayId,
    userId: input.userId ?? "local-preview",
    activeGameId: input.activeGameId ?? null,
    gameId: input.gameId,
    enabled,
    gameEnabled,
    style,
    settings,
    items: items2,
    visibleItems,
    scenes: chunkBannerItems(visibleItems, sceneSize),
  };
}
