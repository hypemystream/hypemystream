import { useMemo, useState, useRef, useDeferredValue, useCallback, useEffect } from "react";
import { LIVE_CAPABILITIES, isTriggerSupported } from "../../data/live";
import { useGifts } from "../../data/mappings";
import { useInfiniteList, useLoadMoreOnScroll } from "../../hooks/useInfiniteList";
import { GiftCard } from "./GiftCard";
import { TRIGGER_MAPPING_LIMITS, clampToLimit } from "@hms/api-contract";
import { useT, useTGift, useLocale } from "@hms/i18n/react";

const GIFT_PICKER_PAGE_SIZE = 60;
const TRIGGER_PICKER_ORDER = ["follower", "gift", "share", "like", "subscribe", "chat_command"];
const TRIGGER_LABELS = {
  follower: "Follower",
  gift: "Gift",
  share: "Share",
  like: "Like",
  chat_command: "Chat Command",
  subscribe: "Subscribe",
};
const TRIGGER_ICONS = {
  follower: "👥",
  gift: "🎁",
  share: "🔗",
  like: "❤️",
  chat_command: "💬",
  subscribe: "⭐",
};
const DEFAULT_LIKE_OPTIONS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 300];
const EMPTY_SET = new Set();

export function TriggerPicker({
  platform,
  value,
  onChange,
  isRoblox = false,
  usedGiftIds = EMPTY_SET,
  usedGiftLabel,
  likeOptions = DEFAULT_LIKE_OPTIONS,
  cooldowns = "mapping",
  resetKey = "",
}) {
  const t = useT();
  const caps = LIVE_CAPABILITIES[platform] ?? LIVE_CAPABILITIES.tiktok;
  const minLikes = isRoblox ? 45 : 15;
  const availableTriggers = useMemo(
    () => TRIGGER_PICKER_ORDER.filter((trig) => isTriggerSupported(trig, caps)),
    [caps],
  );
  const likeChoices = useMemo(() => {
    const set2 = new Set(likeOptions.filter((n) => n >= minLikes));
    if (value.likesRequired >= minLikes) set2.add(value.likesRequired);
    return [...set2].sort((a, b) => a - b);
  }, [likeOptions, minLikes, value.likesRequired]);
  const set = (patch) => onChange({ ...value, ...patch });
  return (
    <>
      <div className="mapping-modal-field">
        <label className="mapping-modal-label">
          {t("Trigger Type")}
          <select
            className="mapping-modal-select"
            value={value.trigger}
            onChange={(e) => {
              const trigger = e.target.value;
              const patch = { trigger, giftId: null };
              if (trigger === "like" && value.likesRequired < minLikes) patch.likesRequired = minLikes;
              set(patch);
            }}
          >
            {availableTriggers.map((trig) => (
              <option key={trig} value={trig}>
                {TRIGGER_ICONS[trig]} {t(TRIGGER_LABELS[trig])}
              </option>
            ))}
          </select>
        </label>
      </div>
      {value.trigger === "like" && (
        <div className="mapping-modal-field">
          <label className="mapping-modal-label">
            {t("Likes Required")}
            <select
              className="mapping-modal-select"
              value={value.likesRequired}
              onChange={(e) => set({ likesRequired: Number.parseInt(e.target.value, 10) })}
            >
              {likeChoices.map((n) => (
                <option key={n} value={n}>
                  {t("{count} likes", { count: n })}
                </option>
              ))}
            </select>
          </label>
          {caps.perViewerLikes && (
            <p className="cmd-extra-hint">
              {t("How many likes a user must send before the action triggers (TikTok sends likes in batches of 15)")}
            </p>
          )}
        </div>
      )}
      {value.trigger === "share" && cooldowns === "mapping" && (
        <div className="mapping-toggle-setting">
          <div className="mapping-toggle-setting-header">
            <div className="mapping-toggle-setting-copy">
              <span className="mapping-toggle-setting-title">{t("Per-user share cooldown")}</span>
              <p className="cmd-extra-hint">
                {t("How long each viewer must wait before their shares trigger this mapping again.")}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              className={`toggle ${value.userCooldownMs > 0 ? "toggle--on" : "toggle--off"}`}
              aria-checked={value.userCooldownMs > 0}
              aria-label={t("Per-user share cooldown")}
              onClick={() => set({ userCooldownMs: value.userCooldownMs > 0 ? 0 : 10000 })}
            >
              <span className="toggle-knob" style={{ left: value.userCooldownMs > 0 ? 20 : 2 }} />
            </button>
          </div>
          {value.userCooldownMs > 0 && (
            <label className="mapping-share-cooldown-duration">
              {t("User cooldown (seconds)")}
              <input
                type="number"
                min={1}
                max={TRIGGER_MAPPING_LIMITS.userCooldownMs.max / 1000}
                className="mapping-modal-select"
                value={Math.round(value.userCooldownMs / 1000)}
                onChange={(e) =>
                  set({
                    userCooldownMs: clampToLimit(
                      Number.parseInt(e.target.value, 10) * 1000,
                      { min: 1000, max: TRIGGER_MAPPING_LIMITS.userCooldownMs.max },
                      1000,
                    ),
                  })
                }
              />
            </label>
          )}
        </div>
      )}
      {value.trigger === "chat_command" && (
        <>
          <div className="mapping-modal-field">
            <label className="mapping-modal-label">
              {t("Command text")}
              <input
                type="text"
                className="mapping-modal-select"
                value={value.chatCommand}
                maxLength={50}
                onChange={(e) => set({ chatCommand: e.target.value })}
                placeholder="!jump"
              />
            </label>
            <p className="cmd-extra-hint">
              {t("The exact text a chatter must type to fire this. Case-insensitive, leading/trailing spaces ignored.")}
            </p>
          </div>
          {cooldowns === "mapping" && (
            <div className="mapping-chat-cooldowns">
              <div className="mapping-modal-field">
                <label className="mapping-modal-label">
                  {t("Cooldown (seconds)")}
                  <input
                    type="number"
                    min={0}
                    max={TRIGGER_MAPPING_LIMITS.cooldownMs.max / 1000}
                    className="mapping-modal-select"
                    value={Math.round(value.cooldownMs / 1000)}
                    onChange={(e) =>
                      set({
                        cooldownMs: clampToLimit(
                          Number.parseInt(e.target.value, 10) * 1000,
                          TRIGGER_MAPPING_LIMITS.cooldownMs,
                        ),
                      })
                    }
                  />
                </label>
                <p className="cmd-extra-hint">
                  {t(
                    "After anyone fires this command, nobody can fire it again until N seconds pass. 0 = no cooldown.",
                  )}
                </p>
              </div>
              <div className="mapping-modal-field">
                <label className="mapping-modal-label">
                  {t("User cooldown (seconds)")}
                  <input
                    type="number"
                    min={0}
                    max={TRIGGER_MAPPING_LIMITS.userCooldownMs.max / 1000}
                    className="mapping-modal-select"
                    value={Math.round(value.userCooldownMs / 1000)}
                    onChange={(e) =>
                      set({
                        userCooldownMs: clampToLimit(
                          Number.parseInt(e.target.value, 10) * 1000,
                          TRIGGER_MAPPING_LIMITS.userCooldownMs,
                        ),
                      })
                    }
                  />
                </label>
                <p className="cmd-extra-hint">
                  {t("How long the same chatter must wait before firing this command again. 0 = no per-user cooldown.")}
                </p>
              </div>
            </div>
          )}
          <div className="mapping-toggle-setting">
            <div className="mapping-toggle-setting-header">
              <div className="mapping-toggle-setting-copy">
                <span className="mapping-toggle-setting-title">
                  {platform === "youtube" ? t("Members only") : t("Super fans only")}
                </span>
                <p className="cmd-extra-hint">
                  {platform === "youtube"
                    ? t("When enabled, only channel members can trigger this command.")
                    : t("When enabled, only TikTok subscribers (super fans) can trigger this command.")}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                className={`toggle ${value.subscribersOnly ? "toggle--on" : "toggle--off"}`}
                aria-checked={value.subscribersOnly}
                aria-label={platform === "youtube" ? t("Members only") : t("Super fans only")}
                onClick={() => set({ subscribersOnly: !value.subscribersOnly })}
              >
                <span className="toggle-knob" style={{ left: value.subscribersOnly ? 20 : 2 }} />
              </button>
            </div>
          </div>
        </>
      )}
      {value.trigger === "gift" && (
        <GiftGrid
          platform={platform}
          giftId={value.giftId}
          onSelect={(giftId) => set({ giftId })}
          usedGiftIds={usedGiftIds}
          usedGiftLabel={usedGiftLabel}
          resetKey={resetKey}
        />
      )}
    </>
  );
}

