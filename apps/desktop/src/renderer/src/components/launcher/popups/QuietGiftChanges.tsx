import { useId, useRef } from "react";
import { giftMarketFlagUrl } from "../../../lib/gift-flags";
import { useAlsoTip, GiftRowList } from "./GiftRows";
import { QuietSheet, SheetHeader, SheetFooter, QueueStatus } from "./QuietSheet";
import { PopIcon } from "./icons";
import { welcomeQueueText } from "./welcome-text";
import { tCount } from "@hms/i18n";
import { useT } from "@hms/i18n/react";

const SLOT = "\0";
const toRows = (items2, drivesFor) =>
  items2.map((item) => ({
    key: item.platformGiftId,
    name: item.name,
    imageUrl: item.imageUrl,
    coinValue: item.coinValue,
    drives: drivesFor(item),
  }));

export function QuietGiftChanges({ added, removed, country, drivesFor, queue, onClose, onSwapGift }) {
  const t2 = useT();
  const titleId = useId();
  const ledeId = useId();
  const bodyRef = useRef(null);
  const tip = useAlsoTip(bodyRef);
  const back = toRows(added, drivesFor);
  const paused = toRows(removed, drivesFor);
  const both = back.length > 0 && paused.length > 0;
  const flag = country ? giftMarketFlagUrl(country.code) : null;
  const title = both ? (
    <>
      <span className="qp-back-n">{tCount(back.length, "{count} gift is back", "{count} gifts are back")}</span>
      {", "}
      {tCount(paused.length, "{count} is paused", "{count} are paused")}
    </>
  ) : back.length > 0 ? (
    <span className="qp-back-n">
      {tCount(back.length, "{count} gift is back on TikTok", "{count} gifts are back on TikTok")}
    </span>
  ) : (
    tCount(paused.length, "TikTok paused {count} of your gifts", "TikTok paused {count} of your gifts")
  );
  const lede = (
    <>
      {country
        ? // The whole sentence is translated; the country (with its flag) drops into its {country} slot.
          (() => {
            const [before, after = ""] = t2("TikTok updated its gift list for {country}.", { country: SLOT }).split(
              SLOT,
            );
            return (
              <>
                {before}
                <span className="qp-ctry">
                  {flag && <img src={flag} alt="" />}
                  <b>{country.name}</b>
                  {after}
                </span>
              </>
            );
          })()
        : t2("TikTok updated its gift list.")}
      <br />
      {paused.length > 0 && back.length === 0
        ? t2("Your events are kept and work again if a gift comes back.")
        : t2("Nothing in your setup was deleted.")}
    </>
  );
  const emblem =
    back.length > 0 ? (
      <div className="qp-fan" aria-hidden="true">
        {fanOrder(back.slice(0, 3)).map((row, i) => (
          <span key={row.key} className="qp-g">
            {row.imageUrl ? <img src={row.imageUrl} alt="" /> : <PopIcon name="gift" />}
            {i === 1 || back.length === 1 ? (
              <span className="qp-tick">
                <PopIcon name="check" />
              </span>
            ) : null}
          </span>
        ))}
      </div>
    ) : (
      <div className="qp-emb" aria-hidden="true">
        <PopIcon name="gift" />
        <span className="qp-emb-tag">
          <PopIcon name="pause" />
        </span>
      </div>
    );
  return (
    <QuietSheet size="xl" labelledBy={titleId} describedBy={ledeId} onEscape={onClose} className="qp-gifts">
      <SheetHeader
        variant={back.length > 0 ? "welcome" : "calm"}
        lead={emblem}
        title={title}
        titleId={titleId}
        lede={lede}
        ledeId={ledeId}
        onClose={onClose}
      />
      <div ref={bodyRef} className={`qp-cols${both ? "" : " qp-cols--one"}`}>
        {back.length > 0 && (
          <section className="qp-col qp-col--back" aria-labelledby={`${titleId}-b`}>
            <div className="qp-ch">
              <b id={`${titleId}-b`}>
                <span className="qp-d qp-d--ok" />
                {t2("Back on TikTok")}
              </b>
              <span className="qp-c qp-num">{back.length}</span>
            </div>
            <p className="qp-cs">{t2("Nothing to do. They set off your events again from your next LIVE.")}</p>
            <GiftRowList rows={back} tip={tip} />
          </section>
        )}
        {paused.length > 0 && (
          <section className="qp-col qp-col--gone" aria-labelledby={`${titleId}-p`}>
            <div className="qp-ch">
              <b id={`${titleId}-p`}>
                <span className="qp-d qp-d--grey" />
                {t2("Paused for now")}
              </b>
              <span className="qp-c qp-num">{paused.length}</span>
            </div>
            <p className="qp-cs">
              {onSwapGift
                ? t2(
                    "Kept as they are, with a Paused tag on their game page. Swap in another gift, or wait for TikTok.",
                  )
                : t2(
                    "Kept as they are, with a Paused tag on their game page. They work again if TikTok brings them back.",
                  )}
            </p>
            <GiftRowList
              rows={paused}
              tip={tip}
              paused
              twoUp={!both && paused.length > 4}
              onSwap={onSwapGift ? (row) => row.drives[0] && onSwapGift(row.drives[0]) : undefined}
            />
          </section>
        )}
      </div>
      <SheetFooter>
        {queue.total > 1 && <QueueStatus {...welcomeQueueText(queue, t2)} />}
        <span className="qp-sp" />
        <button type="button" className="qp-btn qp-pri" onClick={onClose}>
          {t2("Got it")}
        </button>
      </SheetFooter>
      {tip.node}
    </QuietSheet>
  );
}

function fanOrder(rows) {
  if (rows.length < 3) return rows;
  const sorted = [...rows].sort((a, b) => b.coinValue - a.coinValue);
  return [sorted[1], sorted[0], sorted[2]];
}
