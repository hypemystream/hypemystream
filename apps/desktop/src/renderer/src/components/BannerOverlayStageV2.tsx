import { jsxs, jsx } from "react/jsx-runtime";
import { useId, useMemo, useState, useRef, useLayoutEffect, useEffect } from "react";
import { normalizeBannerStyle } from "../../../shared/banner-v2/state";
import {
  formatLikeCount,
  formatCoinValue,
  effectiveBannerLayout,
  bannerCanvasSize,
  BANNER_PAGE_TRANSITION_MS,
  splitVerticalCards,
  verticalGeometry,
  verticalLabelInset,
  fitLabelPx,
} from "../../../shared/banner-v2/types";
import { useBannerMarquee } from "@hms/banner-marquee";
import { useT } from "@hms/i18n/react";

function GiftBadge() {
  return (
    <span className="bv2-obs-follow" aria-hidden="true">
      <svg viewBox="0 0 96 96" fill="none">
        <circle cx="48" cy="48" r="46" fill="#12141c" />
        <path d="M22 44h52v34H22zM18 32h60v14H18z" stroke="#25f4ee" strokeWidth={5} />
        <path
          d="M48 32v46M48 32C22 32 28 10 40 20L48 32ZM48 32C74 32 68 10 56 20L48 32Z"
          stroke="#fe2c55"
          strokeWidth={5}
        />
      </svg>
    </span>
  );
}
function FollowBadge() {
  const id2 = useId().replace(/:/g, "");
  return (
    <span className="bv2-obs-follow" aria-hidden="true">
      <svg viewBox="0 0 96 96" fill="none">
        <defs>
          {jsxs("linearGradient", {
            id: `${id2}-disc`,
            x1: "20",
            y1: "8",
            x2: "76",
            y2: "90",
            gradientUnits: "userSpaceOnUse",
            children: [<stop offset="0" stopColor="#2b3350" />, <stop offset="1" stopColor="#11141f" />],
          })}
          {jsxs("linearGradient", {
            id: `${id2}-ring`,
            x1: "8",
            y1: "10",
            x2: "88",
            y2: "86",
            gradientUnits: "userSpaceOnUse",
            children: [<stop offset="0" stopColor="#25f4ee" />, <stop offset="1" stopColor="#fe2c55" />],
          })}
          {jsx("clipPath", { id: `${id2}-clip`, children: <circle cx="46" cy="48" r="38" /> })}
        </defs>
        <circle cx="46" cy="48" r="40" fill={`url(#${id2}-disc)`} stroke={`url(#${id2}-ring)`} strokeWidth={5} />
        <g clipPath={`url(#${id2}-clip)`} fill="#f8fafc">
          <circle cx="46" cy="38" r="13.5" />
          <path d="M18 84c1.5-16.5 13-26 28-26s26.5 9.5 28 26z" />
        </g>
        <circle cx="74" cy="72" r="15" fill="#fe2c55" stroke="#fff" strokeWidth={4} />
        <path d="M74 64.5v15M66.5 72h15" stroke="#fff" strokeWidth={4.5} strokeLinecap="round" />
      </svg>
    </span>
  );
}
function heartTextSize(text2) {
  if (text2.length <= 2) return 38;
  if (text2.length === 3) return 31;
  return 25;
}
function LikeBadge({ count }) {
  const id2 = useId().replace(/:/g, "");
  const text2 = formatLikeCount(count);
  return (
    <span className="bv2-obs-like" data-count={count}>
      <svg viewBox="0 0 100 92" aria-hidden="true">
        <defs>
          {jsxs("linearGradient", {
            id: `${id2}-fill`,
            x1: "18",
            y1: "4",
            x2: "70",
            y2: "90",
            gradientUnits: "userSpaceOnUse",
            children: [
              <stop offset="0" stopColor="#ff7a9c" />,
              <stop offset=".55" stopColor="#fe2c55" />,
              <stop offset="1" stopColor="#d10d45" />,
            ],
          })}
        </defs>
        <path
          d="M50 88C22 70 4 53 4 30.5 4 15.6 15.4 4 29.3 4 38.2 4 45.4 8.7 50 15.6 54.6 8.7 61.8 4 70.7 4 84.6 4 96 15.6 96 30.5 96 53 78 70 50 88Z"
          fill={`url(#${id2}-fill)`}
          stroke="#fff"
          strokeWidth={3.5}
          strokeLinejoin="round"
        />
        <ellipse cx="27" cy="22" rx="10" ry="6.5" fill="#fff" opacity={0.32} transform="rotate(-28 27 22)" />
        <text
          x="50"
          y="45"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={heartTextSize(text2)}
          className="bv2-obs-like-count"
        >
          {text2}
        </text>
      </svg>
    </span>
  );
}
function CardArt({ item }) {
  if (item.trigger === "gift" && item.giftIconUrl) return <img src={item.giftIconUrl} alt="" />;
  if (item.trigger === "gift") return <GiftBadge />;
  if (item.trigger === "like") return <LikeBadge count={item.likesRequired ?? 0} />;
  return <FollowBadge />;
}
function CoinGlyph() {
  return (
    <svg className="bv2-obs-coin" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#f5b81c" stroke="#fff3c4" strokeWidth={1.4} />
      <circle cx="10" cy="10" r="5.6" fill="none" stroke="#c98a0e" strokeWidth={1.6} />
    </svg>
  );
}
function CardMeta({ item, style }) {
  if (item.trigger !== "gift") return null;
  const name2 = style.showGiftName ? item.triggerLabel : "";
  const coins2 = style.showCoinValue && typeof item.giftCoins === "number" ? item.giftCoins : null;
  if (!name2 && coins2 === null) return null;
  return (
    <span className="bv2-obs-meta">
      {name2 && <span className="bv2-obs-meta-name">{name2}</span>}
      {coins2 !== null && (
        <span className="bv2-obs-coins">
          <CoinGlyph />
          {formatCoinValue(coins2)}
        </span>
      )}
    </span>
  );
}
function fxClass(style, fired, id) {
  const n = fired?.[id];
  if (!n || style.triggerEffect === "none") return "";
  return `bv2-obs-fx-${style.triggerEffect}-${n % 2 === 0 ? "b" : "a"}`;
}
function bannerStageVars(style, height) {
  const [c1, c2, c3] = style.backgroundColors;
  return {
    "--banner-h": `${height}px`,
    "--banner-font": style.fontFamily,
    "--banner-primary": style.primaryColor,
    "--banner-secondary": style.secondaryColor,
    "--banner-text": style.textColor,
    "--banner-outline": style.textOutlineColor,
    "--banner-outline-width": `${style.textOutlineWidth}px`,
    "--banner-gift-size": `${style.giftSize}px`,
    "--banner-text-size": `${style.textSize}px`,
    "--banner-gap-x": `${style.boxGapX}px`,
    "--banner-gap-y": `${style.boxGapY}px`,
    "--banner-carousel-gap": `${style.carouselGap}px`,
    "--banner-carousel-gift-size": `${style.carouselGiftSize}px`,
    "--banner-carousel-text-size": `${style.carouselTextSize}px`,
    "--banner-carousel-text-cap": `${style.carouselTextCap}px`,
    "--bg-color-1": c1,
    "--bg-color-2": c2,
    "--bg-color-3": c3,
  };
}
function WaveField() {
  return (
    <div className="bv2-obs-wave-field" aria-hidden="true">
      <span className="bv2-obs-wave bv2-obs-wave-one" />
      <span className="bv2-obs-wave bv2-obs-wave-two" />
      <span className="bv2-obs-wave bv2-obs-wave-three" />
      <span className="bv2-obs-glow bv2-obs-glow-one" />
      <span className="bv2-obs-glow bv2-obs-glow-two" />
    </div>
  );
}