function GiftGrid({ platform, giftId, onSelect, usedGiftIds, usedGiftLabel, resetKey }) {
  const t = useT();
  const tGift = useTGift();
  const locale = useLocale();
  const coinFormat = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const { data: gifts } = useGifts(platform);
  const [giftSearch, setGiftSearch] = useState("");
  const lastScrolledGiftId = useRef(null);
  const giftGridRef = useRef(null);
  const giftSearchKeys = useMemo(
    () => new Map(gifts.map((g) => [g.id, [g.name.toLowerCase(), tGift(g.name).toLowerCase()]])),
    [gifts, tGift, locale],
  );
  const deferredGiftSearch = useDeferredValue(giftSearch);
  const filteredGifts = useMemo(() => {
    const q = deferredGiftSearch.toLowerCase();
    return gifts
      .filter((g) => {
        if ((g.platform ?? "tiktok") !== platform || !(g.isActive || g.id === giftId)) return false;
        const keys = giftSearchKeys.get(g.id);
        return !keys || keys[0].includes(q) || keys[1].includes(q);
      })
      .sort((a, b) => a.coinValue - b.coinValue);
  }, [gifts, deferredGiftSearch, platform, giftId, giftSearchKeys]);
  const selectedGiftIndex = giftId ? filteredGifts.findIndex((g) => g.id === giftId) : -1;
  const {
    visible: visibleGifts,
    hasMore,
    loadMore,
  } = useInfiniteList(filteredGifts, {
    pageSize: GIFT_PICKER_PAGE_SIZE,
    resetKey: `${resetKey}|${platform}|${deferredGiftSearch}`,
    mustIncludeIndex: selectedGiftIndex,
  });
  const attachGiftGrid = useLoadMoreOnScroll({
    rootRef: giftGridRef,
    itemSelector: ".gift-card",
    hasMore,
    renderedCount: visibleGifts.length,
    onLoadMore: loadMore,
  });
  const handleGiftSelect = useCallback((id, selected) => onSelect(selected ? null : id), [onSelect]);
  useEffect(() => {
    if (!giftId || lastScrolledGiftId.current === giftId) return;
    const frame = requestAnimationFrame(() => {
      const cards = giftGridRef.current?.querySelectorAll("[data-gift-id]") ?? [];
      for (const card of cards) {
        if (card.dataset.giftId !== giftId) continue;
        card.scrollIntoView?.({ block: "nearest" });
        lastScrolledGiftId.current = giftId;
        break;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [giftId, visibleGifts]);
  return (
    <div className="mapping-modal-field mapping-modal-gift-field">
      <label className="mapping-modal-label">
        {t("Gift")}
        <input
          type="text"
          className="mapping-modal-search"
          placeholder={t("Search gifts…")}
          value={giftSearch}
          onChange={(e) => setGiftSearch(e.target.value)}
        />
      </label>
      <div className="gift-picker">
        <button
          type="button"
          className={`gift-picker-any${!giftId ? " gift-picker-any--selected" : ""}`}
          onClick={() => onSelect(null)}
        >
          <span className="gift-picker-any-icon">🎁</span>
          <div className="gift-picker-any-text">
            <span className="gift-picker-any-name">{t("Any Gift")}</span>
            <span className="gift-picker-any-sub">{t("Trigger on any gift received")}</span>
          </div>
          {!giftId && <span className="gift-picker-check">✓</span>}
        </button>
        <div className="gift-picker-divider" />
        <div className="gift-picker-grid" ref={attachGiftGrid}>
          {visibleGifts.map((g) => (
            <GiftCard
              key={g.id}
              gift={g}
              selected={giftId === g.id}
              used={usedGiftIds.has(g.id)}
              usedLabel={usedGiftLabel}
              youtube={platform === "youtube"}
              coinFormat={coinFormat}
              onSelect={handleGiftSelect}
            />
          ))}
          {filteredGifts.length === 0 && <div className="gift-picker-empty">{t("No gifts match your search.")}</div>}
        </div>
      </div>
    </div>
  );
}
