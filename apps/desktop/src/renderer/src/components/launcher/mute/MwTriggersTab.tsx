import { useState, useId, useRef, useMemo, Suspense } from "react";
import { LIVE_CAPABILITIES, isTriggerSupported } from "../../../data/live";
import { giftOpts } from "../../../data/mappings";
import { TriggerPicker } from "../../triggers/TriggerPicker";
import { QuietConfirm } from "../popups/QuietConfirm";
import { QuietSheet, SheetHeader, SheetBadge, SheetBody, Spinner, SheetFooter } from "../popups/QuietSheet";
import { MwIcon } from "./MwIcons";
import { platformTriggers, newId } from "./mute-model";
import { MUTE_WHEEL_LIMITS } from "@hms/api-contract";
import { tCount } from "@hms/i18n";
import { useT, useTGift } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

const ACTION_NAMES = {
  mute: "Mute spin",
  demute: "Demute spin",
  unmute: "Full unmute",
};
const ACTION_NOTES = {
  mute: "Spins the mute wheel and adds the result to your timer.",
  demute: "Spins the demute wheel and takes the result off your timer.",
  unmute: "Clears whatever is left of your timer. No spin.",
};
const TYPE_ICON = {
  gift: "gift",
  like: "heart",
  follower: "user",
  share: "share",
  subscribe: "star",
  chat_command: "chat",
};
function valueUnitLabel(unit) {
  switch (unit) {
    case "jewels":
      return "Jewels";
    case "bits":
      return "Bits";
    case "kicks":
      return "Kicks";
    case "currency":
      return "Tips";
    default:
      return "Diamonds";
  }
}

export function MwTriggersTab({ config, platform, platformName, onEdit, disabled, initialSheet = null }) {
  const t = useT();
  const [sheet, setSheet] = useState(initialSheet);
  const [confirm, setConfirm] = useState(null);
  const shown = platformTriggers(config.triggers, platform);
  const all = config.triggers;
  const full = all.length >= MUTE_WHEEL_LIMITS.triggers;
  const editing = sheet && sheet !== "new" ? (all.find((tr) => tr.id === sheet) ?? null) : null;
  const save = (trigger) => {
    const exists = all.some((tr) => tr.id === trigger.id);
    onEdit({ triggers: exists ? all.map((tr) => (tr.id === trigger.id ? trigger : tr)) : [...all, trigger] });
    setSheet(null);
  };
  const remove = (id) => onEdit({ triggers: all.filter((tr) => tr.id !== id) });
  return (
    <fieldset className="qmu-tabbody" disabled={disabled}>
      <div className="qmu-sec">
        <div className="qmu-sec-h">
          <h3>{t("Triggers on {platform}", { platform: platformName })}</h3>
          <span className="qmu-count ql-num">{shown.length}</span>
          <span className="qmu-sec-sp" />
          <button
            type="button"
            className="qmu-btn qmu-btn--pri qmu-btn--sm"
            disabled={full}
            title={full ? t("You've reached the trigger limit.") : undefined}
            onClick={() => setSheet("new")}
          >
            <MwIcon name="plus" />
            {t("Add trigger")}
          </button>
        </div>
        <p className="qmu-lede">
          {t("Pick what your viewers do to spin a wheel: a gift, likes, a follow, a share or a chat command.")}
        </p>
        {shown.length === 0 ? (
          <div className="qmu-empty">
            <span className="qmu-empty-ic" aria-hidden="true">
              <MwIcon name="gift" />
            </span>
            <strong>{t("No triggers yet")}</strong>
            <span>{t("Until you add one, only the Test buttons spin the wheel.")}</span>
          </div>
        ) : (
          <ul className="qmu-trigs">
            {shown.map((trigger) => (
              <TriggerRow
                key={trigger.id}
                trigger={trigger}
                platform={platform}
                onToggle={() =>
                  onEdit({ triggers: all.map((tr) => (tr.id === trigger.id ? { ...tr, enabled: !tr.enabled } : tr)) })
                }
                onEditClick={() => setSheet(trigger.id)}
                onDelete={() => setConfirm(trigger)}
              />
            ))}
          </ul>
        )}
        {all.length > shown.length && (
          <p className="qmu-hint">
            {tCount(
              all.length - shown.length,
              "{count} trigger for another platform is kept for when you stream there.",
              "{count} triggers for other platforms are kept for when you stream there.",
            )}
          </p>
        )}
      </div>
      {sheet && (
        <TriggerSheet
          original={editing}
          platform={platform}
          usedGiftIds={new Set(shown.filter((tr) => tr.giftId && tr.id !== editing?.id).map((tr) => tr.giftId))}
          onSave={save}
          onDelete={
            editing
              ? () => {
                  setSheet(null);
                  setConfirm(editing);
                }
              : undefined
          }
          onClose={() => setSheet(null)}
        />
      )}
      {confirm && (
        <QuietConfirm
          icon="trash"
          tone="danger"
          danger
          title={t("Delete this trigger?")}
          lede={t("Viewers can't spin the wheel this way any more.")}
          confirmLabel={t("Delete")}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            remove(confirm.id);
            setConfirm(null);
          }}
        />
      )}
    </fieldset>
  );
}

