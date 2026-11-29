import { useRef, useState, useLayoutEffect, useCallback, useEffect, useId } from "react";
import {
  effectiveBannerLayout,
  bannerCanvasSize,
  bannerSourceSize,
  bannerNeedsCustomSize,
} from "../../../../../shared/banner-v2/types";
import { BannerOverlayStageV2 } from "../../BannerOverlayStageV2";
import { BneIcon } from "./icons";
import { withSlot, SLOT_MARK } from "./text";
import { useT } from "@hms/i18n/react";

const STAGE_W = 1080;
const STAGE_H = 524;
const BAR_H = 46;
const PAGE_DOTS = Array.from({ length: 8 }, (_, n) => `page-${n + 1}`);
const BAR_GAP = 12;
const SPEED_PRESETS = [
  { id: "slow", seconds: 30 },
  { id: "medium", seconds: 18 },
  { id: "fast", seconds: 8 },
];
function fitStage(width, height, stageW = STAGE_W, stageH = STAGE_H) {
  const side = Math.max(18, Math.min(26, width * 0.022));
  const vpad = Math.max(16, Math.min(28, height * 0.04));
  const availW = Math.max(1, width - side * 2);
  const availH = Math.max(1, height - vpad * 2 - BAR_H - BAR_GAP);
  const scale = Math.max(0.05, Math.min(availW / stageW, availH / stageH));
  const w = stageW * scale;
  const h = stageH * scale;
  const barWidth = Math.max(w, Math.min(availW, 760));
  return {
    scale,
    width: w,
    height: h,
    barLeft: (width - barWidth) / 2,
    barWidth,
    left: (width - w) / 2,
    top: Math.max(vpad / 2, (height - (h + BAR_GAP + BAR_H)) / 2),
  };
}
function cardElements(root, layout) {
  const shown = effectiveBannerLayout(layout);
  if (shown === "vertical") return [[...root.querySelectorAll(".bv2-obs-vcard")]];
  if (shown === "scenes") {
    return [[...root.querySelectorAll(".bv2-obs-static-scene .bv2-obs-marquee-gift")]];
  }
  return [...root.querySelectorAll(".bv2-obs-marquee-set")].map((set) => [
    ...set.querySelectorAll(".bv2-obs-marquee-gift"),
  ]);
}
function Step({ stepper, label, fewer, more, title }) {
  const { value, min, max, onChange } = stepper;
  return (
    <span className="bne-step" title={title}>
      <button type="button" aria-label={fewer} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <BneIcon name="minus" />
      </button>
      <span>{label}</span>
      <button type="button" aria-label={more} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <BneIcon name="plus" />
      </button>
    </span>
  );
}

