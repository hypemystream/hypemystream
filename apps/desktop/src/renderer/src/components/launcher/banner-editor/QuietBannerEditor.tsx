import "../../../assets/QuietBannerEditor-8Arir7Cy.css";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { effectiveBannerLayout, bannerSourceSize, bannerNeedsCustomSize } from "../../../../../shared/banner-v2/types";
import { useBannerEditor, useBannerLink, cardsPerPage, bannerPages } from "../../../data/banner-editor";
import { useCopyGuideHidden } from "../../../lib/copy-guide-pref";
import { Art, squareArt } from "../art";
import { useReducedMotion } from "../mapping-window/BannerPreview";
import { QsSaveError } from "../system/InlineStates";
import { AddToStreamSheet } from "./AddToStreamSheet";
import { CardsPanel } from "./CardsPanel";
import { LAYOUT_COPY, LayoutPicker } from "./LayoutPicker";
import { PreviewCanvas } from "./PreviewCanvas";
import { BannerSidePanel } from "./SidePanel";
import { BneIcon } from "./icons";
import { withSlot, SLOT_MARK } from "./text";
import { useT } from "@hms/i18n/react";

export function SaveState({ status, unavailable, loadFailed, loading, onRetry, onReload }) {
  const t = useT();
  if (!unavailable && !loadFailed && !loading && status === "error") return <QsSaveError onRetry={onRetry} />;
  const error = unavailable || loadFailed;
  return (
    <output className={`bne-saved${error ? " is-err" : ""}`}>
      {unavailable ? (
        <>
          <BneIcon name="warn" />
          {t("Banner unavailable right now")}
          {" ·"}{" "}
          <button type="button" onClick={onReload}>
            {t("Retry")}
          </button>
        </>
      ) : loadFailed ? (
        <>
          <BneIcon name="warn" />
          {t("Couldn't load this game's banner")}
          {" ·"}{" "}
          <button type="button" onClick={onReload}>
            {t("Retry")}
          </button>
        </>
      ) : loading ? (
        <>
          <span className="bne-spin" />
          {t("Loading…")}
        </>
      ) : status === "saving" ? (
        <>
          <span className="bne-spin" />
          {t("Saving…")}
        </>
      ) : (
        <>
          <BneIcon name="check" className="bne-ok" />
          {t("Saved automatically")}
        </>
      )}
    </output>
  );
}