function useTriggerLabel(platform) {
  const t = useT();
  const tGift = useTGift();
  const { data: gifts } = useQuery(giftOpts.list(platform));
  const unit = t(valueUnitLabel(LIVE_CAPABILITIES[platform].giftValueUnit));
  return (trigger) => {
    switch (trigger.trigger) {
      case "gift": {
        if (!trigger.giftId) {
          return trigger.minUnitValue > 0
            ? t("Any gift worth {n}+ {unit}", { n: trigger.minUnitValue, unit })
            : t("Any gift");
        }
        const gift = gifts?.find((g) => g.id === trigger.giftId);
        const name = gift ? tGift(gift.name) : t("Gift");
        return trigger.unitsPerSpin > 1 ? t("{gift} × {n}", { gift: name, n: trigger.unitsPerSpin }) : name;
      }
      case "like":
        return t("Every {n} likes", { n: trigger.likesRequired });
      case "follower":
        return t("New follower");
      case "share":
        return t("Share");
      case "subscribe":
        return t("New subscriber");
      case "chat_command":
        return trigger.chatCommand ?? "";
    }
  };
}
function TriggerRow({ trigger, platform, onToggle, onEditClick, onDelete }) {
  const t = useT();
  const label = useTriggerLabel(platform)(trigger);
  const extra = [];
  if (trigger.cooldownMs > 0) extra.push(t("{n}s cooldown", { n: Math.round(trigger.cooldownMs / 1000) }));
  if (trigger.subscribersOnly) extra.push(t("Subscribers only"));
  const supported = isTriggerSupported(trigger.trigger, LIVE_CAPABILITIES[platform]);
  return (
    <li className={`qmu-trig${trigger.enabled ? "" : " is-off"}`}>
      <span className="qmu-trig-ic" aria-hidden="true">
        <MwIcon name={TYPE_ICON[trigger.trigger]} />
      </span>
      <span className="qmu-trig-tx">
        <span className="qmu-trig-n">{label}</span>
        <span className="qmu-trig-m">
          <span className={`qmu-act qmu-act--${trigger.action}`}>{t(ACTION_NAMES[trigger.action])}</span>
          {extra.length > 0 && <span>{extra.join(" · ")}</span>}
          {!supported && <span className="qmu-warnw">{t("Not sent by this platform")}</span>}
        </span>
      </span>
      <button type="button" className="qmu-iconbtn" aria-label={t("Edit trigger")} onClick={onEditClick}>
        <MwIcon name="edit" />
      </button>
      <button type="button" className="qmu-iconbtn" aria-label={t("Delete trigger")} onClick={onDelete}>
        <MwIcon name="trash" />
      </button>
      <button
        type="button"
        className="qmu-tg"
        role="switch"
        aria-checked={trigger.enabled}
        aria-label={t("Trigger on")}
        onClick={onToggle}
      />
    </li>
  );
}
function pickerValueOf(trigger, platform) {
  const caps = LIVE_CAPABILITIES[platform];
  const fallback = isTriggerSupported("gift", caps) ? "gift" : "chat_command";
  return {
    trigger: trigger?.trigger ?? fallback,
    giftId: trigger?.giftId ?? null,
    likesRequired: trigger?.likesRequired ?? MUTE_WHEEL_LIMITS.likesRequired.default,
    chatCommand: trigger?.chatCommand ?? "",
    subscribersOnly: trigger?.subscribersOnly ?? false,
    cooldownMs: 0,
    userCooldownMs: 0,
  };
}
const LIKE_OPTIONS = [15, 30, 50, 100, 150, 200, 300, 500, 1000];
function TriggerSheet({ original, platform, usedGiftIds, onSave, onDelete, onClose }) {
  const t = useT();
  const titleId = useId();
  const name = useId();
  const L = MUTE_WHEEL_LIMITS;
  const [picker, setPicker] = useState(() => pickerValueOf(original, platform));
  const [action, setAction] = useState(original?.action ?? "mute");
  const [unitsPerSpin, setUnitsPerSpin] = useState(original?.unitsPerSpin ?? 1);
  const [minUnitValue, setMinUnitValue] = useState(original?.minUnitValue ?? 0);
  const [cooldownS, setCooldownS] = useState(Math.round((original?.cooldownMs ?? 0) / 1000));
  const firstRef = useRef(null);
  const unit = t(valueUnitLabel(LIVE_CAPABILITIES[platform].giftValueUnit));
  const chatMissing = picker.trigger === "chat_command" && !picker.chatCommand.trim();
  const pickerUsed = useMemo(() => usedGiftIds, [usedGiftIds]);
  const submit = () => {
    if (chatMissing) return;
    onSave({
      id: original?.id ?? newId("t"),
      action,
      platform,
      trigger: picker.trigger,
      giftId: picker.trigger === "gift" ? picker.giftId : null,
      minUnitValue: picker.trigger === "gift" && !picker.giftId ? Math.max(0, minUnitValue) : 0,
      unitsPerSpin: picker.trigger === "gift" ? Math.max(1, unitsPerSpin) : 1,
      likesRequired: picker.likesRequired,
      chatCommand: picker.trigger === "chat_command" ? picker.chatCommand.trim() : null,
      cooldownMs: Math.max(0, Math.min(L.cooldownMs.max, cooldownS * 1000)),
      subscribersOnly: picker.subscribersOnly,
      enabled: original?.enabled ?? true,
    });
  };
  return (
    <QuietSheet size="l" labelledBy={titleId} onEscape={onClose} initialFocus={firstRef} className="qmu-sheet">
      <SheetHeader
        lead={<SheetBadge icon="bolt" tone="accent" />}
        title={original ? t("Edit trigger") : t("Add trigger")}
        titleId={titleId}
        lede={t("What your viewers do, and what it does to your timer.")}
        onClose={onClose}
      />
      <SheetBody className="qmu-sheet-body">
        <div className="qmu-sheet-cols">
          <div className="qmu-sheet-pick mapping-modal-body">
            <Suspense
              fallback={
                <div className="qmu-hint">
                  <Spinner /> {t("Loading…")}
                </div>
              }
            >
              <TriggerPicker
                platform={platform}
                value={picker}
                onChange={setPicker}
                usedGiftIds={pickerUsed}
                usedGiftLabel={t("Already a trigger")}
                likeOptions={LIKE_OPTIONS}
                cooldowns="none"
                resetKey={original?.id ?? "new"}
              />
            </Suspense>
          </div>
          <div className="qmu-sheet-side">
            <span className="qmu-lab">{t("What it does")}</span>
            <div className="qmu-acts" role="radiogroup" aria-label={t("What it does")}>
              {["mute", "demute", "unmute"].map((value, i) => (
                <label key={value} className={`qmu-actcard${action === value ? " is-on" : ""}`}>
                  <input
                    ref={i === 0 ? firstRef : undefined}
                    type="radio"
                    className="qmu-rin"
                    name={name}
                    checked={action === value}
                    onChange={() => setAction(value)}
                  />
                  <span className={`qmu-act qmu-act--${value}`}>{t(ACTION_NAMES[value])}</span>
                  <span className="qmu-hint">{t(ACTION_NOTES[value])}</span>
                </label>
              ))}
            </div>
            {picker.trigger === "gift" && picker.giftId && (
              <NumberField
                label={t("Gifts per spin")}
                hint={t("1 = every gift spins once, so a combo of 10 spins 10 times.")}
                value={unitsPerSpin}
                min={L.unitsPerSpin.min}
                max={L.unitsPerSpin.max}
                onChange={setUnitsPerSpin}
              />
            )}
            {picker.trigger === "gift" && !picker.giftId && (
              <NumberField
                label={t("Minimum gift value ({unit})", { unit })}
                hint={t("Smaller gifts don't spin. 0 = every gift spins.")}
                value={minUnitValue}
                min={L.minUnitValue.min}
                max={L.minUnitValue.max}
                onChange={setMinUnitValue}
              />
            )}
            <NumberField
              label={t("Cooldown (seconds)")}
              hint={t("The least time between two spins from this trigger. 0 = none.")}
              value={cooldownS}
              min={0}
              max={L.cooldownMs.max / 1000}
              onChange={setCooldownS}
            />
          </div>
        </div>
      </SheetBody>
      <SheetFooter>
        {onDelete && (
          <button type="button" className="qp-btn qp-ghost qmu-sheet-del" onClick={onDelete}>
            {t("Delete")}
          </button>
        )}
        <span className="qp-sp" />
        {chatMissing && <span className="qmu-hint">{t("Type the chat command first.")}</span>}
        <button type="button" className="qp-btn qp-sec" onClick={onClose}>
          {t("Cancel")}
        </button>
        <button type="button" className="qp-btn qp-pri" onClick={submit} disabled={chatMissing}>
          {original ? t("Save") : t("Add trigger")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
function NumberField({ label, hint, value, min, max, onChange }) {
  return (
    <label className="qmu-numf">
      <span className="qmu-lab">{label}</span>
      {hint && <span className="qmu-hint">{hint}</span>}
      <input
        className="qmu-input qmu-num ql-num"
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const n = Math.round(Number(e.target.value));
          onChange(Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min);
        }}
      />
    </label>
  );
}
