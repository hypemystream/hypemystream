import { TRIGGER_ICON } from "../webhooks/WebhooksPageView";
import { useTriggerLabel } from "./EditorParts";
import { SIcon } from "./SndIcons";
import { GiftArt, Unit } from "./controls";
import { mappingName, isUnavailable, inCoinRange, coinRangeShort, priceText } from "./model";
import { tCount } from "@hms/i18n";
import { useT, useTGift } from "@hms/i18n/react";

export function TriggerPill({ m, giftMap, platform }) {
  const t = useT();
  const tGift = useTGift();
  const label = useTriggerLabel();
  const gift = m.trigger === "gift" && m.giftId ? (giftMap.get(m.giftId) ?? null) : null;
  const name = mappingName(m, giftMap, t, tGift, platform);
  const na = isUnavailable(m, giftMap);
  const byValue = m.trigger === "gift_value";
  const lo = m.minCoins ?? 1;
  const hi = m.maxCoins ?? null;
  const covered = byValue
    ? [...giftMap.values()].filter((g) => g.isActive && inCoinRange(g.coinValue, lo, hi)).length
    : 0;
  return (
    <span className="snd-tp">
      {gift?.iconUrl ? (
        <span className="snd-tok is-img">
          <GiftArt src={gift.iconUrl} />
        </span>
      ) : (
        <span className={`snd-tok${m.trigger === "gift" || byValue ? "" : " is-soc"}${byValue ? " is-coins" : ""}`}>
          {byValue ? <b className="snd-tokn">{coinRangeShort(lo, hi)}</b> : <SIcon name={TRIGGER_ICON[m.trigger]} />}
        </span>
      )}
      <span className="snd-tx">
        <b title={name}>{name}</b>
        <span className="snd-m">
          {na ? (
            <span className="snd-warn">{t("Unavailable in your country")}</span>
          ) : gift ? (
            <>
              <Unit platform={platform} />
              {priceText(gift.coinValue, platform, t)}
            </>
          ) : byValue ? (
            tCount(covered, "By coin value · {count} gift", "By coin value · {count} gifts")
          ) : m.trigger === "gift" ? (
            t("every gift")
          ) : (
            label(m.trigger)
          )}
        </span>
      </span>
    </span>
  );
}

export function Wire({ state }) {
  const t = useT();
  return (
    <span className={`snd-wire is-${state}`} aria-hidden="true">
      {state === "off" && <span className="snd-wst">{t("Off")}</span>}
      {state === "locked" && (
        <span className="snd-wst">
          <SIcon name="lock" />
        </span>
      )}
    </span>
  );
}

export function RowIcon({ icon, label, onClick, danger, disabled }) {
  return (
    <button
      type="button"
      className={`snd-ib${danger ? " is-del" : ""}`}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <SIcon name={icon} />
    </button>
  );
}
