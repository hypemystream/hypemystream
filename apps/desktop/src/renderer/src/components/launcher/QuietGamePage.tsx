import { useState, useRef, useLayoutEffect, useCallback, Fragment } from "react";
import { giftNoticeScopeForGame } from "../../data/gift-notices";
import { retryImageOnce } from "../../lib/asset-resilience";
import { GameCard } from "../GameInfoPage";
import { GiftRemovalNotice } from "../GiftRemovalNotice";
import { GamePageModals } from "../game-page/GamePageModals";
import { useLiveGame } from "./LiveGameContext";
import { QlIcon } from "./icons";
import { BannerOverlayCard } from "./quiet-game/BannerOverlayCard";
import { GiftEventsPanel } from "./quiet-game/GiftEventsPanel";
import { ActivityProvider, LiveActivityColumn } from "./quiet-game/LiveActivityColumn";
import { LiveConsole } from "./quiet-game/LiveConsole";
import { QgMaintenanceVeil } from "./quiet-game/QgMaintenanceVeil";
import { useActivityResetKey } from "./quiet-game/liveState";
import { useActionErrorToast } from "./quiet-game/useActionErrorToast";
import { useT } from "@hms/i18n/react";

const HOUSE_BANNER_RATIO = 1536 / 600;
function naturalRatio(img) {
  return img.complete && img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : null;
}

export function QuietGamePage({ ctl, onRemove }) {
  const t2 = useT();
  const { game: game2, liveGame, isInLibrary, isMaintenance, onBack, failedBannerUrl, markBannerFailed } = ctl.page;
  const banner = liveGame.bannerUrl && failedBannerUrl !== liveGame.bannerUrl ? liveGame.bannerUrl : null;
  const art = banner
    ? { src: banner, ratio: HOUSE_BANNER_RATIO }
    : liveGame.posterUrl
      ? { src: liveGame.posterUrl, ratio: 4 / 5 }
      : null;
  const [measured, setMeasured] = useState(null);
  const frameRef = useRef(null);
  const ratio = art && measured?.src === art.src ? measured.ratio : null;
  const shownRatio = ratio ?? art?.ratio ?? HOUSE_BANNER_RATIO;
  const measure = (img, src) => {
    const next = naturalRatio(img);
    if (next) setMeasured((prev) => (prev?.src === src && prev.ratio === next ? prev : { src, ratio: next }));
  };
  const artSrc = art?.src;
  useLayoutEffect(() => {
    const next = frameRef.current ? naturalRatio(frameRef.current) : null;
    if (artSrc && next) setMeasured({ src: artSrc, ratio: next });
  }, [artSrc]);
  useActionErrorToast(ctl.errors);
  const { mappings: allMappings } = ctl.data;
  const { handleEditMapping } = ctl.mappings;
  const swapGift = useCallback(
    (mappingId) => {
      const mapping = allMappings.find((m2) => m2.id === mappingId);
      if (mapping) handleEditMapping(mapping, "trigger");
    },
    [allMappings, handleEditMapping],
  );
  const lg = useLiveGame();
  const routedId = ctl.live.liveStatus?.gameId ?? null;
  const resetKey = useActivityResetKey(ctl.live.eventLogResetKey, lg.live.state, routedId);
  const routedHere = lg.live.state !== "disconnected" && routedId === game2.id;
  const benchRef = useRef(null);
  const [front, setFront] = useState("gifts");
  const focusView = useRef(null);
  const showView = useCallback(
    (view) => {
      const bench = benchRef.current;
      if (!bench || getComputedStyle(bench).getPropertyValue("--qg-folded").trim() !== "1") return;
      if (view === front) return;
      focusView.current = view;
      setFront(view);
    },
    [front],
  );
  useLayoutEffect(() => {
    const view = focusView.current;
    focusView.current = null;
    if (!view) return;
    const col = front === "gifts" ? ".qg-colC" : ".qg-colR";
    benchRef.current?.querySelector(`${col} [data-view="${view}"]`)?.focus({ preventScroll: true });
  }, [front]);
  return (
    <div className="qg">
      {isInLibrary && (
        <GiftRemovalNotice
          key={game2.id}
          scope={giftNoticeScopeForGame(game2.id)}
          describeMapping={ctl.data.describeNoticeMapping}
          onSwapGift={swapGift}
        />
      )}
      <div
        className={`qg-root${art ? "" : " no-art"}`}
        data-stage={!art || ratio !== null ? "ready" : "loading"}
        style={{ "--ar": shownRatio }}
      >
        {art && (
          <Fragment key={art.src}>
            <div className="qg-ambient" aria-hidden="true">
              <img src={art.src} alt="" draggable={false} />
            </div>
            <section className="qg-stage" aria-hidden="true">
              <div className="qg-bleed">
                <img className="qg-wl" src={art.src} alt="" draggable={false} />
                <img src={art.src} alt="" draggable={false} />
                <img className="qg-wr" src={art.src} alt="" draggable={false} />
              </div>
              <div className="qg-scrim" />
              <div className="qg-frame">
                <img
                  ref={frameRef}
                  src={art.src}
                  alt=""
                  draggable={false}
                  onLoad={(e) => measure(e.currentTarget, art.src)}
                  onError={(e) => {
                    if (e.currentTarget.dataset.cbRetried === "1") markBannerFailed(liveGame.bannerUrl);
                    else retryImageOnce(e.currentTarget);
                  }}
                />
              </div>
            </section>
          </Fragment>
        )}
        <ActivityProvider ctl={ctl} routedHere={routedHere}>
          <div className="qg-bench" ref={benchRef} data-front={front}>
            <aside className="qg-colL qg-scroll" aria-label={liveGame.name}>
              <div className="qg-toprow">
                <button type="button" className="qg-back" onClick={onBack}>
                  <QlIcon name="chevleft" size={17} />
                  {t2("Back")}
                </button>
                {false}
              </div>
              <GameCard ctl={ctl} onRemove={onRemove} />
              <BannerOverlayCard ctl={ctl} />
            </aside>
            <LiveConsole ctl={ctl} resetKey={resetKey} />
            <div className="qg-colC">
              <GiftEventsPanel ctl={ctl} onView={showView} />
            </div>
            <div className="qg-colR">
              <LiveActivityColumn ctl={ctl} resetKey={resetKey} onView={showView} />
            </div>
          </div>
        </ActivityProvider>
        <QgMaintenanceVeil ctl={ctl} />
      </div>
      <GamePageModals ctl={ctl} />
    </div>
  );
}