export function PreviewCanvas({
  style,
  previewName,
  items,
  totalVisible,
  page,
  pages,
  onPage,
  paused,
  onTogglePause,
  still,
  selected,
  onSelect,
  gameName,
  gameEnabled,
  onTurnOn,
  onStyle,
  backdropUrl,
  readOnly,
  fired,
}) {
  const t = useT();
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const [fit, setFit] = useState(null);
  const [tagPos, setTagPos] = useState(null);
  const layout = effectiveBannerLayout(style.layout);
  const isCarousel = layout === "carousel";
  const isVertical = layout === "vertical";
  const size = bannerCanvasSize(style);
  const sourceSize = bannerSourceSize(style);
  const customSize = bannerNeedsCustomSize(style);
  const empty = totalVisible === 0;
  const selectedId = selected?.id ?? null;
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const measure = () => {
      const next = fitStage(canvas.clientWidth, canvas.clientHeight, size.width, size.height);
      setFit((prev) =>
        prev &&
        Math.abs(prev.scale - next.scale) < 1e-4 &&
        prev.left === next.left &&
        prev.top === next.top &&
        prev.barWidth === next.barWidth
          ? prev
          : next,
      );
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [size.width, size.height]);
  const itemIds = items.map((item) => item.id).join("|");
  const tagCards = useCallback(() => {
    const root = stageRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ids = itemIds ? itemIds.split("|") : [];
    let selectedEl = null;
    const canvasBox = canvas.getBoundingClientRect();
    for (const run of cardElements(root, layout)) {
      run.forEach((el, index) => {
        const id = ids[index];
        if (!id) return;
        if (el.dataset.bneId !== id) el.dataset.bneId = id;
        const isSel = id === selectedId;
        if (isSel) el.dataset.bneSel = "true";
        else delete el.dataset.bneSel;
        if (isSel && !selectedEl) {
          const box2 = el.getBoundingClientRect();
          if (box2.right > canvasBox.left && box2.left < canvasBox.right) selectedEl = el;
        }
      });
    }
    if (!selectedEl) {
      setTagPos(null);
      return;
    }
    const box = selectedEl.getBoundingClientRect();
    const next = { left: box.left - canvasBox.left + box.width / 2, top: Math.max(36, box.top - canvasBox.top - 14) };
    setTagPos((prev) =>
      prev && Math.abs(prev.left - next.left) < 0.5 && Math.abs(prev.top - next.top) < 0.5 ? prev : next,
    );
  }, [itemIds, layout, selectedId]);
  useLayoutEffect(() => {
    tagCards();
  });
  useEffect(() => {
    const root = stageRef.current;
    if (!root || typeof MutationObserver !== "function") return;
    const observer = new window.MutationObserver(() => tagCards());
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [tagCards]);
  const selectRef = useRef({ readOnly, onSelect });
  selectRef.current = { readOnly, onSelect };
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onClick = (e) => {
      if (selectRef.current.readOnly || !(e.target instanceof Element)) return;
      const card = e.target.closest(".bne-stage [data-bne-id]");
      if (card?.dataset.bneId) selectRef.current.onSelect(card.dataset.bneId);
    };
    canvas.addEventListener("click", onClick);
    return () => canvas.removeEventListener("click", onClick);
  }, []);
  const speedGroup = useId();
  const perPage = isVertical
    ? {
        value: style.verticalCardsPerSide,
        min: 2,
        max: 8,
        onChange: (value) => onStyle({ verticalCardsPerSide: value }),
      }
    : {
        value: style.sceneCardsPerScene,
        min: 4,
        max: 6,
        onChange: (value) => onStyle({ sceneCardsPerScene: value }),
      };
  const seconds = {
    value: style.sceneDuration,
    min: 3,
    max: 30,
    onChange: (value) => onStyle({ sceneDuration: value }),
  };
  const preset = SPEED_PRESETS.find((p) => p.seconds === style.carouselSpeed);
  const [customOpen, setCustomOpen] = useState(false);
  const custom = customOpen || !preset;
  const speedLabels = {
    slow: t("Slow"),
    medium: t("Medium"),
    fast: t("Fast"),
  };
  const pause = (
    <button
      type="button"
      className="bne-pbtn bne-pbtn--lbl"
      aria-pressed={paused}
      title={t("Pauses this preview only. Your banner on stream keeps going.")}
      onClick={onTogglePause}
    >
      <BneIcon name={paused ? "play" : "pause"} />
      <span className="bne-pbtn-t">{paused ? t("Play preview") : t("Pause preview")}</span>
    </button>
  );
  const label = previewName
    ? t("Previewing {name}", { name: previewName })
    : selected
      ? t("Editing {name}", { name: selected.eventLabel })
      : t("What viewers see");
  const hint = previewName
    ? t("Click to use it")
    : selected
      ? t("Click another card to switch")
      : empty
        ? t("Add a gift event to fill it")
        : t("Click a card to edit it");
  const transparent = style.backgroundPreset === "transparent";
  return (
    <section
      ref={canvasRef}
      className={`bne-canvas${transparent && backdropUrl ? " has-backdrop" : ""}${gameEnabled ? "" : " is-off"}`}
      aria-label={t("Banner preview: what viewers see")}
    >
      {transparent && backdropUrl && (
        <div className="bne-backdrop" aria-hidden="true">
          <img src={backdropUrl} alt="" draggable={false} />
        </div>
      )}
      {fit && (
        <>
          <div
            className="bne-bounds"
            style={{ left: fit.left - 5, top: fit.top - 5, width: fit.width + 10, height: fit.height + 10 }}
          />
          <div
            ref={stageRef}
            className={`bne-stage${selectedId ? " has-sel" : ""}${readOnly ? "" : " is-clickable"}`}
            style={{ left: fit.left, top: fit.top, width: fit.width }}
          >
            <BannerOverlayStageV2
              style={style}
              items={items}
              still={still}
              fired={fired}
              emptyLabel="Your gift events show here"
            />
          </div>
          {selected && tagPos && gameEnabled && (
            <div className="bne-seltag" style={{ left: tagPos.left, top: tagPos.top }} aria-hidden="true">
              {selected.trigger === "gift" && selected.giftIconUrl && <img src={selected.giftIconUrl} alt="" />}
              <span>
                {selected.triggerLabel}
                {" → "}
                {selected.eventLabel}
              </span>
            </div>
          )}
          {!gameEnabled && (
            <div className="bne-offpill" style={{ left: fit.left + fit.width / 2, top: fit.top + fit.height / 2 }}>
              <BneIcon name="eyeoff" />
              <span>{t("Banner hidden while you play {game}", { game: gameName })}</span>
              <button type="button" className="bne-btn bne-btn--pri bne-btn--sm" onClick={onTurnOn} disabled={readOnly}>
                {t("Turn on")}
              </button>
            </div>
          )}
          <div
            className="bne-cfoot"
            style={{ left: fit.barLeft - 5, width: fit.barWidth + 10, top: fit.top + fit.height + BAR_GAP }}
          >
            <div className="bne-cf-l">
              <b className={previewName ? "is-preview" : undefined}>{label}</b>
              <span
                className={`bne-dim ql-num${customSize ? " is-custom" : ""}`}
                title={
                  customSize
                    ? t(
                        "Vertical needs a custom size. Set the OBS Browser source, or the LIVE Studio Link source's custom resolution, to {width} × {height}.",
                        sourceSize,
                      )
                    : t("LIVE Studio uses this size by default. OBS asks you to enter it.")
                }
              >
                <svg className="bne-ph9" viewBox="0 0 10 16" aria-hidden="true">
                  <rect
                    x=".7"
                    y=".7"
                    width="8.6"
                    height="14.6"
                    rx="1.8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                  <rect x="1.5" y="1.5" width="7" height="3.6" rx=".7" fill="#F5A55A" />
                </svg>
                {sourceSize.width}
                {" × "}
                {sourceSize.height}
                {customSize && <span className="bne-dim-tag">{t("Custom size")}</span>}
              </span>
            </div>
            <div className="bne-player">
              {isCarousel ? (
                <>
                  {!empty && pause}
                  {!empty && <span className="bne-psep" />}
                  <span className="bne-slbl">{t("Speed")}</span>
                  <span
                    className="bne-seg"
                    role="radiogroup"
                    aria-label={t("Scroll speed")}
                    title={`${t("Same for all your games")} · ${t("{seconds} s per loop", { seconds: style.carouselSpeed })}`}
                  >
                    {SPEED_PRESETS.map((p) => (
                      <label key={p.id}>
                        <input
                          type="radio"
                          className="bne-rin"
                          name={speedGroup}
                          value={p.id}
                          checked={!custom && preset?.id === p.id}
                          disabled={readOnly}
                          onChange={() => {
                            setCustomOpen(false);
                            onStyle({ carouselSpeed: p.seconds });
                          }}
                        />
                        {speedLabels[p.id]}
                      </label>
                    ))}
                    <label>
                      <input
                        type="radio"
                        className="bne-rin"
                        name={speedGroup}
                        value="custom"
                        checked={custom}
                        disabled={readOnly}
                        onChange={() => setCustomOpen(true)}
                      />
                      {t("Custom")}
                    </label>
                  </span>
                  {custom && (
                    <span className="bne-cspd">
                      <input
                        type="range"
                        min={4}
                        max={60}
                        value={64 - style.carouselSpeed}
                        disabled={readOnly}
                        style={{ "--p": `${((60 - style.carouselSpeed) / 56) * 100}%` }}
                        aria-label={t("Scroll speed, right is faster")}
                        aria-valuetext={t("{seconds} s per loop", { seconds: style.carouselSpeed })}
                        onChange={(e) => onStyle({ carouselSpeed: 64 - Number(e.target.value) })}
                      />
                      <output className="ql-num">{t("{seconds} s", { seconds: style.carouselSpeed })}</output>
                    </span>
                  )}
                </>
              ) : (
                <>
                  {!empty && (
                    <>
                      <button
                        type="button"
                        className="bne-pbtn"
                        aria-label={t("Previous page")}
                        disabled={pages < 2}
                        onClick={() => onPage((page - 1 + pages) % pages)}
                      >
                        <BneIcon name="left" />
                      </button>
                      <span className="bne-pdots" aria-hidden="true">
                        {PAGE_DOTS.slice(0, Math.min(pages, PAGE_DOTS.length)).map((dot, index) => (
                          <i key={dot} className={index === page ? "is-on" : undefined} />
                        ))}
                      </span>
                      <span className="bne-pg ql-num" aria-live="polite">
                        {t("Page {page} of {total}", { page: page + 1, total: pages })}
                      </span>
                      <button
                        type="button"
                        className="bne-pbtn"
                        aria-label={t("Next page")}
                        disabled={pages < 2}
                        onClick={() => onPage((page + 1) % pages)}
                      >
                        <BneIcon name="right" />
                      </button>
                      {pause}
                      <span className="bne-psep" />
                    </>
                  )}
                  {isVertical ? (
                    <Step
                      stepper={readOnly ? { ...perPage, min: perPage.value, max: perPage.value } : perPage}
                      label={withSlot(
                        t("{count} per side", { count: SLOT_MARK }),
                        <b className="ql-num">{perPage.value}</b>,
                      )}
                      fewer={t("Fewer per side")}
                      more={t("More per side")}
                      title={`${t("Same for all your games")} · ${t("Cards down each side on one page")}`}
                    />
                  ) : (
                    <Step
                      stepper={readOnly ? { ...perPage, min: perPage.value, max: perPage.value } : perPage}
                      label={withSlot(
                        t("{count} per page", { count: SLOT_MARK }),
                        <b className="ql-num">{perPage.value}</b>,
                      )}
                      fewer={t("Fewer per page")}
                      more={t("More per page")}
                      title={`${t("Same for all your games")} · ${t("Cards shown together on one page")}`}
                    />
                  )}
                  <Step
                    stepper={readOnly ? { ...seconds, min: seconds.value, max: seconds.value } : seconds}
                    label={withSlot(
                      t("{seconds} s each", { seconds: SLOT_MARK }),
                      <b className="ql-num">{seconds.value}</b>,
                    )}
                    fewer={t("Shorter")}
                    more={t("Longer")}
                    title={`${t("Same for all your games")} · ${t("How long each page stays")}`}
                  />
                </>
              )}
            </div>
            <div className={`bne-cf-r${previewName ? " is-preview" : ""}`}>
              <BneIcon name={empty && !previewName ? "info" : "click"} />
              <span>{hint}</span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
