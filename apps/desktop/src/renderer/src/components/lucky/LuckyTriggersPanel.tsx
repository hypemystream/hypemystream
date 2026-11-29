import { useMemo, useState, Suspense } from "react";
import { LIVE_CAPABILITIES } from "../../data/live";
import {
  useLuckyTriggers,
  useLuckyTriggersQuery,
  useUpdateLuckyTrigger,
  useDeleteLuckyTrigger,
  useCreateLuckyTrigger,
} from "../../data/lucky";
import { useGifts, useTriggerMappings } from "../../data/mappings";
import { TRIGGER_ICONS } from "../game-page/triggerMeta";
import { QuietConfirm } from "../launcher/popups/QuietConfirm";
import { TriggerPicker } from "../triggers/TriggerPicker";
import { LuckyModalFrame, LuckyModalError, LuckyModalButton } from "./LuckyModalFrame";
import { LuckyNumberInput } from "./LuckyNumberInput";
import { activePlatformTriggers } from "./readiness";
import { useT, useTGift } from "@hms/i18n/react";
import { LUCKY_TRIGGER_BOUNDS, LUCKY_MAX_TRIGGERS_PER_WIDGET, LUCKY_TRIGGER_TYPE_DEFAULTS } from "@hms/lucky";

const TB = LUCKY_TRIGGER_BOUNDS;
const LUCKY_LIKE_OPTIONS = [15, 30, 45, 60, 75, 90, 100, 150, 200, 300, 500, 1000];
const VALUE_UNITS = {
  tiktok: "coins",
  youtube: "Jewels",
  twitch: "Bits",
  kick: "Kicks",
};
const MIN_VALUE_HINTS = {
  tiktok: "Smaller gifts don't count. 0 counts every gift.",
  youtube: "Only Jewel gifts are compared. Super Chats, Super Stickers and gifted memberships always count.",
  twitch: "Only Bits are compared. Gifted subs always count.",
  kick: "Only Kicks are compared. Gifted subs always count.",
};
const MIN_VALUE_EXEMPT = {
  tiktok: null,
  youtube: "Super Chats and memberships always count",
  twitch: "Gifted subs always count",
  kick: "Gifted subs always count",
};
const KIND_NAMES = { wheel: "Lucky Wheel", cards: "Lucky Cards" };
function sameEvent(a, b) {
  if (a.trigger !== b.trigger) return false;
  if (a.trigger === "gift") return a.giftId === b.giftId || a.giftId === null || b.giftId === null;
  if (a.trigger === "chat_command") {
    return (a.chatCommand ?? "").trim().toLowerCase() === (b.chatCommand ?? "").trim().toLowerCase();
  }
  return true;
}
function sameBinding(a, b) {
  if (a.trigger !== b.trigger) return false;
  if (a.trigger === "gift") return a.giftId === b.giftId;
  if (a.trigger === "chat_command") {
    return (a.chatCommand ?? "").trim().toLowerCase() === (b.chatCommand ?? "").trim().toLowerCase();
  }
  return true;
}

