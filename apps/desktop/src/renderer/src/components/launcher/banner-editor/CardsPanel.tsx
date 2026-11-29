import { useState, useCallback, useLayoutEffect, useEffect, useRef, Fragment } from "react";
import { moveCardId } from "../../../data/banner-editor";
import { retryImageOnce } from "../../../lib/asset-resilience";
import { lockCopy } from "../../lock-copy";
import { FollowerGlyph, LikesGlyph, Coin, BneIcon } from "./icons";
import { withSlot, SLOT_MARK } from "./text";
import { useT } from "@hms/i18n/react";

export function CardGlyph({ card }) {
  if (card.trigger === "follower") return <FollowerGlyph />;
  if (card.trigger === "like") return <LikesGlyph />;
  if (card.giftIconUrl) {
    return <img src={card.giftIconUrl} alt="" draggable={false} onError={(e) => retryImageOnce(e.currentTarget)} />;
  }
  return (
    <span className="bne-glyph-letter" aria-hidden="true">
      {(Array.from(card.triggerLabel.trim())[0] ?? "?").toUpperCase()}
    </span>
  );
}

function CardTrigger({ card }) {
  const t = useT();
  if (card.trigger === "follower") return <>{t("New follower")}</>;
  if (card.trigger === "like") return <>{t("Every {count} likes", { count: card.likesRequired ?? 0 })}</>;
  if (card.anyGift) return <>{t("Any gift")}</>;
  return (
    <>
      {card.triggerLabel}
      {card.coins !== null && (
        <>
          <span className="bne-dot-sep" aria-hidden="true">
            ·
          </span>
          <Coin />
          <span className="ql-num">{card.coins.toLocaleString()}</span>
        </>
      )}
    </>
  );
}
function useRowsBelow(listRef, deps) {
  const [below, setBelow] = useState(0);
  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    if (list.scrollHeight <= list.clientHeight + 1) {
      setBelow(0);
      return;
    }
    const bottom = list.getBoundingClientRect().bottom - 2;
    let count = 0;
    for (const row of list.querySelectorAll("[data-card-index]")) {
      if (row.getBoundingClientRect().bottom > bottom) count++;
    }
    setBelow(count);
  }, [listRef]);
  useLayoutEffect(measure, deps);
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(list);
    list.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer?.disconnect();
      list.removeEventListener("scroll", measure);
    };
  }, [listRef, measure]);
  return below;
}