export function QuietBannerEditor({ game, initialCardId = null, onBack, onAddGiftEvent, paymentsEnabled = false }) {
  const t = useT();
  const model = useBannerEditor(game);
  const link = useBannerLink(game.id);
  const reducedMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState(initialCardId);
  const [previewLayout, setPreviewLayout] = useState(null);
  const [stylePreview, setStylePreview] = useState(null);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pane, setPane] = useState("cards");
  const { cards, visibleCards, style } = model;
  const readOnly = !model.canPersist;
  const gameReadOnly = readOnly || !model.settingsLoaded;
  const selectedIndex = selectedId ? cards.findIndex((card) => card.id === selectedId) : -1;
  const selected = selectedIndex >= 0 ? cards[selectedIndex] : null;
  useEffect(() => {
    if (selectedId && selectedIndex < 0 && cards.length > 0) setSelectedId(null);
  }, [cards.length, selectedId, selectedIndex]);
  const shownStyle = useMemo(() => {
    if (previewLayout) return { ...style, layout: previewLayout };
    return stylePreview ? { ...style, ...stylePreview.patch } : style;
  }, [previewLayout, style, stylePreview]);
  const previewName = previewLayout ? t(LAYOUT_COPY[previewLayout].name) : (stylePreview?.name ?? null);
  const layout = effectiveBannerLayout(shownStyle.layout);
  const savedLayout = effectiveBannerLayout(style.layout);
  const per = cardsPerPage(shownStyle);
  const pages = useMemo(() => bannerPages(visibleCards, layout, per), [visibleCards, layout, per]);
  const pageIndex = Math.min(page, pages.length - 1);
  const items = layout === "carousel" ? visibleCards : (pages[pageIndex] ?? []);
  const [pagedLayout, setPagedLayout] = useState(layout);
  if (pagedLayout !== layout) {
    setPagedLayout(layout);
    setPage(0);
  }
  const selectedVisibleIndex = selected ? visibleCards.findIndex((card) => card.id === selected.id) : -1;
  useEffect(() => {
    if (selectedVisibleIndex < 0 || !Number.isFinite(per)) return;
    setPage(Math.floor(selectedVisibleIndex / per));
  }, [per, selectedVisibleIndex]);
  const pageCount = pages.length;
  useEffect(() => {
    if (paused || selected || layout === "carousel" || pageCount < 2) return;
    const timer = window.setInterval(
      () => setPage((current) => (current + 1) % pageCount),
      Math.max(3, style.sceneDuration) * 1000,
    );
    return () => window.clearInterval(timer);
  }, [layout, pageCount, paused, selected, style.sceneDuration]);
  const [fired, setFired] = useState({});
  const firedTimer = useRef(null);
  useEffect(
    () => () => {
      if (firedTimer.current !== null) window.clearTimeout(firedTimer.current);
    },
    [],
  );
  const tryEffect = useCallback(() => {
    const target = items[0]?.id;
    if (!target) return;
    setFired((current) => ({ [target]: (current[target] ?? 0) + 1 }));
    if (firedTimer.current !== null) window.clearTimeout(firedTimer.current);
    firedTimer.current = window.setTimeout(() => {
      firedTimer.current = null;
      setFired({});
    }, 1900);
  }, [items]);
  useEffect(() => {
    if (!selectedId || sheetOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, sheetOpen]);
  const selectCard = (id) => {
    setPreviewLayout(null);
    setStylePreview(null);
    setSelectedId((current) => (id === current ? current : id));
  };
  const backdrop = game.bannerUrl ?? game.posterUrl ?? null;
  const firstTime = link.available && link.activeGameId === null;
  const [guideHidden] = useCopyGuideHidden("banner");
  const copyLabel =
    link.copyStatus === "copied" ? t("Copied") : link.copyStatus === "error" ? t("Copy failed") : t("Copy link");
  const showFor = withSlot(t("Show for {game}", { game: SLOT_MARK }), <b>{game.name}</b>);
  return (
    <div className="bne" data-pane={selected ? "edit" : pane}>
      {backdrop && (
        <div className="bne-ambient" aria-hidden="true">
          <img src={backdrop} alt="" draggable={false} />
        </div>
      )}
      <div className="bne-studio">
        <header className="bne-head">
          <button type="button" className="bne-back" onClick={onBack} title={t("Back to {game}", { game: game.name })}>
            <BneIcon name="left" />
            <Art src={squareArt(game)} name={game.name} className="bne-back-art" />
            <span className="bne-back-name">{game.name}</span>
          </button>
          <h1>{t("Banner overlay")}</h1>
          <span className="bne-sub">{t("The strip on your stream that shows viewers which gift does what")}</span>
          <span className="bne-sp" />
          <SaveState
            status={model.save.status}
            unavailable={model.unavailable}
            loadFailed={model.settingsLoadFailed}
            loading={model.loading}
            onRetry={model.save.retry}
            onReload={model.reload}
          />
          <div
            className={`bne-onoff${model.gameEnabled ? "" : " is-off"}`}
            title={
              model.settingsLoadFailed
                ? t("Couldn't load this game's banner")
                : !readOnly && !model.settingsLoaded
                  ? t("Loading…")
                  : t("Off: your banner stays empty while you play {game}", { game: game.name })
            }
          >
            <span className="bne-onoff-l">{showFor}</span>
            <button
              type="button"
              role="switch"
              className="bne-tg"
              aria-checked={model.gameEnabled}
              aria-label={t("Show the banner for {game}", { game: game.name })}
              disabled={gameReadOnly}
              onClick={() => model.setGameEnabled(!model.gameEnabled)}
            />
          </div>
          {guideHidden ? (
            <>
              <button
                type="button"
                className="bne-how bne-how--head"
                title={t("How to add it in OBS or TikTok LIVE Studio")}
                onClick={() => setSheetOpen(true)}
              >
                {t("How to add it")}
              </button>
              <button
                type="button"
                className={`bne-btn bne-btn--lg ${firstTime ? "bne-btn--pri" : "bne-btn--sec"}`}
                title={t("Copying also switches the banner to this game")}
                disabled={!link.available}
                onClick={() => void link.copy()}
              >
                <BneIcon name={link.copyStatus === "copied" ? "check" : "copy"} />
                <span aria-live="polite">{copyLabel}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className={`bne-btn bne-btn--lg ${firstTime ? "bne-btn--pri" : "bne-btn--sec"}`}
              onClick={() => setSheetOpen(true)}
            >
              <BneIcon name="cast" />
              {t("Add to stream")}
            </button>
          )}
        </header>
        <div className="bne-body">
          <div className="bne-sidetabs" role="tablist" aria-label={t("Banner overlay")}>
            <button
              type="button"
              role="tab"
              aria-selected={Boolean(selected) || pane === "cards"}
              onClick={() => {
                setSelectedId(null);
                setStylePreview(null);
                setPane("cards");
              }}
            >
              <BneIcon name="cards" />
              {t("Cards")}
              <span className="bne-count ql-num">{cards.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!selected && pane === "look"}
              onClick={() => {
                setSelectedId(null);
                setPane("look");
              }}
            >
              <BneIcon name="palette" />
              {t("Look")}
            </button>
          </div>
          <CardsPanel
            game={game}
            cards={cards}
            layout={savedLayout}
            perPage={cardsPerPage(style)}
            selectedId={selectedId}
            onSelect={selectCard}
            onToggleShown={(card) => model.patchCard(card.id, { showOnBanner: !card.showOnBanner })}
            onReorder={model.reorderCards}
            onAddGiftEvent={onAddGiftEvent}
            readOnly={gameReadOnly}
            paymentsEnabled={paymentsEnabled}
          />
          <div className="bne-center">
            <PreviewCanvas
              style={shownStyle}
              previewName={previewName}
              items={items}
              totalVisible={visibleCards.length}
              page={pageIndex}
              pages={pages.length}
              onPage={setPage}
              paused={paused}
              onTogglePause={() => setPaused((value) => !value)}
              still={paused || reducedMotion || Boolean(selected)}
              selected={selected}
              onSelect={selectCard}
              gameName={game.name}
              gameEnabled={model.gameEnabled}
              onTurnOn={() => model.setGameEnabled(true)}
              onStyle={model.updateStyle}
              backdropUrl={backdrop}
              readOnly={readOnly}
              fired={fired}
            />
            <LayoutPicker
              style={style}
              cards={visibleCards}
              onChoose={(next) => model.updateStyle({ layout: next })}
              onPreview={setPreviewLayout}
              readOnly={readOnly}
            />
          </div>
          <div className="bne-rcol">
            <BannerSidePanel
              game={game}
              model={model}
              link={link}
              selected={selected}
              selectedIndex={selectedIndex + 1}
              onSelectCard={selectCard}
              onOpenSheet={() => setSheetOpen(true)}
              onPreviewStyle={setStylePreview}
              onTryEffect={tryEffect}
            />
          </div>
        </div>
      </div>
      {sheetOpen && (
        <AddToStreamSheet
          link={link}
          gameId={game.id}
          gameName={game.name}
          layoutName={t(LAYOUT_COPY[savedLayout].name)}
          size={bannerSourceSize(style)}
          customSize={bannerNeedsCustomSize(style)}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </div>
  );
}