export function LuckyTriggersPanel({ kind, platform, gameId, gameName }) {
  const t = useT();
  const tGift = useTGift();
  const { data: allTriggers } = useLuckyTriggers(kind);
  const otherKind = kind === "wheel" ? "cards" : "wheel";
  const { data: otherTriggers } = useLuckyTriggersQuery(otherKind, true);
  const { data: gifts } = useGifts(platform);
  const giftById = useMemo(() => new Map(gifts.map((gift) => [gift.id, gift])), [gifts]);
  const update = useUpdateLuckyTrigger();
  const remove = useDeleteLuckyTrigger();
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const triggers = activePlatformTriggers(allTriggers, platform);
  const otherActive = activePlatformTriggers(otherTriggers, platform).filter((trigger) => trigger.enabled);
  const atLimit = allTriggers.length >= LUCKY_MAX_TRIGGERS_PER_WIDGET;
  const describe = (trigger) => {
    switch (trigger.trigger) {
      case "gift": {
        if (!trigger.giftId) return t("Any Gift");
        const gift = giftById.get(trigger.giftId);
        return gift ? tGift(gift.name) : t("Gift");
      }
      case "follower":
        return t("New follower");
      case "share":
        return t("Stream share");
      case "like":
        return t("Every {count} likes", { count: trigger.likesRequired });
      case "subscribe":
        return t("Subscribe");
      case "chat_command":
        return t("Chat: {command}", { command: trigger.chatCommand ?? "" });
    }
  };
  const meta = (trigger) => {
    const parts = [];
    if (trigger.trigger === "gift") {
      parts.push(
        trigger.unitsPerPlay > 1
          ? t("One play every {count} gifts", { count: trigger.unitsPerPlay })
          : t("One play per gift"),
      );
      if (!trigger.giftId && trigger.minUnitValue > 0) {
        parts.push(t("Worth {value} {unit} or more", { value: trigger.minUnitValue, unit: t(VALUE_UNITS[platform]) }));
        const exempt = MIN_VALUE_EXEMPT[platform];
        if (exempt) parts.push(t(exempt));
      }
    }
    if (trigger.cooldownMs > 0) parts.push(t("{seconds}s cooldown", { seconds: trigger.cooldownMs / 1000 }));
    if (trigger.userCooldownMs > 0) {
      parts.push(t("{seconds}s per viewer", { seconds: trigger.userCooldownMs / 1000 }));
    }
    if (trigger.trigger === "chat_command" && trigger.subscribersOnly) {
      parts.push(platform === "youtube" ? t("Members only") : t("Super fans only"));
    }
    return parts;
  };
  const enabled = triggers.filter((trigger) => trigger.enabled);
  const redundantIds = new Set(
    enabled.filter((a) => enabled.some((b) => b.id !== a.id && sameEvent(a, b))).map((trigger) => trigger.id),
  );
  return (
    <div className="lucky-triggers">
      <div className="lucky-triggers__head">
        <p className="lucky-field__hint">
          {t("Triggers follow whichever game you're live on. Each event plays once per kind.")}
        </p>
        <button
          type="button"
          className="btn btn--primary btn--small"
          onClick={() => setEditing({ mode: "new" })}
          disabled={atLimit}
        >
          {t("Add trigger")}
        </button>
      </div>
      {redundantIds.size > 0 && (
        <p className="lucky-callout lucky-callout--warn">
          {t("Some triggers answer the same event. Only the most specific one counts: a gift beats Any Gift.")}
        </p>
      )}
      {triggers.length === 0 ? (
        <div className="lucky-empty lucky-empty--compact">
          <p className="lucky-empty__title">{t("No triggers yet")}</p>
          <p className="lucky-empty__text">
            {kind === "wheel"
              ? t("Add a gift, follow, share, likes, subscribe or chat command trigger to spin the wheel.")
              : t("Add a gift, follow, share, likes, subscribe or chat command trigger to draw a card.")}
          </p>
        </div>
      ) : (
        <div className="lucky-trigger-list">
          {triggers.map((trigger) => {
            const name = describe(trigger);
            const gift = trigger.trigger === "gift" && trigger.giftId ? giftById.get(trigger.giftId) : null;
            const bothKinds = trigger.enabled && otherActive.some((other) => sameBinding(trigger, other));
            const parts = meta(trigger);
            return (
              <div key={trigger.id} className={`lucky-trigger${trigger.enabled ? "" : " lucky-trigger--off"}`}>
                <span className="lucky-trigger__icon" aria-hidden="true">
                  {gift?.iconUrl ? <img src={gift.iconUrl} alt="" /> : TRIGGER_ICONS[trigger.trigger]}
                </span>
                <div className="lucky-trigger__info">
                  <span className="lucky-trigger__name" title={name}>
                    {name}
                  </span>
                  {parts.length > 0 && <span className="lucky-trigger__meta">{parts.join(" · ")}</span>}
                  {redundantIds.has(trigger.id) && (
                    <span className="lucky-trigger__warn">{t("Overlaps another trigger")}</span>
                  )}
                  {bothKinds && (
                    <span className="lucky-trigger__warn">
                      {t("Also plays {kind}", { kind: t(KIND_NAMES[otherKind]) })}
                    </span>
                  )}
                  {gameId && trigger.trigger === "gift" && trigger.giftId && trigger.enabled && (
                    <Suspense fallback={null}>
                      <AlsoMappedHint gameId={gameId} gameName={gameName} giftId={trigger.giftId} />
                    </Suspense>
                  )}
                </div>
                <div className="lucky-trigger__actions">
                  <button
                    type="button"
                    className="mapping-icon-btn"
                    onClick={() => setEditing({ mode: "edit", trigger })}
                    title={t("Edit")}
                    aria-label={t("Edit {name}", { name })}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 14 14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M10 1.5l2.5 2.5L4.5 12H2v-2.5L10 1.5z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="mapping-icon-btn mapping-icon-btn--danger"
                    onClick={() => setConfirmDelete(trigger)}
                    title={t("Delete")}
                    aria-label={t("Delete {name}", { name })}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 14 14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M2 3.5h10M5 3.5V2.5a1 1 0 011-1h2a1 1 0 011 1v1M11 3.5l-.5 8a1 1 0 01-1 1h-5a1 1 0 01-1-1L3 3.5" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={`toggle lucky-toggle-sm ${trigger.enabled ? "toggle--on" : "toggle--off"}`}
                    onClick={() => update.mutate({ kind, triggerId: trigger.id, patch: { enabled: !trigger.enabled } })}
                    aria-label={trigger.enabled ? t("Disable {name}", { name }) : t("Enable {name}", { name })}
                  >
                    <span className="toggle-knob" style={{ left: trigger.enabled ? 16 : 2 }} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {editing && (
        <LuckyTriggerModal
          kind={kind}
          platform={platform}
          state={editing}
          usedGiftIds={
            new Set(
              triggers
                .filter(
                  (tr) =>
                    tr.trigger === "gift" && tr.giftId && (editing.mode === "new" || tr.id !== editing.trigger.id),
                )
                .map((tr) => tr.giftId),
            )
          }
          otherKindTriggers={otherActive}
          otherKindName={t(KIND_NAMES[otherKind])}
          onClose={() => setEditing(null)}
        />
      )}
      {confirmDelete && (
        <ConfirmDeleteTrigger
          name={describe(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            remove.mutate({ kind, triggerId: confirmDelete.id });
            setConfirmDelete(null);
          }}
        />
      )}
    </div>
  );
}

function ConfirmDeleteTrigger({ name, onCancel, onConfirm }) {
  const t = useT();
  {
    return (
      <QuietConfirm
        icon="trash"
        tone="danger"
        danger
        title={t("Delete trigger?")}
        confirmLabel={t("Delete")}
        onConfirm={onConfirm}
        onCancel={onCancel}
      >
        <p className="lkq-confirm-name">{name}</p>
      </QuietConfirm>
    );
  }
}
function AlsoMappedHint({ gameId, gameName, giftId }) {
  const t = useT();
  const { data: mappings } = useTriggerMappings(gameId);
  const mapped = mappings.some((mapping) => mapping.trigger === "gift" && mapping.giftId === giftId && mapping.enabled);
  if (!mapped) return null;
  return <span className="lucky-trigger__hint">{t("Also mapped on {game}: both fire", { game: gameName })}</span>;
}
function initialPicker(state) {
  if (state.mode === "edit") {
    const tr = state.trigger;
    return {
      trigger: tr.trigger,
      giftId: tr.giftId,
      likesRequired: tr.likesRequired,
      chatCommand: tr.chatCommand ?? "",
      subscribersOnly: tr.subscribersOnly,
      cooldownMs: tr.cooldownMs,
      userCooldownMs: tr.userCooldownMs,
    };
  }
  return {
    trigger: "gift",
    giftId: null,
    likesRequired: TB.likesRequired.default,
    chatCommand: "",
    subscribersOnly: false,
    cooldownMs: LUCKY_TRIGGER_TYPE_DEFAULTS.gift.cooldownMs,
    userCooldownMs: LUCKY_TRIGGER_TYPE_DEFAULTS.gift.userCooldownMs,
  };
}
function SecondsInput({ id, valueMs, maxMs, onChange }) {
  return (
    <LuckyNumberInput
      id={id}
      className="lucky-weight-input lucky-weight-input--wide"
      min={0}
      max={Math.floor(maxMs / 1000)}
      value={Math.round(valueMs / 1000)}
      onChange={(seconds) => onChange(Math.min(maxMs, seconds * 1000))}
    />
  );
}
function LuckyTriggerModal({ kind, platform, state, usedGiftIds, otherKindTriggers, otherKindName, onClose }) {
  const t = useT();
  const create = useCreateLuckyTrigger();
  const update = useUpdateLuckyTrigger();
  const original = state.mode === "edit" ? state.trigger : null;
  const [picker, setPicker] = useState(() => initialPicker(state));
  const [unitsPerPlay, setUnitsPerPlay] = useState(original?.unitsPerPlay ?? TB.unitsPerPlay.default);
  const [minUnitValue, setMinUnitValue] = useState(original?.minUnitValue ?? TB.minUnitValue.default);
  const [error, setError] = useState(null);
  const saving = create.isPending || update.isPending;
  const unit = t(VALUE_UNITS[platform]);
  const caps = LIVE_CAPABILITIES[platform] ?? LIVE_CAPABILITIES.tiktok;
  const changePicker = (next) => {
    if (next.trigger !== picker.trigger) {
      const defaults = LUCKY_TRIGGER_TYPE_DEFAULTS[next.trigger];
      setPicker({ ...next, cooldownMs: defaults.cooldownMs, userCooldownMs: defaults.userCooldownMs });
    } else {
      setPicker(next);
    }
    setError(null);
  };
  const draftTrigger = {
    ...(original ?? {}),
    trigger: picker.trigger,
    giftId: picker.trigger === "gift" ? picker.giftId : null,
    chatCommand: picker.trigger === "chat_command" ? picker.chatCommand : null,
  };
  const bothKinds = otherKindTriggers.some((other) => sameBinding(draftTrigger, other));
  const save = async () => {
    const chatCommand = picker.chatCommand.trim();
    if (picker.trigger === "chat_command" && !chatCommand) {
      setError(t("Please enter a chat command (e.g. !jump)."));
      return;
    }
    const fields = {
      platform,
      trigger: picker.trigger,
      unitsPerPlay: Math.max(TB.unitsPerPlay.min, Math.min(TB.unitsPerPlay.max, Math.round(unitsPerPlay) || 1)),
      minUnitValue: Math.max(TB.minUnitValue.min, Math.min(TB.minUnitValue.max, minUnitValue || 0)),
      likesRequired: Math.max(TB.likesRequired.min, Math.min(TB.likesRequired.max, picker.likesRequired)),
      chatCommand: picker.trigger === "chat_command" ? chatCommand : null,
      cooldownMs: picker.cooldownMs,
      userCooldownMs: picker.userCooldownMs,
      subscribersOnly: picker.trigger === "chat_command" ? picker.subscribersOnly : false,
    };
    try {
      if (original) {
        const giftChanged =
          picker.trigger === "gift" && (original.trigger !== "gift" || picker.giftId !== original.giftId);
        await update.mutateAsync({
          kind,
          triggerId: original.id,
          patch: giftChanged ? { ...fields, giftId: picker.giftId } : fields,
        });
      } else {
        const input = {
          ...fields,
          platform,
          trigger: picker.trigger,
          giftId: picker.trigger === "gift" ? picker.giftId : null,
        };
        await create.mutateAsync({ kind, trigger: input });
      }
      onClose();
    } catch {}
  };
  return (
    <LuckyModalFrame
      title={original ? t("Edit trigger") : t("Add trigger")}
      legacyClassName={`mapping-modal lucky-modal lucky-modal--wide${picker.trigger === "gift" ? " mapping-modal--gift-picker" : ""}`}
      size="l"
      icon="bolt"
      sheetClassName="lkq-sheet--trigger"
      onClose={onClose}
      footer={
        <>
          {error && <LuckyModalError>{error}</LuckyModalError>}
          <LuckyModalButton variant="cancel" onClick={onClose}>
            {t("Cancel")}
          </LuckyModalButton>
          <LuckyModalButton variant="save" onClick={() => void save()} disabled={saving}>
            {saving ? t("Saving…") : t("Save")}
          </LuckyModalButton>
        </>
      }
    >
      <div className="mapping-modal-body mapping-modal-body--columns">
        <div className="mapping-modal-column lucky-trigger-picker-col">
          <Suspense fallback={<div className="lucky-empty-note">{t("Loading…")}</div>}>
            <TriggerPicker
              platform={platform}
              value={picker}
              onChange={changePicker}
              usedGiftIds={usedGiftIds}
              usedGiftLabel={t("Already a trigger")}
              likeOptions={LUCKY_LIKE_OPTIONS}
              cooldowns="none"
              resetKey={original?.id ?? "new"}
            />
          </Suspense>
        </div>
        <div className="mapping-modal-column lucky-modal-side">
          <span className="mapping-modal-column-title">{t("Play settings")}</span>
          {picker.trigger === "gift" && (
            <div className="lucky-field">
              <label className="lucky-field__label" htmlFor="lucky-units">
                {t("Gifts per play")}
              </label>
              <LuckyNumberInput
                id="lucky-units"
                className="lucky-weight-input lucky-weight-input--wide"
                min={TB.unitsPerPlay.min}
                max={TB.unitsPerPlay.max}
                value={unitsPerPlay}
                onChange={setUnitsPerPlay}
              />
              <p className="lucky-field__hint">
                {t("1 means every gift plays once, so a 10x combo plays 10 times in turn.")}
              </p>
            </div>
          )}
          {picker.trigger === "gift" && !picker.giftId && caps.gifts && (
            <div className="lucky-field">
              <label className="lucky-field__label" htmlFor="lucky-min-value">
                {t("Minimum gift value ({unit})", { unit })}
              </label>
              <LuckyNumberInput
                id="lucky-min-value"
                className="lucky-weight-input lucky-weight-input--wide"
                min={TB.minUnitValue.min}
                max={TB.minUnitValue.max}
                integer={false}
                value={minUnitValue}
                onChange={setMinUnitValue}
              />
              <p className="lucky-field__hint">{t(MIN_VALUE_HINTS[platform] ?? MIN_VALUE_HINTS.tiktok)}</p>
            </div>
          )}
          <div className="lucky-field">
            <label className="lucky-field__label" htmlFor="lucky-cooldown">
              {t("Cooldown (seconds)")}
            </label>
            <SecondsInput
              id="lucky-cooldown"
              valueMs={picker.cooldownMs}
              maxMs={TB.cooldownMs.max}
              onChange={(cooldownMs) => setPicker({ ...picker, cooldownMs })}
            />
            <p className="lucky-field__hint">
              {t("After a play from this trigger, nobody can start another until it passes.")}
            </p>
          </div>
          <div className="lucky-field">
            <label className="lucky-field__label" htmlFor="lucky-user-cooldown">
              {t("Per-viewer cooldown (seconds)")}
            </label>
            <SecondsInput
              id="lucky-user-cooldown"
              valueMs={picker.userCooldownMs}
              maxMs={TB.userCooldownMs.max}
              onChange={(userCooldownMs) => setPicker({ ...picker, userCooldownMs })}
            />
            <p className="lucky-field__hint">{t("How long the same viewer waits before their next play.")}</p>
          </div>
          {bothKinds && (
            <p className="lucky-callout lucky-callout--warn">
              {t("{kind} uses this trigger too: one event plays both.", { kind: otherKindName })}
            </p>
          )}
          {picker.trigger === "gift" && picker.giftId && usedGiftIds.has(picker.giftId) && (
            <p className="lucky-callout lucky-callout--warn">{t("This gift already has a trigger here.")}</p>
          )}
        </div>
      </div>
    </LuckyModalFrame>
  );
}
