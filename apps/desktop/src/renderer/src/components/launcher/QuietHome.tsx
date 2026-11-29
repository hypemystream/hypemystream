import { useMemo, useState, useRef, useLayoutEffect } from "react";
import { jsxs } from "react/jsx-runtime";
import { createPortal } from "react-dom";
import { capabilitiesForEngine } from "../../../../shared/game-connection-types";
import { findVoiceById, DEFAULT_TTS_VOICE_ID } from "../../../../shared/tts-voices";
import { useFeatureFlag } from "../../data/feature-flags";
import { useGames } from "../../data/games";
import { useLiveStats, useLiveCapabilities } from "../../data/live";
import { soundboardOpts, jumpscareOpts, useSetSoundboardEnabled, useSetJumpscareEnabled } from "../../data/mappings";
import { useChangelogs } from "../../data/media";
import { useMcRemoteLink, useGameSetupStatus, useInternalGameState } from "../../data/setup";
import { useStreamOverlays } from "../../data/stream-overlays";
import { useTtsSettings, useSetTtsEnabled } from "../../data/tts";
import { useWebhookSettings, useWebhookMappings, useSetWebhookEnabled } from "../../data/webhooks";
import { useIsGameConnected } from "../../hooks/useGameConnection";
import { notify } from "../../lib/toast";
import { isLiveGameCardConnected, usesInternalGameWindow } from "../game-page/useGameConnectionState";
import { lockCopy } from "../lock-copy";
import { useLuckyHomeKeys } from "../lucky/LuckyHomeKeys";
import { useMcPlaySlot, useMcGoLiveNudge, McServerBadge } from "../minecraft/quiet/McPlayCard";
import { isLocalMinecraft, isRemoteMinecraft } from "../minecraft/quiet/mc-model";
import { useMcLocalServer } from "../minecraft/quiet/useMcLocalServer";
import { useLaunchStatus } from "../setup/LaunchStatusPill";
import { HomeLiveActivity } from "./HomeLiveActivity";
import { useLiveGame } from "./LiveGameContext";
import { useProUpgrade, ProFeaturePill } from "./ProFeature";
import { useDismiss, SwitchGameMenu, useGoLive } from "./QuietFrame";
import { Art, squareArt, posterArt } from "./art";
import { QlIcon } from "./icons";
import { useMuteWheelHomeKey } from "./mute/MuteWheelHomeKey";
import { QgIcon, PlayGlyph } from "./quiet-game/QgIcons";
import { TopBoard } from "./top/TopBoard";
import { tCount } from "@hms/i18n";
import { useLocale, useT } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

const FEED_NEW_GAMES = 12;
const FEED_UPDATES = 12;
const FEED_ITEMS = 16;
const POSTER_GAP = 14;
function giftValueLabel(unit) {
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
function useNumberFormats() {
  const locale = useLocale();
  return useMemo(() => {
    const wholeFmt = new Intl.NumberFormat(locale);
    const compactFmt = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
    return {
      whole: (n) => wholeFmt.format(n),
      compact: (n) => (n < 10000 ? wholeFmt.format(n) : compactFmt.format(n)),
      hero: (n) => (n < 1000000 ? wholeFmt.format(n) : compactFmt.format(n)),
    };
  }, [locale]);
}
function stageArt(game2) {
  if (game2.bannerUrl) return { src: game2.bannerUrl, ratio: 1536 / 600 };
  if (game2.posterUrl) return { src: game2.posterUrl, ratio: 4 / 5 };
  return null;
}

export function QuietHome({ onOpenGame, onAddGame, onNavigate, onOpenLucky, onOpenMuteWheel }) {
  const t2 = useT();
  const { liveGame } = useLiveGame();
  if (!liveGame) {
    return (
      <div className="qh-empty">
        <section
          className="ql-card ql-pad"
          style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 560 }}
        >
          <h1 className="ql-h1">{t2("Which game are you playing?")}</h1>
          <p className="ql-lead">
            {t2("Add a game from the library and your viewers' gifts can start controlling it.")}
          </p>
          <div>
            <button type="button" className="ql-btn ql-btn-primary" onClick={() => onNavigate("library")}>
              <QlIcon name="games" size={18} />
              {t2("Browse games")}
            </button>
          </div>
        </section>
      </div>
    );
  }
  const art = stageArt(liveGame);
  return (
    <div className="qh">
      <div className="qh-root" style={{ "--ar": art?.ratio ?? 2.56 }}>
        {art && (
          <>
            <div className="qh-ambient" aria-hidden="true">
              <img src={art.src} alt="" draggable={false} />
            </div>
            <section className="qh-stage" aria-hidden="true">
              <div className="qh-bleed">
                <img className="qh-wl" src={art.src} alt="" draggable={false} />
                <img src={art.src} alt="" draggable={false} />
                <img className="qh-wr" src={art.src} alt="" draggable={false} />
              </div>
              <div className="qh-frame">
                <img src={art.src} alt="" draggable={false} />
              </div>
              <div className="qh-scrim" />
            </section>
          </>
        )}
        <div className="qh-play">
          <div />
          <section className="qh-hud">
            <LiveGameCard game={liveGame} onOpenGame={onOpenGame} onBrowse={() => onNavigate("library")} />
            <Scoreboard />
          </section>
          <section className="qh-lower">
            <StreamExtras onNavigate={onNavigate} onOpenLucky={onOpenLucky} onOpenMuteWheel={onOpenMuteWheel} />
            <YourGames onOpenGame={onOpenGame} onAdd={() => onNavigate("library")} />
            <HomeLiveActivity game={liveGame} onOpenGame={onOpenGame}>
              <WhatsNew onOpenGame={onOpenGame} onAddGame={onAddGame} onBrowse={() => onNavigate("news")} />
            </HomeLiveActivity>
          </section>
        </div>
      </div>
    </div>
  );
}

