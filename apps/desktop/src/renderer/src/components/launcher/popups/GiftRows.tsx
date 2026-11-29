import { useState, useRef, useLayoutEffect } from "react";
import { useFold, FoldButton } from "./fold";
import { PopIcon, CoinIcon } from "./icons";
import { useT, useTGift } from "@hms/i18n/react";

export function useAlsoTip(sheetRef) {
  const [tip, setTip] = useState(null);
  const tipRef = useRef(null);
  const t2 = useT();
  useLayoutEffect(() => {
    const el = tipRef.current;
    const sheet = sheetRef.current?.closest("dialog") ?? sheetRef.current;
    if (!tip || !el || !sheet) return;
    const s2 = sheet.getBoundingClientRect();
    const a = tip.anchor.getBoundingClientRect();
    const rowTop = tip.row ? tip.row.getBoundingClientRect().top + 2 : a.top;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = Math.max(8, Math.min(a.right + 6 - w - s2.left, s2.width - w - 8));
    const up = rowTop - 8 - h >= s2.top + 8;
    const top = up ? rowTop - 8 - h - s2.top : a.bottom + 8 - s2.top;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.setProperty("--qp-cx", `${Math.max(10, Math.min(w - 22, a.left + a.width / 2 - s2.left - left - 5))}px`);
    el.classList.toggle("qp-up", up);
  }, [tip, sheetRef]);
  const node = tip ? (
    <div ref={tipRef} className="qp-tip" role="tooltip" id="qp-also-tip">
      <span className="qp-tip-k">{t2("{gift} also drives", { gift: tip.gift })}</span>
      {tip.drives.map((d) => (
        <span key={d.id} className="qp-tip-l">
          <DriveMark drive={d} />
          {d.where}
          <PopIcon name="arrow" className="qp-ar" />
          <b>{d.what}</b>
        </span>
      ))}
    </div>
  ) : null;
  return {
    node,
    show: (anchor, gift2, drives) => setTip({ anchor, row: anchor.closest(".qp-row"), gift: gift2, drives }),
    hide: () => setTip(null),
    open: tip !== null,
  };
}

function DriveMark({ drive }) {
  if (drive.kind === "game") {
    return drive.art ? (
      <img className="qp-src" src={drive.art} alt="" />
    ) : (
      <span className="qp-srci">
        <PopIcon name="play" />
      </span>
    );
  }
  return (
    <span className="qp-srci">
      <PopIcon name={drive.kind === "sound" ? "note" : drive.kind === "webhook" ? "hook" : "scare"} />
    </span>
  );
}
function GiftRow({ row, tip, paused, onSwap }) {
  const t2 = useT();
  const tGift = useTGift();
  const name2 = tGift(row.name);
  const [first, ...rest] = row.drives;
  return (
    <div className={`qp-row${paused ? " qp-row--paused" : ""}`} data-fold-item="">
      <span className="qp-gi">{row.imageUrl ? <img src={row.imageUrl} alt="" /> : <PopIcon name="gift" />}</span>
      <span className="qp-row-tx">
        <span className="qp-l1">
          <b>{name2}</b>
          <span className="qp-cn">
            <CoinIcon />
            <span className="qp-num">{row.coinValue.toLocaleString()}</span>
            <span className="qp-vh">{t2("coins")}</span>
          </span>
        </span>
        {row.drivesText ? (
          <span className="qp-l2">
            <span>{t2("Drives")}</span>
            <span className="qp-ev">{row.drivesText}</span>
          </span>
        ) : (
          first && (
            <span className="qp-l2">
              <DriveMark drive={first} />
              <span className="qp-loc">{first.where}</span>
              <PopIcon name="arrow" className="qp-ar" />
              <span className="qp-ev">{first.what}</span>
              {rest.length > 0 && (
                <button
                  type="button"
                  className="qp-also"
                  aria-label={t2("Also drives {count} more: {list}", {
                    count: rest.length,
                    list: rest.map((d) => `${d.where}, ${d.what}`).join("; "),
                  })}
                  onMouseEnter={(e) => tip.show(e.currentTarget, name2, rest)}
                  onFocus={(e) => tip.show(e.currentTarget, name2, rest)}
                  onMouseLeave={tip.hide}
                  onBlur={tip.hide}
                >
                  +{rest.length}
                </button>
              )}
            </span>
          )
        )}
      </span>
      {onSwap && (first || row.drivesText) && (
        <button type="button" className="qp-btn qp-sec qp-sm" onClick={() => onSwap(row)}>
          <PopIcon name="swap" />
          {t2("Swap gift")}
        </button>
      )}
    </div>
  );
}

export function GiftRowList({ rows, tip, paused, onSwap, twoUp = false }) {
  const listRef = useRef(null);
  const fold = useFold(listRef, rows.length);
  return (
    <div ref={listRef} className={`qp-rows${twoUp ? " qp-rows--two" : ""} ${fold.className}`} onScroll={fold.onScroll}>
      {rows.slice(0, fold.shown).map((row) => (
        <GiftRow key={row.key} row={row} tip={tip} paused={paused} onSwap={onSwap} />
      ))}
      {fold.folds && <FoldButton open={fold.open} hiddenCount={fold.hiddenCount} onToggle={fold.toggle} />}
    </div>
  );
}
