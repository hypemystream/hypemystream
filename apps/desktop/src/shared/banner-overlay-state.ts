import { BANNER_BACKGROUND_COLORS } from "./banner-overlay-types";
import { t, tCatalog, tGift } from "@hms/i18n";

export const DEFAULT_BANNER_STYLE = {
  layout: "carousel",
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
};

function chunkBannerItems(items2, size2) {
  const chunks = [];
  for (let i = 0; i < items2.length; i += size2) chunks.push(items2.slice(i, i + size2));
  return chunks.length > 0 ? chunks : [[]];
}
function parseKeyboardLabel(keyboardKeys) {
  if (!keyboardKeys) return null;
  try {
    const parsed = JSON.parse(keyboardKeys);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.map((key) => String(key).toUpperCase()).join(" + ");
  } catch {
    return t("Keyboard Event");
  }
}
function resolveDefaultEventLabel(mapping, commandName) {
  if (mapping.eventPool) return t("Random event");
  if (commandName?.trim()) return commandName.trim();
  const keyboard2 = parseKeyboardLabel(mapping.keyboardKeys);
  if (keyboard2) return keyboard2;
  return t("No event selected");
}
function applyOrder(items2, settings) {
  const order = settings?.mappingOrder ?? [];
  const byId = new Map(items2.map((item) => [item.id, item]));
  const ordered = [];
  for (const id of order) {
    const item = byId.get(id);
    if (item) {
      ordered.push(item);
      byId.delete(id);
    }
  }
  return [...ordered, ...byId.values()];
}
function isBannerSupportedMapping(mapping) {
  return (
    mapping.enabled && (mapping.trigger === "gift" || mapping.trigger === "follower" || mapping.trigger === "like")
  );
}

export function buildBannerOverlayState(input) {
  const style = input.style ?? DEFAULT_BANNER_STYLE;
  const settings = input.settings ?? null;
  const gameEnabled = input.gameEnabled ?? settings?.enabled ?? true;
  const overlayEnabled = input.overlayEnabled ?? true;
  const giftsById = new Map(input.gifts.map((gift2) => [gift2.id, gift2]));
  const commandsById = new Map(input.commands.map((command2) => [command2.id, command2]));
  const overrides = settings?.mappingOverrides ?? {};
  const cards = input.mappings.filter(isBannerSupportedMapping).map((mapping) => {
    const gift2 = mapping.trigger === "gift" && mapping.giftId ? giftsById.get(mapping.giftId) : null;
    const random = mapping.eventPool != null;
    const command2 = mapping.commandId && !random ? commandsById.get(mapping.commandId) : null;
    const defaultEventLabel = resolveDefaultEventLabel(
      mapping,
      command2 ? (command2.name ? tCatalog(command2.name) : command2.code) : null,
    );
    const override = overrides[mapping.id];
    const customLabel = override?.textOverride?.trim();
    const customImageUrl = override?.imageUrl ?? null;
    const triggerLabel =
      mapping.trigger === "gift"
        ? gift2
          ? tGift(gift2.name)
          : t("Gift")
        : mapping.trigger === "follower"
          ? t("Follower")
          : t("Likes");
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
      showOnBanner: override?.showOnBanner ?? true,
      showText: override?.showText ?? true,
    };
  });
  const items2 = applyOrder(cards, settings);
  const enabled = overlayEnabled && gameEnabled;
  const visibleItems = enabled ? items2.filter((item) => item.showOnBanner) : [];
  const sceneSize = style.layout === "scenes" ? style.sceneCardsPerScene : style.maxBoxesPerScene;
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