function LiveGameCard(props) {
  const mcV2 = useFeatureFlag("minecraft.local-server-v2");
  const remoteOn = useFeatureFlag("minecraft.remote-minigames");
  if (mcV2 && isLocalMinecraft(props.game)) return <MinecraftLiveGameCard {...props} />;
  if (isRemoteMinecraft(props.game)) {
    return remoteOn ? <RemoteMinecraftLiveGameCard {...props} /> : <RemoteMinecraftClosedCard {...props} />;
  }
  return capabilitiesForEngine(props.game.engine)?.launch ? (
    <LaunchableLiveGameCard {...props} />
  ) : (
    <LiveGameCardView {...props} />
  );
}
function remoteMinecraftSlot(status, tone) {
  return { status, tone, action: null, modal: null, editPrimary: true, meta: null };
}
function RemoteMinecraftLiveGameCard(props) {
  const t2 = useT();
  const { data: link } = useMcRemoteLink(props.game.id);
  const launch = link?.inGame
    ? remoteMinecraftSlot(t2("In the game"), "ok")
    : remoteMinecraftSlot(t2("Join from Minecraft"), "wait");
  return <LiveGameCardView {...props} launch={launch} />;
}
function RemoteMinecraftClosedCard(props) {
  const t2 = useT();
  return <LiveGameCardView {...props} launch={remoteMinecraftSlot(t2("Not available yet"), "off")} />;
}
function LaunchableLiveGameCard(props) {
  const t2 = useT();
  const { game: game2, onOpenGame } = props;
  const probeConnected = useIsGameConnected(game2.id);
  // Hosted and built-in web games never connect a mod: they count as running while their game window is open.
  const { data: internalGameState } = useInternalGameState(game2.id);
  const connected = isLiveGameCardConnected(game2.engine, probeConnected, internalGameState);
  const { isPending: statusPending } = useGameSetupStatus(game2.id);
  const launch = useLaunchStatus(game2, connected, (message) => notify.error(message));
  const name2 = game2.name;
  let slot;
  if (!connected) {
    const modal = launch.confirmModal ? createPortal(launch.confirmModal, document.body) : null;
    if (launch.isPending) {
      slot = {
        status: t2("Starting {name}…", { name: name2 }),
        action: (
          <button type="button" className="ql-btn ql-btn-primary" disabled>
            <span className="qg-spin" aria-hidden="true" />
            {t2("Launching…")}
          </button>
        ),
        modal,
      };
    } else if (launch.awaitingConnect) {
      slot = {
        status: t2("Waiting for {name} to connect · up to 90 s", { name: name2 }),
        action: (
          <button
            type="button"
            className="ql-btn ql-btn-secondary"
            onClick={launch.requestLaunch}
            title={t2("Waiting for {name} to connect — click to relaunch", { name: name2 })}
          >
            <QgIcon name="restart" size={16} />
            {t2("Relaunch")}
          </button>
        ),
        modal,
      };
    } else if (launch.ready || statusPending) {
      slot = {
        status: t2("Waiting for you to launch the game"),
        action: (
          <button
            type="button"
            className="ql-btn ql-btn-primary"
            onClick={launch.requestLaunch}
            disabled={!launch.ready}
            title={t2("Launch {name}", { name: name2 })}
            aria-label={t2("Launch {name}", { name: name2 })}
          >
            <PlayGlyph size={14} />
            {t2("Launch")}
          </button>
        ),
        modal,
      };
    } else {
      slot = {
        status: launch.disabledReason ?? t2("Waiting for you to launch the game"),
        action: (
          <button type="button" className="ql-btn ql-btn-primary" onClick={() => onOpenGame(game2)}>
            <QgIcon name="wand" size={16} />
            {t2("Run setup wizard")}
          </button>
        ),
        modal,
      };
    }
  } else if (usesInternalGameWindow(game2.engine)) {
    // No mod to connect: the card would otherwise read "Game running · mod connected".
    slot = { status: t2("Game window open"), tone: "ok", editPrimary: true };
  }
  return <LiveGameCardView {...props} launch={slot} />;
}
function MinecraftLiveGameCard(props) {
  const server = useMcLocalServer(props.game, { onError: (message) => notify.error(message) });
  const slot = useMcPlaySlot(
    {
      game: props.game,
      state: server.state,
      progress: server.progress,
      copied: server.copied,
      starting: server.starting,
      fixPending: server.fixPending,
    },
    {
      onSetup: server.openSetup,
      onStart: server.start,
      onControl: server.openControl,
      onCopy: server.copy,
      onFix: server.fixIssue,
    },
  );
  return <LiveGameCardView {...props} launch={{ ...slot, modal: server.modals }} />;
}
function LiveGameCardView(props) {
  const modConnected = useIsGameConnected(props.game.id);
  const { justSwitched, noEventsForLiveGame } = useLiveGame();
  return (
    <LiveGameCardBody
      {...props}
      modConnected={modConnected}
      justSwitched={justSwitched}
      noEvents={noEventsForLiveGame}
    />
  );
}
function LiveGameCardBody({ game: game2, onOpenGame, onBrowse, launch, modConnected, justSwitched, noEvents = false }) {
  const t2 = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const closeMenu = () => setMenuOpen(false);
  useDismiss(menuOpen, menuRef, closeMenu);
  return (
    <article className="qh-glass qh-info" aria-label={t2("Live game")}>
      <div className="qh-ihead">
        <span className="qh-gicon">
          <Art src={squareArt(game2)} name={game2.name} />
        </span>
        <div className="qh-ititle">
          <h1 className="qh-title">{game2.name}</h1>
          <div className="qh-srow">
            {launch?.tone ? (
              <span className={`qh-status${launch.tone === "ok" ? "" : ` is-${launch.tone}`}`}>
                <span className={`ql-dot ${launch.tone === "ok" ? "ql-dot-ok" : "ql-dot-warn"}`} />
                <span className="ql-ellip">{launch.status}</span>
              </span>
            ) : (
              <span className={`qh-status${modConnected ? "" : " is-wait"}`}>
                <span className={`ql-dot ${modConnected ? "ql-dot-ok" : "ql-dot-warn"}`} />
                <span className="ql-ellip">
                  {modConnected
                    ? t2("Game running · mod connected")
                    : (launch?.status ?? t2("Waiting for you to launch the game"))}
                </span>
              </span>
            )}
            {launch?.meta !== undefined
              ? launch.meta && <span className="qh-mv">{launch.meta}</span>
              : game2.modVersion && (
                  <span className="qh-mv">{t2("Mod v{version}", { version: game2.modVersion })}</span>
                )}
          </div>
        </div>
      </div>
      {launch?.strip ? (
        launch.strip
      ) : justSwitched ? (
        <p className="qh-desc is-ok">
          <QlIcon name="check" size={16} />
          {t2("Switched. Your LIVE is still going.")}
        </p>
      ) : noEvents ? (
        <p className="qh-desc is-warn">
          <QlIcon name="alert" size={16} />
          {t2("No gift events set up for this game yet — viewers' gifts won't do anything. Open the game to add some.")}
        </p>
      ) : (
        <p className={`qh-desc${game2.description ? "" : " is-quiet"}`}>
          {game2.description ||
            t2("Your viewers' gifts control this game. Switch to another game any time, even mid-stream.")}
        </p>
      )}
      <div className="qh-actions">
        {launch?.action}
        <button
          type="button"
          className={`ql-btn ${(launch?.editPrimary ?? !launch) ? "ql-btn-primary" : "ql-btn-secondary"}`}
          onClick={() => onOpenGame(game2)}
        >
          <QlIcon name="gift" size={18} />
          {t2("Edit gift events")}
        </button>
        <div ref={menuRef} style={{ position: "relative" }}>
          <button
            type="button"
            className="ql-btn ql-btn-secondary"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-label={launch?.compactSwitch ? t2("Switch game") : undefined}
            title={launch?.compactSwitch ? t2("Switch game") : undefined}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <QlIcon name="swap" size={18} />
            {!launch?.compactSwitch && t2("Switch game")}
          </button>
          {menuOpen && <SwitchGameMenu align="left" direction="up" onClose={closeMenu} onBrowse={onBrowse} />}
        </div>
      </div>
      {launch?.modal}
    </article>
  );
}
function Gem() {
  return (
    <svg className="qh-gem" viewBox="0 0 100 86" aria-hidden="true">
      <defs>
        {jsxs("linearGradient", {
          id: "qh-gem-sheen",
          x1: "0",
          y1: "0",
          x2: "1",
          y2: "1",
          children: [
            <stop offset="0" stopColor="#fff" stopOpacity=".5" />,
            <stop offset=".5" stopColor="#fff" stopOpacity="0" />,
          ],
        })}
      </defs>
      <polygon points="22,6 2,30 30,30" fill="#C3CBD8" />
      <polygon points="22,6 50,6 30,30" fill="#EEF2F7" />
      <polygon points="50,6 30,30 70,30" fill="#FFFFFF" />
      <polygon points="50,6 78,6 70,30" fill="#D5DCE6" />
      <polygon points="78,6 70,30 98,30" fill="#9AA5B6" />
      <polygon points="2,30 30,30 50,84" fill="#A9B3C3" />
      <polygon points="30,30 70,30 50,84" fill="#E1E6ED" />
      <polygon points="70,30 98,30 50,84" fill="#78839A" />
      <polygon points="22,6 78,6 98,30 50,84 2,30" fill="url(#qh-gem-sheen)" />
      <polyline
        points="22,6 78,6 98,30 50,84 2,30 22,6"
        fill="none"
        stroke="rgba(255,255,255,.7)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Scoreboard() {
  const { data: stats } = useLiveStats();
  const live = useGoLive();
  const capabilities = useLiveCapabilities();
  const { liveGame } = useLiveGame();
  const nudge = useMcGoLiveNudge(liveGame, live.isLive || live.isConnecting);
  return <ScoreboardView stats={stats} live={live} capabilities={capabilities} nudge={nudge} />;
}
function ScoreboardView({ stats, live, capabilities, topMode, nudge }) {
  const t2 = useT();
  const fmt = useNumberFormats();
  const hasAny = Boolean(stats && (stats.gifts || stats.likes || stats.followers || stats.shares));
  const showNumbers = live.isLive || hasAny;
  const unit = stats?.giftValueUnit ?? "diamonds";
  const gifts = stats?.gifts ?? 0;
  const value = unit !== "none" ? fmt.hero(stats?.giftValue ?? 0) : fmt.whole(gifts);
  const cells = [
    { icon: "heart", label: t2("Likes"), value: stats?.likes ?? 0 },
    { icon: "userplus", label: t2("New followers"), value: stats?.followers ?? 0 },
    { icon: "share", label: t2("Shares"), value: stats?.shares ?? 0 },
    { icon: "bolt", label: t2("Events fired"), value: stats?.eventsFired ?? 0 },
  ];
  return (
    <article className="qh-glass qh-score" aria-label={t2("This stream")}>
      <div className="qh-sc-main">
        {showNumbers ? (
          <>
            <div className="qh-zl">
              {unit !== "none" ? t2(giftValueLabel(unit)) : t2("Gifts")}{" "}
              <span className="qh-t3">{t2("this stream")}</span>
            </div>
            <div className="qh-hero-num">
              {unit === "diamonds" && <Gem />}
              <span className="qh-v ql-num" style={{ "--chars": value.length }}>
                {value}
              </span>
              {unit !== "none" && (
                <span className="qh-from">
                  {tCount(gifts, "from {count} gift", "from {count} gifts", { count: fmt.whole(gifts) })}
                </span>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="qh-zl">{t2("This stream")}</div>
            <div className="qh-offline">
              <div style={{ minWidth: 0 }}>
                <div className="qh-offline-title">{t2("You're not live yet")}</div>
                <div className={`qh-offline-sub${live.error ? " is-error" : nudge ? " mcq-nudge" : ""}`}>
                  {live.error ?? nudge?.text ?? t2("Go LIVE and your diamonds, likes and top gifters show up here.")}
                </div>
              </div>
              {nudge?.action}
              {nudge?.modal}
              <button
                type="button"
                className="ql-btn ql-btn-primary"
                disabled={live.isConnecting}
                onClick={live.goLive}
              >
                {live.isConnecting ? t2("Connecting…") : live.error ? t2("Retry connection") : t2("Go LIVE")}
              </button>
            </div>
          </>
        )}
        <div className="qh-strip">
          {cells.map((cell) => (
            <div key={cell.label} className="qh-st">
              <div className="qh-st-l">
                <QlIcon name={cell.icon} size={15} />
                <span className="ql-ellip">{cell.label}</span>
              </div>
              <div className="qh-st-v ql-num">{showNumbers ? fmt.compact(cell.value) : "–"}</div>
            </div>
          ))}
        </div>
      </div>
      <TopBoard
        stats={stats}
        unit={unit}
        unitLabel={unit !== "none" ? t2(giftValueLabel(unit)) : t2("Gifts")}
        capabilities={capabilities}
        initialMode={topMode}
      />
    </article>
  );
}
function StreamExtras({ onNavigate, onOpenLucky, onOpenMuteWheel }) {
  const t2 = useT();
  const luckyKeys = useLuckyHomeKeys(onOpenLucky);
  const proUpgrade = useProUpgrade();
  const muteWheelKeys = useMuteWheelHomeKey(onOpenMuteWheel);
  const { data: sbSettings } = useQuery(soundboardOpts.settings());
  const { data: sbMappings } = useQuery(soundboardOpts.mappings());
  const { data: jsSettings } = useQuery(jumpscareOpts.settings());
  const { data: jsMappings } = useQuery(jumpscareOpts.mappings());
  const { data: ttsSettings } = useTtsSettings();
  const { data: ovList } = useStreamOverlays();
  const setSoundboardEnabled = useSetSoundboardEnabled();
  const setJumpscareEnabled = useSetJumpscareEnabled();
  const setTtsEnabled = useSetTtsEnabled();
  const { data: whSettings } = useWebhookSettings();
  const { data: whMappings } = useWebhookMappings();
  const setWebhookEnabled = useSetWebhookEnabled();
  const sbOn = sbSettings?.enabled ?? false;
  const jsOn = jsSettings?.enabled ?? false;
  const ttsOn = ttsSettings?.enabled ?? false;
  const whOn = whSettings?.enabled ?? false;
  const voiceLabel = findVoiceById(
    (ttsSettings?.voiceLocked ? ttsSettings.effectiveVoice : ttsSettings?.voice) ?? DEFAULT_TTS_VOICE_ID,
  )?.label;
  const keys2 = [
    {
      id: "soundboard",
      open: () => onNavigate("soundboard"),
      icon: "sound",
      name: t2("Soundboard"),
      detail: tCount(sbMappings?.length ?? 0, "{count} sound", "{count} sounds"),
      toggle: { on: sbOn, busy: setSoundboardEnabled.isPending, flip: () => setSoundboardEnabled.mutate(!sbOn) },
    },
    {
      id: "jumpscare",
      open: () => onNavigate("jumpscare"),
      icon: "ghost",
      name: t2("Jumpscares"),
      detail: tCount(jsMappings?.length ?? 0, "{count} jumpscare", "{count} jumpscares"),
      toggle: { on: jsOn, busy: setJumpscareEnabled.isPending, flip: () => setJumpscareEnabled.mutate(!jsOn) },
    },
    {
      id: "overlays",
      open: () => onNavigate("overlays"),
      icon: "layers",
      name: t2("Overlays"),
      detail: tCount(ovList?.overlays.length ?? 0, "{count} overlay", "{count} overlays"),
    },
    {
      id: "tts",
      open: () => onNavigate("tts"),
      icon: "chat",
      name: t2("Text to speech"),
      detail: voiceLabel ? t2(voiceLabel) : "",
      toggle: { on: ttsOn, busy: setTtsEnabled.isPending, flip: () => setTtsEnabled.mutate(!ttsOn) },
    },
    {
      id: "webhooks",
      open: () => onNavigate("webhooks"),
      icon: "webhook",
      name: t2("Webhooks"),
      detail: tCount(whMappings?.length ?? 0, "{count} webhook", "{count} webhooks"),
      toggle: {
        on: whOn,
        busy: setWebhookEnabled.isPending,
        flip: () => setWebhookEnabled.mutate(!whOn),
      },
    },
    ...luckyKeys.map((key) => ({
      id: `lucky-${key.kind}`,
      open: key.open,
      icon: key.glyph,
      name: key.name,
      detail: key.detail,
      toggle: key.toggle,
    })),
    ...muteWheelKeys,
  ];
  return (
    <section className="qh-card" aria-labelledby="qh-ex-title">
      <div className="qh-hd">
        <h2 id="qh-ex-title">{t2("Stream extras")}</h2>
      </div>
      <div className="qh-deck">
        <div className={`qh-keys${deckClass(keys2.length)}`}>
          {keys2.map((key) => {
            const on2 = key.toggle?.on ?? false;
            return (
              <div key={key.id} className={`qh-key${on2 ? " is-on" : ""}`}>
                <button
                  type="button"
                  className="qh-key-hit"
                  aria-label={t2("Open {name}", { name: key.name })}
                  onClick={key.open}
                />
                <span className="qh-key-ic">
                  {typeof key.icon === "string" ? <QlIcon name={key.icon} size={22} /> : key.icon}
                </span>
                <span className="qh-key-ctl">
                  {key.pro ? (
                    <ProFeaturePill short onUpgrade={proUpgrade} onOpen={key.open} />
                  ) : key.toggle ? (
                    <button
                      type="button"
                      className="qh-tg"
                      role="switch"
                      aria-checked={on2}
                      aria-label={key.name}
                      disabled={key.toggle.busy}
                      onClick={key.toggle.flip}
                    />
                  ) : (
                    <span className="qh-go" aria-hidden="true">
                      <QlIcon name="external" size={15} />
                    </span>
                  )}
                </span>
                <span className="qh-key-tx">
                  <span className="qh-key-nm">{key.name}</span>
                  <span className="qh-key-mt">
                    {key.pro ? (
                      <>
                        <b className="qh-key-pro">{lockCopy(t2, proUpgrade !== undefined).feature}</b>
                        {proUpgrade ? ` · ${t2("Upgrade")}` : ""}
                      </>
                    ) : key.toggle ? (
                      <>
                        <b>{on2 ? t2("On") : t2("Off")}</b>
                        {on2 && key.detail ? ` · ${key.detail}` : ""}
                      </>
                    ) : (
                      key.detail
                    )}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
function deckClass(count) {
  if (count <= 4) return "";
  return ` lkh-six${count > 6 ? " qtp-r4" : count === 5 ? " qtp-r5" : ""}${count % 2 === 1 ? " qtp-odd" : ""}`;
}
function YourGames({ onOpenGame, onAdd }) {
  const t2 = useT();
  const { liveGame, libraryGames, isConnected, setLiveGame } = useLiveGame();
  const mcV2 = useFeatureFlag("minecraft.local-server-v2");
  const trackRef = useRef(null);
  const [fit, setFit] = useState({ per: 4, w: 160, h: 200, gap: POSTER_GAP });
  const [page, setPage] = useState(0);
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const W = track.clientWidth;
      const H = track.clientHeight - 30;
      if (W <= 0 || H <= 0) return;
      const per = Math.max(1, Math.ceil((W + POSTER_GAP) / (0.8 * H + POSTER_GAP) - 0.06));
      let w = (W - (per - 1) * POSTER_GAP) / per;
      let h = w / 0.8;
      let gap = POSTER_GAP;
      if (h > H) {
        h = H;
        w = 0.8 * H;
        gap = per > 1 ? (W - per * w) / (per - 1) : 0;
      }
      setFit((prev) =>
        prev.per === per && Math.abs(prev.w - w) < 0.5 && Math.abs(prev.h - h) < 0.5 ? prev : { per, w, h, gap },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, []);
  const ordered = liveGame ? [liveGame, ...libraryGames.filter((g) => g.id !== liveGame.id)] : libraryGames;
  const tiles = [...ordered, "add"];
  const pages = Math.max(1, Math.ceil(tiles.length / fit.per));
  const current2 = Math.min(page, pages - 1);
  const visible = tiles.slice(current2 * fit.per, current2 * fit.per + fit.per);
  return (
    <section className="qh-card qh-games" aria-labelledby="qh-games-title">
      <div className="qh-hd">
        <h2 id="qh-games-title">{t2("Your games")}</h2>
        <span className="qh-count">{libraryGames.length}</span>
        <span className="qh-sp" />
        {pages > 1 && (
          <div className="qh-pager">
            <span className="qh-pg ql-num">
              {current2 + 1}
              {" / "}
              {pages}
            </span>
            <button
              type="button"
              className="qh-arrow"
              aria-label={t2("Previous games")}
              disabled={current2 === 0}
              onClick={() => setPage(current2 - 1)}
            >
              <QlIcon name="chevleft" size={16} />
            </button>
            <button
              type="button"
              className="qh-arrow"
              aria-label={t2("Next games")}
              disabled={current2 >= pages - 1}
              onClick={() => setPage(current2 + 1)}
            >
              <QlIcon name="chevright" size={16} />
            </button>
          </div>
        )}
      </div>
      <div
        ref={trackRef}
        className="qh-track"
        style={{ "--pw": `${fit.w}px`, "--ph": `${fit.h}px`, "--pg": `${fit.gap}px` }}
      >
        {visible.map((tile) => {
          if (tile === "add") {
            return (
              <button key="add" type="button" className="qh-pc qh-pc-add" onClick={onAdd}>
                <span className="qh-p">
                  <QlIcon name="plus" size={28} />
                </span>
                <span className="qh-cap">
                  <span>{t2("Add a game")}</span>
                </span>
              </button>
            );
          }
          const isLive = tile.id === liveGame?.id;
          return (
            <div key={tile.id} className={`qh-pc${isLive ? " is-live" : ""}`}>
              <button type="button" className="qh-p" onClick={() => onOpenGame(tile)} aria-label={tile.name}>
                <Art src={posterArt(tile)} name={tile.name} />
              </button>
              {mcV2 && isLocalMinecraft(tile) && <McServerBadge gameId={tile.id} />}
              {isLive ? (
                <span className="qh-lw">
                  <span className={`ql-dot ${isConnected ? "ql-dot-live" : "ql-dot-ok"}`} />
                  {isConnected ? t2("Live") : t2("Live game")}
                </span>
              ) : (
                <button type="button" className="qh-lw qh-make-live" onClick={() => setLiveGame(tile.id)}>
                  <QlIcon name="swap" size={14} />
                  {t2("Make live")}
                </button>
              )}
              <span className="qh-cap">
                <span>{tile.name}</span>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
export const DAY_MS = 86400000;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
function parseFeedDate(value) {
  const m2 = DATE_ONLY.exec(value);
  if (m2) return new Date(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3])).getTime();
  return Date.parse(value) || 0;
}
function relativeDay(time, locale) {
  const startOfDay = (t2) => {
    const d = new Date(t2);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const days = Math.round((startOfDay(time) - startOfDay(Date.now())) / DAY_MS);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (Math.abs(days) < 7) return rtf.format(days, "day");
  if (Math.abs(days) < 35) return rtf.format(Math.round(days / 7), "week");
  const sameYear = new Date(time).getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
  }).format(time);
}
function WhatsNew({ onOpenGame, onAddGame, onBrowse }) {
  const t2 = useT();
  const locale = useLocale();
  const { data: games } = useGames();
  const { data: changelogs } = useChangelogs();
  const { libraryGames } = useLiveGame();
  const [adding, setAdding] = useState(null);
  const owned = useMemo(() => new Set(libraryGames.map((g) => g.id)), [libraryGames]);
  const feedRef = useRef(null);
  const [shown, setShown] = useState(FEED_ITEMS);
  const items2 = useMemo(() => {
    const visible = games.filter((g) => !g.state?.startsWith("locked"));
    const byId = new Map(visible.map((g) => [g.id, g]));
    const added = visible
      .filter((g) => g.posterUrl || g.bannerUrl || g.iconUrl)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, FEED_NEW_GAMES)
      .map((game2) => ({ key: `new-${game2.id}`, game: game2, kind: "new", time: parseFeedDate(game2.createdAt) }));
    const updates = [];
    for (const release of changelogs ?? []) {
      const game2 = release.target ? byId.get(release.target) : undefined;
      if (!game2) continue;
      const note =
        release.entries.find((entry) => entry.text.trim())?.text ??
        release.body
          ?.trim()
          .split("\n")[0]
          ?.replace(/^#+\s*/, "");
      updates.push({
        key: `update-${release.id ?? `${game2.id}-${release.version}`}`,
        game: game2,
        kind: "update",
        time: parseFeedDate(release.date),
        version: release.version,
        note,
      });
    }
    updates.sort((a, b) => b.time - a.time);
    return [...added, ...updates.slice(0, FEED_UPDATES)].sort((a, b) => b.time - a.time).slice(0, FEED_ITEMS);
  }, [games, changelogs]);
  useLayoutEffect(() => {
    const feed = feedRef.current;
    if (!feed || items2.length === 0) return;
    const measure = () => {
      feed.dataset.measuring = "1";
      const limit = feed.getBoundingClientRect().bottom;
      let fits = 0;
      for (const row of Array.from(feed.children)) {
        if (row.getBoundingClientRect().bottom <= limit + 1) fits++;
        else break;
      }
      delete feed.dataset.measuring;
      setShown(Math.max(1, fits));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(feed);
    return () => observer.disconnect();
  }, [items2]);
  const add = async (game2) => {
    setAdding(game2.id);
    try {
      await onAddGame(game2);
    } finally {
      setAdding(null);
    }
  };
  return (
    <section className="qh-card qh-news" aria-labelledby="qh-news-title">
      <div className="qh-hd">
        <h2 id="qh-news-title">{t2("What's new")}</h2>
        <span className="qh-count">{items2.length}</span>
        <span className="qh-sp" />
        <button type="button" className="qh-link" onClick={onBrowse}>
          {t2("See all")}
          <QlIcon name="chevright" size={15} />
        </button>
      </div>
      <div ref={feedRef} className="qh-feed">
        {items2.map((item, index) => (
          <div key={item.key} className={`qh-ni${index >= shown ? " is-hidden" : ""}`} inert={index >= shown}>
            <button
              type="button"
              className="qh-ni-ic"
              onClick={() => onOpenGame(item.game)}
              aria-label={item.game.name}
            >
              <Art src={squareArt(item.game)} name={item.game.name} />
            </button>
            <button type="button" className="qh-ni-nm" onClick={() => onOpenGame(item.game)}>
              {item.game.name}
            </button>
            <div className="qh-ni-meta">
              {item.kind === "new" ? (
                <span className="qh-chip is-new">
                  <QlIcon name="star" size={12} />
                  {t2("New game")}
                </span>
              ) : (
                <span className="qh-chip">{t2("Update v{version}", { version: item.version ?? "" })}</span>
              )}
              <span>{relativeDay(item.time, locale)}</span>
            </div>
            <div className={`qh-ni-note${item.note ? "" : " is-quiet"}`}>
              {item.note ??
                (item.game.modVersion
                  ? t2("First release · mod v{version}", { version: item.game.modVersion })
                  : t2("First release"))}
            </div>
            {owned.has(item.game.id) ? (
              <button
                type="button"
                className="ql-btn ql-btn-ghost ql-btn-xs qh-ni-btn"
                onClick={() => onOpenGame(item.game)}
              >
                {t2("View")}
              </button>
            ) : (
              <button
                type="button"
                className="ql-btn ql-btn-secondary ql-btn-xs qh-ni-btn"
                disabled={adding === item.game.id}
                onClick={() => void add(item.game)}
              >
                <QlIcon name="plus" size={15} />
                {t2("Add")}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