export function BannerOverlayStageV2({ style: rawStyle, items: items2, emptyLabel, still = false, fired }) {
  const t2 = useT();
  const style = useMemo(() => normalizeBannerStyle(rawStyle), [rawStyle]);
  const layout = effectiveBannerLayout(style.layout);
  const { width, height } = bannerCanvasSize(style);
  const isVertical = layout === "vertical";
  const showWaves = style.backgroundPreset !== "transparent" && !isVertical;
  return (
    <div className="banner-stage-fit" style={{ aspectRatio: `${width} / ${height}` }}>
      <div
        className={`bv2-obs-root${style.likePulse ? " bv2-obs-root--like-pulse" : ""}`}
        style={bannerStageVars(style, height)}
      >
        <section
          className={[
            "bv2-obs-stage",
            showWaves ? "bv2-obs-stage--waves" : "",
            showWaves && !style.backgroundMotion ? "bv2-obs-stage--waves-off" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-label={t2("Banner overlay preview")}
        >
          {showWaves && <WaveField />}
          {items2.length === 0 ? (
            <div className="bv2-obs-empty">{t2(emptyLabel ?? "No banner mappings yet")}</div>
          ) : layout === "carousel" ? (
            <BannerCarousel items={items2} style={style} still={still} fired={fired} />
          ) : isVertical ? (
            <BannerVerticalPages items={items2} style={style} fired={fired} />
          ) : (
            <BannerStaticScene
              key={items2.map((item) => item.id).join("|") || "empty-scene"}
              items={items2}
              style={style}
              fired={fired}
            />
          )}
        </section>
      </div>
    </div>
  );
}

function BannerCarousel({ items: items2, style, still, fired }) {
  const { reps, setRef, trackRef } = useBannerMarquee(items2.length > 0 && !still, style.carouselSpeed);
  return (
    <div className="bv2-obs-marquee">
      <div className="bv2-obs-marquee-track" ref={trackRef}>
        {Array.from({ length: reps }, (_, index) => `marquee-copy-${index}`).map((copyId, setIndex) => (
          <div
            key={copyId}
            className="bv2-obs-marquee-set"
            ref={setIndex === 0 ? setRef : undefined}
            aria-hidden={setIndex > 0}
          >
            {items2.map((item, index) => (
              <BannerCarouselGift key={`${setIndex}-${item.id}-${index}`} item={item} style={style} fired={fired} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
function BannerStaticScene({ items: items2, style, fired }) {
  return (
    <div className="bv2-obs-static-scene">
      {items2.map((item) => (
        <BannerCarouselGift key={item.id} item={item} style={style} fired={fired} />
      ))}
    </div>
  );
}
function BannerCarouselGift({ item, style, fired }) {
  return (
    <div
      className={[
        "bv2-obs-marquee-gift",
        `bv2-obs-marquee-gift--${item.trigger}`,
        item.showText ? "" : "bv2-obs-marquee-gift--no-text",
        fxClass(style, fired, item.id),
      ]
        .filter(Boolean)
        .join(" ")}
      data-card-id={item.id}
    >
      <span className="bv2-obs-art">
        <CardArt item={item} />
      </span>
      <CardMeta item={item} style={style} />
      <p>{item.eventLabel}</p>
    </div>
  );
}
function BannerVerticalPages({ items: items2, style, fired }) {
  const transition = style.verticalTransition;
  const ms2 = BANNER_PAGE_TRANSITION_MS[style.verticalTransitionSpeed] ?? BANNER_PAGE_TRANSITION_MS.smooth;
  const pageKey = items2.map((item) => item.id).join("|");
  const [leaving, setLeaving] = useState(null);
  const last = useRef({ key: pageKey, items: items2 });
  const timer = useRef(undefined);
  useLayoutEffect(() => {
    const previous = last.current;
    last.current = { key: pageKey, items: items2 };
    if (previous.key === pageKey) return;
    window.clearTimeout(timer.current);
    if (transition === "none" || previous.items.length === 0) {
      setLeaving(null);
      return;
    }
    setLeaving(previous.items);
    timer.current = window.setTimeout(() => setLeaving(null), ms2 + 50);
  }, [pageKey, items2, transition, ms2]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const moving = transition !== "none" && leaving !== null;
  return (
    <>
      {moving && (
        <BannerVertical items={leaving} style={style} fired={fired} phase={{ kind: "leave", transition, ms: ms2 }} />
      )}
      <BannerVertical
        key={pageKey}
        items={items2}
        style={style}
        fired={fired}
        phase={moving ? { kind: "enter", transition, ms: ms2 } : undefined}
      />
    </>
  );
}
function BannerVertical({ items: items2, style, fired, phase }) {
  const { left, right } = splitVerticalCards(items2);
  const { columnWidth, cardHeight } = verticalGeometry(style, items2.length);
  const giftScale = Math.min(1.25, Math.max(0.5, style.carouselGiftSize / 96));
  const artPx = Math.min(cardHeight * 1.15, cardHeight * 0.92 * giftScale);
  const textWidth = Math.max(
    40,
    columnWidth - artPx - cardHeight * 0.26 - 2 * verticalLabelInset(style.textOutlineWidth),
  );
  const labelPx = cardHeight * 0.26 * (style.carouselTextSize / 22);
  const vars = {
    "--v-col-w": `${columnWidth}px`,
    "--v-card-h": `${cardHeight}px`,
    "--v-art": `${artPx}px`,
    "--v-gap": `${style.verticalGap}px`,
    "--v-label-px": `${labelPx}px`,
    "--v-left-gift-x": `${style.verticalLeftGiftX}px`,
    "--v-left-text-x": `${style.verticalLeftTextX}px`,
    "--v-right-text-x": `${style.verticalRightTextX}px`,
    "--v-right-gift-x": `${style.verticalRightGiftX}px`,
    "--v-left-text": style.verticalLeftTextColor ?? style.textColor,
    "--v-right-text": style.verticalRightTextColor ?? style.textColor,
    "--v-left-outline": style.verticalLeftOutlineColor ?? style.textOutlineColor,
    "--v-right-outline": style.verticalRightOutlineColor ?? style.textOutlineColor,
  };
  const column = (side, cards) => (
    <div className={`bv2-obs-vcol bv2-obs-vcol--${side}`}>
      {cards.map((item) => (
        <div
          key={item.id}
          className={["bv2-obs-vcard", `bv2-obs-vcard--${item.trigger}`, fxClass(style, fired, item.id)]
            .filter(Boolean)
            .join(" ")}
          data-card-id={phase?.kind === "leave" ? undefined : item.id}
        >
          <span className="bv2-obs-vart bv2-obs-art">
            <CardArt item={item} />
          </span>
          <span className="bv2-obs-vtext">
            <CardMeta item={item} style={style} />
            {item.showText && (
              <span
                className="bv2-obs-vlabel"
                style={{ "--v-label-fit": `${fitLabelPx(item.eventLabel, textWidth, labelPx)}px` }}
              >
                {item.eventLabel}
              </span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
  return (
    <div
      className={
        phase
          ? `bv2-obs-vertical bv2-obs-vertical--${phase.kind} bv2-obs-vertical--t-${phase.transition}`
          : "bv2-obs-vertical"
      }
      style={phase ? { ...vars, "--v-page-ms": `${phase.ms}ms` } : vars}
      aria-hidden={phase?.kind === "leave" ? true : undefined}
    >
      {column("left", left)}
      {column("right", right)}
    </div>
  );
}