export function CardsPanel({
  game,
  cards,
  layout,
  perPage,
  selectedId,
  onSelect,
  onToggleShown,
  onReorder,
  onAddGiftEvent,
  readOnly,
  paymentsEnabled = false,
}) {
  const t = useT();
  const lock = lockCopy(t, paymentsEnabled);
  const listRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  const [announce, setAnnounce] = useState("");
  const focusId = useRef(null);
  const ids = cards.map((card) => card.id);
  const idsKey = ids.join("|");
  const below = useRowsBelow(listRef, [idsKey, layout, perPage]);
  const anyHidden = cards.some((card) => !card.showOnBanner);
  const anyLocked = cards.some((card) => card.locked);
  const platformSpan = (platform) => {
    let lo = -1;
    let hi = -1;
    cards.forEach((card, index) => {
      if (card.platform !== platform) return;
      if (lo < 0) lo = index;
      hi = index;
    });
    return [lo, hi];
  };
  useLayoutEffect(() => {
    const id = focusId.current;
    if (!id || !idsKey.split("|").includes(id)) return;
    const grip = listRef.current?.querySelector(`[data-grip="${CSS.escape(id)}"]`);
    if (grip && document.activeElement !== grip) grip.focus({ preventScroll: false });
  }, [idsKey]);
  const endDrag = (commit) => {
    const state = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!state) return;
    const { row } = state;
    if (row.hasPointerCapture?.(state.pointerId)) row.releasePointerCapture(state.pointerId);
    row.style.transform = "";
    row.classList.remove("is-dragging");
    if (!commit || !state.active || state.over === state.from) return;
    if (ids[state.from] !== state.id) return;
    onReorder(moveCardId(ids, state.from, state.over));
  };
  const onRowPointerDown = (e, index, id) => {
    if (e.button !== 0 || readOnly) return;
    if (e.target.closest(".bne-eye")) return;
    window.addEventListener(
      "pointerup",
      () => {
        if (dragRef.current && !dragRef.current.active) dragRef.current = null;
      },
      { once: true },
    );
    dragRef.current = {
      id,
      from: index,
      over: index,
      startY: e.clientY,
      active: false,
      row: e.currentTarget,
      pointerId: e.pointerId,
    };
  };
  const onRowPointerMove = (e) => {
    const state = dragRef.current;
    if (!state || e.pointerId !== state.pointerId) return;
    if (e.buttons === 0) {
      endDrag(false);
      return;
    }
    const dy = e.clientY - state.startY;
    if (!state.active) {
      if (Math.abs(dy) < 5) return;
      state.active = true;
      state.row.setPointerCapture?.(e.pointerId);
      state.row.classList.add("is-dragging");
    }
    state.row.style.transform = `translateY(${dy}px)`;
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-card-index]:not(.is-dragging)");
    if (under) {
      const [lo, hi] = platformSpan(cards[state.from]?.platform ?? "tiktok");
      state.over = Math.min(hi, Math.max(lo, Number(under.dataset.cardIndex)));
    }
    const list = listRef.current;
    if (list) {
      const box = list.getBoundingClientRect();
      if (e.clientY < box.top + 28) list.scrollTop -= 8;
      else if (e.clientY > box.bottom - 28) list.scrollTop += 8;
    }
    setDrag({ id: state.id, from: state.from, over: state.over });
  };
  const onGripKeyDown = (e, index, card) => {
    if (readOnly) return;
    const delta = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!delta) return;
    e.preventDefault();
    const to = index + delta;
    if (to < 0 || to >= ids.length) return;
    if (cards[to].platform !== card.platform) return;
    focusId.current = card.id;
    onReorder(moveCardId(ids, index, to), { debounceMs: 700 });
    setAnnounce(
      t("{name} moved to position {position} of {total}", {
        name: card.eventLabel,
        position: to + 1,
        total: ids.length,
      }),
    );
  };
  const scrollMore = () => {
    const list = listRef.current;
    if (!list) return;
    const reduce =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollBy({ top: list.clientHeight * 0.7, behavior: reduce ? "auto" : "smooth" });
  };
  const empty = cards.length === 0;
  const visibleTotal = cards.filter((card) => card.showOnBanner).length;
  const paged = layout !== "carousel" && Number.isFinite(perPage);
  let seen = 0;
  return (
    <section className="bne-pnl bne-list" aria-label={t("Cards")}>
      <div className="bne-ph">
        <div className="bne-ph-t">
          <h2>{t("Cards")}</h2>
          <span className="bne-count ql-num">{cards.length}</span>
        </div>
        <div className="bne-ph-t">
          <span className="bne-chip">
            <BneIcon name="game" />
            <span>{t("Just for {game}", { game: game.name })}</span>
          </span>
        </div>
        {!empty && anyLocked && (
          <p className="bne-lsub bne-locknote">
            <BneIcon name="lock" />
            <span>
              {lock.paymentsEnabled
                ? t("Some gift events are over your plan's limit. Moving cards can change which ones.")
                : t("Some gift events are over your limit. Moving cards can change which ones.")}
            </span>
          </p>
        )}
        {!empty && (
          <p className="bne-lsub">
            <span className="bne-l-long">
              {t("Same order as your gift events. Drag to change both. Click a card to edit.")}
            </span>
            <span className="bne-l-short">{t("Drag to reorder. Click a card to edit.")}</span>
          </p>
        )}
      </div>
      {empty ? (
        <div className="bne-empty">
          <span className="bne-eico">
            <BneIcon name="cards" />
          </span>
          <b>{t("Nothing on your banner yet")}</b>
          <p>{t("Gift, follower and likes events show here. Chat commands don't.")}</p>
          <button type="button" className="bne-btn bne-btn--pri" onClick={onAddGiftEvent}>
            <BneIcon name="plus" />
            {t("Add a gift event")}
          </button>
        </div>
      ) : (
        <ul
          ref={listRef}
          className={`bne-rows${below > 0 ? " has-more" : ""}${drag ? " is-sorting" : ""}`}
          aria-label={t("Cards in banner order")}
        >
          {cards.map((card, index) => {
            let divider = null;
            if (paged && card.showOnBanner) {
              if (seen % perPage === 0) {
                const count = Math.min(perPage, visibleTotal - seen);
                divider = (
                  <li className="bne-pgd" aria-hidden="true">
                    {t("Page {page}", { page: seen / perPage + 1 })}{" "}
                    <span>
                      {"· "}
                      {count === 1 ? t("{count} card", { count }) : t("{count} cards", { count })}
                    </span>
                  </li>
                );
              }
              seen++;
            }
            const selected = card.id === selectedId;
            const tags = [
              card.locked ? t("Locked") : null,
              !card.showOnBanner ? t("Hidden") : null,
              card.showOnBanner && !card.showText ? t("Name hidden") : null,
              card.renamed ? t("Renamed") : null,
            ].filter((tag) => Boolean(tag));
            const drop =
              drag && drag.over === index && drag.over !== drag.from
                ? drag.over < drag.from
                  ? "before"
                  : "after"
                : undefined;
            return (
              <Fragment key={card.id}>
                {divider}
                <li
                  className={`bne-row${card.showOnBanner ? "" : " is-hidden"}${selected ? " is-selected" : ""}`}
                  data-card-index={index}
                  data-drop={drop}
                  onPointerDown={(e) => onRowPointerDown(e, index, card.id)}
                  onPointerMove={onRowPointerMove}
                  onPointerUp={() => endDrag(true)}
                  onPointerCancel={() => endDrag(false)}
                  onLostPointerCapture={() => {
                    if (dragRef.current?.active) endDrag(true);
                  }}
                >
                  <button
                    type="button"
                    className="bne-grip"
                    data-grip={card.id}
                    aria-label={t("Move {name}", { name: card.eventLabel })}
                    aria-describedby="bne-grip-help"
                    title={t("Drag to reorder")}
                    onKeyDown={(e) => onGripKeyDown(e, index, card)}
                    onBlur={() => {
                      if (focusId.current === card.id) focusId.current = null;
                    }}
                    disabled={readOnly}
                  >
                    <BneIcon name="grip" />
                  </button>
                  <button type="button" className="bne-pick" aria-pressed={selected} onClick={() => onSelect(card.id)}>
                    <span className="bne-glyph">
                      <CardGlyph card={card} />
                    </span>
                    <span className="bne-txt">
                      <b>{card.eventLabel}</b>
                      <span className="bne-meta">
                        <CardTrigger card={card} />
                        {tags.map((tag, tagIndex) => (
                          <em
                            key={tag}
                            className={`bne-tag${card.locked && tagIndex === 0 ? " is-locked" : ""}`}
                            title={card.locked && tagIndex === 0 ? lock.overLimit : undefined}
                          >
                            {tag}
                          </em>
                        ))}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="bne-eye"
                    aria-label={
                      card.showOnBanner
                        ? t("Hide {name} on the banner", { name: card.eventLabel })
                        : t("Show {name} on the banner", { name: card.eventLabel })
                    }
                    aria-pressed={!card.showOnBanner}
                    title={card.showOnBanner ? t("On the banner: click to hide") : t("Hidden: click to show")}
                    onClick={() => onToggleShown(card)}
                    disabled={readOnly}
                  >
                    <BneIcon name={card.showOnBanner ? "eye" : "eyeoff"} />
                  </button>
                </li>
              </Fragment>
            );
          })}
        </ul>
      )}
      <span id="bne-grip-help" hidden>
        {t("Use the up and down arrow keys to move this card.")}
      </span>
      <span className="bne-sr" aria-live="polite">
        {announce}
      </span>
      {below > 0 && !empty && (
        <div className="bne-more">
          <button type="button" onClick={scrollMore}>
            <BneIcon name="down" />
            {withSlot(t("{count} more", { count: SLOT_MARK }), <span className="ql-num">{below}</span>)}
          </button>
        </div>
      )}
      {anyHidden && !empty && (
        <div className="bne-lfoot">
          <BneIcon name="eyeoff" />
          {t("Hidden cards keep their place, so showing one again never shuffles your banner.")}
        </div>
      )}
    </section>
  );
}
