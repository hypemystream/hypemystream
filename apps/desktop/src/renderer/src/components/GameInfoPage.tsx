import { useRef, useState, useCallback, useLayoutEffect, useEffect } from "react";
import { useGamePageController } from "./game-page/useGamePageController";
import { QuietGamePage } from "./launcher/QuietGamePage";
import { Art, squareArt } from "./launcher/art";
import { QlIcon } from "./launcher/icons";
import { GameReadiness } from "./launcher/quiet-game/GameReadiness";
import { QgIcon } from "./launcher/quiet-game/QgIcons";
import { QgPopover, QgMenuHead, QgMenuItem, QgMenuRule, QgConfirm } from "./launcher/quiet-game/QgPopover";
import { resolveStoreLinks, STORE_LINK_KEYS } from "@hms/game-manifest";
import { tCount } from "@hms/i18n";
import { useT, useTCatalog } from "@hms/i18n/react";

const STORE_LABELS = { steam: "Steam", epic: "Epic Games", xbox: "Xbox" };

export function GameCard({ ctl, onRemove }) {
  const t2 = useT();
  const tCatalog = useTCatalog();
  const { game: game2, liveGame, onBack } = ctl.page;
  const eventCount = ctl.commands.enabledCommands.length;
  const menuRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const links = resolveStoreLinks(liveGame);
  const stores = STORE_LINK_KEYS.filter((key) => links[key]);
  const descRef = useRef(null);
  const [descOpen, setDescOpen] = useState(false);
  const [descFolds, setDescFolds] = useState(false);
  const description = liveGame.description ? tCatalog(liveGame.description) : "";
  useLayoutEffect(() => {
    const el = descRef.current;
    if (!el || descOpen || !description) return;
    const measure = () => setDescFolds(el.scrollHeight > el.clientHeight + 1);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [descOpen, description]);
  return (
    <section className="qg-glass qg-gcard">
      <div className="qg-ghead">
        <span className="qg-thumb">
          <Art src={squareArt(liveGame)} name={liveGame.name} />
        </span>
        <div className="qg-gtitle">
          <h1 className="qg-gname" title={liveGame.name}>
            {liveGame.name}
          </h1>
          <div className="qg-gmeta">
            {(liveGame.providers ?? []).map((p) => (
              <span key={p} className="qg-chip">
                {p}
              </span>
            ))}
            <span>{tCount(eventCount, "{count} event", "{count} events")}</span>
            {liveGame.source === "local-manifest" && (
              <span
                className="qg-devb"
                title="Showing commands from the local manifest (bun run dev), not the staging catalog"
              >
                DEV · local manifest
              </span>
            )}
          </div>
        </div>
        <button
          ref={menuRef}
          type="button"
          className="qg-iconbtn qg-gmenu"
          aria-label={t2("Game menu")}
          title={t2("Game menu")}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <QgIcon name="more" size={18} />
        </button>
      </div>
      {description && (
        <>
          <p ref={descRef} className={`qg-gdesc${descOpen ? " is-open" : ""}`}>
            {description}
          </p>
          {descFolds && !descOpen && (
            <button type="button" className="qg-gmore" onClick={() => setDescOpen(true)}>
              {t2("More")}
            </button>
          )}
        </>
      )}
      <GameReadiness ctl={ctl} />
      {menuOpen && menuRef.current && (
        <QgPopover anchor={menuRef.current} onClose={closeMenu} align="right" label={t2("Game menu")}>
          <QgMenuHead>{liveGame.name}</QgMenuHead>
          {stores.map((store) => (
            <QgMenuItem
              key={store}
              icon={<QlIcon name="external" size={16} />}
              onClick={() => {
                closeMenu();
                const url = links[store];
                if (url) window.api.openUrl(url);
              }}
            >
              {store === "website" ? t2("Official website") : t2("Open on {store}", { store: STORE_LABELS[store] })}
            </QgMenuItem>
          ))}
          {stores.length > 0 && <QgMenuRule />}
          <QgMenuItem
            icon="trash"
            danger
            onClick={() => {
              closeMenu();
              setConfirmRemove(true);
            }}
          >
            {t2("Remove from library…")}
          </QgMenuItem>
        </QgPopover>
      )}
      {confirmRemove && (
        <QgConfirm
          title={t2("Remove {name}?", { name: liveGame.name })}
          body={
            <p>
              {t2("It will be removed from your library. Your gift events are kept, so you can add it back any time.")}
            </p>
          }
          confirmLabel={t2("Remove")}
          onCancel={() => setConfirmRemove(false)}
          onConfirm={() => {
            setConfirmRemove(false);
            void onRemove(game2.id);
            onBack();
          }}
        />
      )}
    </section>
  );
}

export function GameInfoPage({
  game: game2,
  isInLibrary,
  handle: handle2,
  platform = "tiktok",
  onBack,
  onAdd,
  onRemove,
  onOpenBannerOverlay,
  openNewMapping = false,
  onNewMappingOpened,
}) {
  const ctl = useGamePageController({
    game: game2,
    isInLibrary,
    handle: handle2,
    platform,
    onBack,
    onAdd,
    onOpenBannerOverlay,
  });
  const openWindow = ctl.mappings.openNewMapping;
  const opened = useRef(false);
  useEffect(() => {
    if (!openNewMapping) {
      opened.current = false;
      return;
    }
    if (opened.current) return;
    opened.current = true;
    openWindow();
    onNewMappingOpened?.();
  }, [openNewMapping, openWindow, onNewMappingOpened]);
  return <QuietGamePage ctl={ctl} onRemove={onRemove} />;
}
