import { lazy, useState, useMemo, useEffect, useTransition, useCallback, memo, Suspense } from "react";

import { publishedMarketsToTikTokRegions } from "../../shared/tiktok-region";
import { BugReportButton } from "./components/BugReportButton";
import { ChangelogModal } from "./components/ChangelogModal";
import { GameInfoPage } from "./components/GameInfoPage";
import { GiftCatalogChangeModal } from "./components/GiftCatalogChangeModal";
import { GiftRegionSetupModal } from "./components/GiftRegionSetupModal";
import { LiveHandleModal } from "./components/LiveHandleModal";
import { MappingConfig } from "./components/MappingConfig";
import { UpgradeModal, UpgradeContext } from "./components/UpgradeModal";
import { LiveGameProvider } from "./components/launcher/LiveGameContext";
import { QuietDiscoveryPage } from "./components/launcher/QuietDiscoveryPage";
import { QuietTopBar } from "./components/launcher/QuietFrame";
import { QuietHome } from "./components/launcher/QuietHome";
import { QuietLibrary } from "./components/launcher/QuietLibrary";
import { MuteWheelNotices } from "./components/launcher/mute/MuteWheelNotices";
import { hasWelcomeReleases } from "./components/launcher/popups/changelog-seen";
import { ConnectionStrip } from "./components/launcher/system/ConnectionStrip";
import { QuietPageBoundary } from "./components/launcher/system/PageError";
import { LuckyGate } from "./components/lucky/LuckyGate";
import { LuckyNoticeToasts } from "./components/lucky/LuckyNoticeToasts";
import { LuckyQueueSync } from "./components/lucky/LuckyQueueSync";
import { authKeys } from "./data/auth";
import { useFeatureFlag } from "./data/feature-flags";
import { useGames, useUserGames, useAddUserGame, useRemoveUserGame } from "./data/games";
import { primaryLiveIdentity } from "./data/live";
import { giftOpts, triggerMappingOpts, gameCommandOpts } from "./data/mappings";
import { useChangelogs, mediaOpts } from "./data/media";
import { usePaymentsEnabled } from "./data/payments";
import { useTicketUnread, ticketOpts } from "./data/tickets";
import { GameConnectionProvider } from "./hooks/useGameConnection";
import { createTtsPlayer } from "./lib/tts-player";
import { useT } from "@hms/i18n/react";
import { useQueryClient } from "@tanstack/react-query";

const viewLoaders = {
  QuietBannerEditor: () =>
    import("./components/launcher/banner-editor/QuietBannerEditor").then((m2) => ({ default: m2.QuietBannerEditor })),
  QuietOverlaysPage: () =>
    import("./components/launcher/overlays/QuietOverlaysPage").then((m2) => ({ default: m2.QuietOverlaysPage })),
  LikesGoalEditorView: () =>
    import("./components/LikesGoalEditorView").then((m2) => ({ default: m2.LikesGoalEditorView })),
  MediaView: () => import("./components/MediaView").then((m2) => ({ default: m2.MediaView })),
  LuckyWidgetView: () => import("./components/lucky/LuckyWidgetView").then((m2) => ({ default: m2.LuckyWidgetView })),
  QuietTtsPage: () => import("./components/launcher/tts/QuietTtsPage").then((m2) => ({ default: m2.QuietTtsPage })),
  QuietSoundsPage: () =>
    import("./components/launcher/sounds/QuietSoundsPage").then((m2) => ({ default: m2.QuietSoundsPage })),
  QuietWebhooksPage: () =>
    import("./components/launcher/webhooks/QuietWebhooksPage").then((m2) => ({ default: m2.QuietWebhooksPage })),
  QuietSupportPage: () =>
    import("./components/launcher/support/QuietSupportPage").then((m2) => ({ default: m2.QuietSupportPage })),
  QuietSettingsPage: () =>
    import("./components/launcher/settings/QuietSettingsPage").then((m2) => ({ default: m2.QuietSettingsPage })),
  QuietNewsPage: () => import("./components/launcher/news/QuietNewsPage").then((m2) => ({ default: m2.QuietNewsPage })),
  QuietMuteWheelPage: () =>
    import("./components/launcher/mute/QuietMuteWheelPage").then((m2) => ({ default: m2.QuietMuteWheelPage })),
};
const QuietBannerEditor = lazy(viewLoaders.QuietBannerEditor);
const QuietOverlaysPage = lazy(viewLoaders.QuietOverlaysPage);
const LikesGoalEditorView = lazy(viewLoaders.LikesGoalEditorView);
const MediaView = lazy(viewLoaders.MediaView);
const LuckyWidgetView = lazy(viewLoaders.LuckyWidgetView);
const QuietTtsPage = lazy(viewLoaders.QuietTtsPage);
const QuietSoundsPage = lazy(viewLoaders.QuietSoundsPage);
const QuietWebhooksPage = lazy(viewLoaders.QuietWebhooksPage);
const QuietSupportPage = lazy(viewLoaders.QuietSupportPage);
const QuietSettingsPage = lazy(viewLoaders.QuietSettingsPage);
const QuietNewsPage = lazy(viewLoaders.QuietNewsPage);
const QuietMuteWheelPage = lazy(viewLoaders.QuietMuteWheelPage);
function preloadLazyViews() {
  const loaders = Object.values(viewLoaders);
  let cancelPending = null;
  let cancelled = false;
  const schedule = (fn) => {
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(fn);
      cancelPending = () => cancelIdleCallback(id);
    } else {
      const id = setTimeout(fn, 0);
      cancelPending = () => clearTimeout(id);
    }
  };
  const next = () => {
    const load = loaders.shift();
    if (cancelled || !load) return;
    void load().catch(() => {});
    schedule(next);
  };
  schedule(next);
  return () => {
    cancelled = true;
    cancelPending?.();
  };
}
const CHANGELOG_STORAGE_KEY = "hms:lastSeenChangelogVersion";
function MainContentSkeleton() {
  return (
    <div className="main-content-skeleton">
      <div className="app-boot__spinner" />
    </div>
  );
}
function getActiveGameId(view) {
  switch (view.kind) {
    case "game-info":
    case "mapping-config":
    case "banner-overlay-editor":
      return view.game.id;
    default:
      return null;
  }
}
function getQuietTab(view, userGameIds) {
  switch (view.kind) {
    case "dashboard":
    case "lucky":
      return "dashboard";
    case "library":
      return "library";
    case "game-info":
      return userGameIds.has(view.game.id) ? "dashboard" : "library";
    case "mapping-config":
    case "banner-overlay-editor":
      return "dashboard";
    case "soundboard":
    case "jumpscare":
      return "soundboard";
    case "overlays":
    case "likes-goal-editor":
      return "overlays";
    case "tts":
      return "tts";
    default:
      return null;
  }
}
function getQuietPage(view) {
  switch (view.kind) {
    case "support-ticket":
      return "support";
    case "webhooks":
    case "support":
    case "settings":
    case "news":
      return view.kind;
    default:
      return null;
  }
}
function quietPageTitle(view, t2) {
  switch (view.kind) {
    case "game-info":
    case "mapping-config":
    case "banner-overlay-editor":
      return view.game.name;
    case "dashboard":
      return t2("Play");
    case "library":
      return t2("Library");
    case "soundboard":
    case "jumpscare":
      return t2("Sounds & Scares");
    case "overlays":
      return t2("Overlays");
    case "likes-goal-editor":
      return t2("Likes goal");
    case "tts":
      return t2("Text to speech");
    case "webhooks":
      return t2("Webhooks");
    case "support":
    case "support-ticket":
      return t2("Help & support");
    case "settings":
      return t2("Settings");
    case "news":
      return t2("News & updates");
    case "mute-wheel":
      return t2("Mute Wheel");
    case "media":
      return t2("Media");
    case "lucky":
      return view.widgetKind === "wheel" ? t2("Lucky Wheel") : t2("Lucky Cards");
  }
}
function PageBoundary({ enabled, title, resetKey, onBack, backLabel, children }) {
  if (!enabled) return children;
  return (
    <QuietPageBoundary pageTitle={title} resetKey={resetKey} onBack={onBack} backLabel={backLabel}>
      {children}
    </QuietPageBoundary>
  );
}
const QUIET_OWN_PAGES = new Set([
  "mute-wheel",
  "soundboard",
  "jumpscare",
  "webhooks",
  "tts",
  "support",
  "support-ticket",
  "settings",
  "news",
  "lucky",
  "overlays",
]);
function getBackTarget(view) {
  switch (view.kind) {
    case "mapping-config":
    case "banner-overlay-editor":
      return { kind: "game-info", game: view.game };
    case "likes-goal-editor":
      return { kind: "overlays" };
    case "support-ticket":
      return { kind: "support" };
    default:
      return { kind: "dashboard" };
  }
}
function getBugReportSource(view) {
  switch (view.kind) {
    case "dashboard":
      return "Dashboard";
    case "library":
      return "Game Library";
    case "game-info":
      return view.game.name;
    case "mapping-config":
      return `${view.game.name} — Mapping Config`;
    case "banner-overlay-editor":
      return `${view.game.name} - Banner Overlay Editor`;
    case "media":
      return "Media";
    case "soundboard":
      return "Soundboard";
    case "jumpscare":
      return "Jumpscare";
    case "webhooks":
      return "Webhooks";
    case "tts":
      return "Text to Speech";
    case "overlays":
      return "Overlays";
    case "likes-goal-editor":
      return "Likes Goal editor";
    case "support":
    case "support-ticket":
      return "Support";
    case "settings":
      return "Settings";
    case "news":
      return "News";
    case "mute-wheel":
      return "Mute Wheel";
    case "lucky":
      return view.widgetKind === "wheel" ? "Lucky Wheel" : "Lucky Cards";
  }
}

export function AuthenticatedApp({ me, view, setView, titleBar, appVersion, onLogout }) {
  const qc = useQueryClient();
  const [giftSetupHandled, setGiftSetupHandled] = useState(false);
  const tiktokHandle = me.liveIdentities.find((identity) => identity.platform === "tiktok")?.handle ?? null;
  const isTikTokGiftUser = me.liveIdentities.length === 0 || tiktokHandle !== null;
  const availableGiftRegions = useMemo(
    () => publishedMarketsToTikTokRegions(me.giftSettings?.availableMarkets ?? []),
    [me.giftSettings?.availableMarkets],
  );
  const regionalGiftCatalog = useFeatureFlag("gifts.regional-catalog");
  const luckyWidgets = useFeatureFlag("lucky.widgets");
  useEffect(() => {
    document.documentElement.classList.add("quiet-launcher");
    return () => document.documentElement.classList.remove("quiet-launcher");
  }, []);
  const needsGiftSetup = Boolean(
    regionalGiftCatalog &&
      isTikTokGiftUser &&
      me.giftSettings?.enabled &&
      me.giftSettings.needsSetup === true &&
      availableGiftRegions.length > 0,
  );
  const giftNoticeOnOpen = useFeatureFlag("gifts.removal-notice-on-open");
  const catalogChanges = me.giftCatalogChanges ?? null;
  const [dismissedCatalogRunId, setDismissedCatalogRunId] = useState(null);
  const showCatalogChanges = Boolean(
    regionalGiftCatalog &&
      !giftNoticeOnOpen &&
      catalogChanges &&
      (catalogChanges.added.length > 0 || catalogChanges.removed.length > 0) &&
      catalogChanges.runId !== dismissedCatalogRunId &&
      !needsGiftSetup,
  );
  const closeCatalogChanges = () => {
    if (!catalogChanges) return;
    setDismissedCatalogRunId(catalogChanges.runId);
    void window.api.markGiftCatalogSeen(catalogChanges.runId).catch(() => {});
  };
  useEffect(() => {
    if (me.giftSettings?.catalogVersion != null) setGiftSetupHandled(false);
  }, [me.giftSettings?.catalogVersion]);
  const [isNavigating, startNavigate] = useTransition();
  const navigate = useCallback(
    (next) => {
      startNavigate(() => setView(next));
    },
    [setView],
  );
  const { data: games } = useGames();
  const { data: userGames } = useUserGames();
  const { data: changelogs } = useChangelogs();
  const { data: unreadTicketsData } = useTicketUnread();
  const { mutateAsync: addGame } = useAddUserGame();
  const { mutate: removeGame } = useRemoveUserGame();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const upgradeContextValue = useMemo(() => ({ openUpgrade: () => setShowUpgrade(true) }), []);
  const [showChangelog, setShowChangelog] = useState(false);
  const [shownChangelogs, setShownChangelogs] = useState([]);
  const [changelogMode, setChangelogMode] = useState("welcome");
  const [dismissedLivePrompt, setDismissedLivePrompt] = useState(false);
  const [forceLiveModal, setForceLiveModal] = useState(false);
  const liveIdentity = primaryLiveIdentity(me.liveIdentities);
  const handle2 = liveIdentity?.handle ?? null;
  const platform = liveIdentity?.platform ?? "tiktok";
  const unreadTicketCount = unreadTicketsData?.total ?? 0;
  const userGameIds = useMemo(() => new Set(userGames.map((ug) => ug.gameId)), [userGames]);
  const gameOrder = useMemo(
    () => [...userGames].sort((a, b) => a.sortOrder - b.sortOrder).map((ug) => ug.gameId),
    [userGames],
  );
  const sidebarGames = useMemo(() => {
    const byId = new Map(games.map((g) => [g.id, g]));
    return gameOrder.map((id) => byId.get(id)).filter((g) => Boolean(g));
  }, [games, gameOrder]);
  useEffect(() => {
    const run = () => {
      qc.prefetchQuery(giftOpts.list(platform));
      qc.prefetchQuery(giftOpts.list());
      qc.prefetchQuery(mediaOpts.userAudio());
      qc.prefetchQuery(ticketOpts.list());
      qc.prefetchQuery(mediaOpts.bugReportCategories());
    };
    if (typeof requestIdleCallback === "function") {
      const id22 = requestIdleCallback(run);
      return () => cancelIdleCallback(id22);
    }
    const id = setTimeout(run, 0);
    return () => clearTimeout(id);
  }, [qc, platform]);
  useEffect(() => preloadLazyViews(), []);
  useEffect(() => {
    const run = () => {
      for (const ug of userGames) {
        qc.prefetchQuery(triggerMappingOpts.list(ug.gameId));
        qc.prefetchQuery(gameCommandOpts.list(ug.gameId));
      }
    };
    if (typeof requestIdleCallback === "function") {
      const id22 = requestIdleCallback(run);
      return () => cancelIdleCallback(id22);
    }
    const id = setTimeout(run, 0);
    return () => clearTimeout(id);
  }, [qc, userGames]);
  const viewGameId = getActiveGameId(view);
  useEffect(() => {
    window.api.updatePresenceView(view.kind, viewGameId);
  }, [view.kind, viewGameId]);
  useEffect(() => {
    const player = createTtsPlayer({ onIssue: (issue) => window.api.reportTtsPlaybackIssue(issue) });
    const off = window.api.onTtsPlay((clip) => player.enqueue(clip));
    return () => {
      off();
      player.dispose();
    };
  }, []);
  useEffect(() => {
    if (changelogs === undefined || changelogs.length === 0) return;
    const latest = changelogs[0];
    const lastSeen = localStorage.getItem(CHANGELOG_STORAGE_KEY);
    const relevant = (r) => !r.target || r.target === "desktop" || userGameIds.has(r.target);
    if (lastSeen !== latest.version || hasWelcomeReleases(changelogs, relevant)) {
      setShownChangelogs([latest]);
      setChangelogMode("welcome");
      setShowChangelog(true);
    }
  }, [changelogs, userGameIds]);
  const handleShowChangelog = useCallback(() => {
    if (changelogs && changelogs.length > 0) {
      setShownChangelogs(changelogs);
      setChangelogMode("all");
      setShowChangelog(true);
    }
  }, [changelogs]);
  const handleDismissChangelog = () => {
    const latestShown = shownChangelogs[0]?.version;
    if (latestShown) localStorage.setItem(CHANGELOG_STORAGE_KEY, latestShown);
    setShowChangelog(false);
  };
  const handleSelectGame = useCallback(
    (game2) => {
      prefetchGamePage(qc, game2.id, userGameIds.has(game2.id));
      navigate({ kind: "game-info", game: game2 });
    },
    [qc, navigate, userGameIds],
  );
  const allowedGameIds = me.planDetails?.allowedGameIds;
  const handleAddGame = useCallback(
    async (game2) => {
      if (game2.source !== "local-manifest" && allowedGameIds && !allowedGameIds.includes(game2.id)) return;
      await addGame(game2.id);
    },
    [allowedGameIds, addGame],
  );
  const handleRemoveGame = useCallback(
    async (gameId) => {
      removeGame(gameId);
    },
    [removeGame],
  );
  const handleQuietNavigate = useCallback((page) => navigate({ kind: page }), [navigate]);
  const handleQuietOpenLucky = useCallback((widgetKind) => navigate({ kind: "lucky", widgetKind }), [navigate]);
  const handleSetLiveHandle = useCallback(() => setForceLiveModal(true), []);
  const handleUsernameUpdated = useCallback(
    (_identity) => {
      void qc.invalidateQueries({ queryKey: authKeys.me() });
    },
    [qc],
  );
  const bugReportGameId = "game" in view ? view.game.id : null;
  // Bug reports go to the HypeMyStream team's cloud; the self-hosted build has no button for them.
  const selfHosted = me.user.localDevelopment === true;
  const bugReportButton = useMemo(
    () =>
      selfHosted ? null : (
        <BugReportButton
          source={getBugReportSource(view)}
          activeGameId={bugReportGameId}
          onMessageTeam={() => navigate({ kind: "support" })}
        />
      ),
    [selfHosted, view, bugReportGameId, navigate],
  );
  const playableGames = useMemo(
    () =>
      sidebarGames.filter(
        (g) => !g.state?.startsWith("locked") && (allowedGameIds ? allowedGameIds.includes(g.id) : true),
      ),
    [sidebarGames, allowedGameIds],
  );
  const mainContent = (
    <MainContent
      view={view}
      me={me}
      handle={handle2}
      platform={platform}
      userGameIds={userGameIds}
      availableGiftRegions={availableGiftRegions}
      navigate={navigate}
      onSelectGame={handleSelectGame}
      onAddGame={handleAddGame}
      onRemoveGame={handleRemoveGame}
      onUsernameUpdated={handleUsernameUpdated}
      onShowChangelog={handleShowChangelog}
    />
  );
  const overlays = (
    <>
      {isNavigating && (
        <div className="nav-loading-overlay" aria-hidden="true">
          <div className="app-boot__spinner" />
        </div>
      )}
      {showChangelog && (
        <ChangelogModal
          releases={shownChangelogs}
          mode={changelogMode}
          onClose={handleDismissChangelog}
          onSeeAll={() => navigate({ kind: "news" })}
          onOpenGame={(gameId) => {
            const game2 = games.find((g) => g.id === gameId);
            if (game2) handleSelectGame(game2);
          }}
        />
      )}
      {!giftSetupHandled && needsGiftSetup && (
        <GiftRegionSetupModal
          needsUsername={!tiktokHandle}
          regions={availableGiftRegions}
          askedBefore={me.giftSettings?.dismissedAt != null}
          onComplete={() => {
            setGiftSetupHandled(true);
            setDismissedLivePrompt(true);
            void qc.invalidateQueries({ queryKey: authKeys.me() });
          }}
          onUnlisted={() => {
            setGiftSetupHandled(true);
            setDismissedLivePrompt(true);
            void qc.invalidateQueries({ queryKey: authKeys.me() });
          }}
          onLater={() => setGiftSetupHandled(true)}
        />
      )}
      {(forceLiveModal || (!dismissedLivePrompt && !handle2)) && (giftSetupHandled || !needsGiftSetup) && (
        <LiveHandleModal
          onComplete={(_identity) => {
            qc.invalidateQueries({ queryKey: authKeys.me() });
            setDismissedLivePrompt(true);
            setForceLiveModal(false);
          }}
          onSkip={() => {
            setDismissedLivePrompt(true);
            setForceLiveModal(false);
          }}
          onOpenSettings={() => {
            setForceLiveModal(false);
            navigate({ kind: "settings" });
          }}
        />
      )}
      {showUpgrade && <UpgradeModal onClose={() => setShowUpgrade(false)} />}
      {showCatalogChanges && catalogChanges && (
        <GiftCatalogChangeModal
          added={catalogChanges.added}
          removed={catalogChanges.removed}
          onClose={closeCatalogChanges}
          onSwapGift={(drive) => {
            closeCatalogChanges();
            const game2 = drive.gameId ? games.find((g) => g.id === drive.gameId) : undefined;
            if (game2) handleSelectGame(game2);
            else
              navigate({
                kind: drive.kind === "sound" ? "soundboard" : drive.kind === "webhook" ? "webhooks" : "jumpscare",
              });
          }}
        />
      )}
      {bugReportButton}
      {luckyWidgets && <LuckyNoticeToasts />}
      <MuteWheelNotices />
      {luckyWidgets && <LuckyQueueSync />}
    </>
  );
  return (
    <GameConnectionProvider>
      <UpgradeContext.Provider value={upgradeContextValue}>
        {titleBar}
        <LiveGameProvider
          libraryGames={playableGames}
          handle={handle2}
          platform={platform}
          onSetLiveHandle={handleSetLiveHandle}
        >
          <div className="ql-shell">
            <QuietTopBar
              activeTab={getQuietTab(view, userGameIds)}
              activePage={getQuietPage(view)}
              handle={handle2}
              platform={platform}
              unreadTicketCount={unreadTicketCount}
              version={appVersion ?? undefined}
              onNavigate={handleQuietNavigate}
              onSetLiveHandle={handleSetLiveHandle}
              onLogout={onLogout}
              onShowChangelog={handleShowChangelog}
              onOpenLucky={handleQuietOpenLucky}
              luckyActive={view.kind === "lucky"}
            />
            <ConnectionStrip />
            <div className="app-shell">
              {mainContent}
              {overlays}
            </div>
          </div>
        </LiveGameProvider>
      </UpgradeContext.Provider>
    </GameConnectionProvider>
  );
}

function prefetchGamePage(qc, gameId, inLibrary) {
  void qc.prefetchQuery(gameCommandOpts.list(gameId));
  if (inLibrary) void qc.prefetchQuery(triggerMappingOpts.list(gameId));
}
const MainContent = memo(function MainContent2({
  view,
  me,
  handle: handle2,
  platform,
  userGameIds,
  availableGiftRegions,
  navigate,
  onSelectGame,
  onAddGame,
  onRemoveGame,
  onUsernameUpdated,
  onShowChangelog,
}) {
  const t2 = useT();
  const paymentsEnabled = usePaymentsEnabled();
  const isCatalogView = view.kind === "library" || (view.kind === "game-info" && !userGameIds.has(view.game.id));
  const goToDashboard = useCallback(() => navigate({ kind: "dashboard" }), [navigate]);
  const isOwnedGamePage = view.kind === "game-info" && userGameIds.has(view.game.id);
  const isQuietOwnPage = QUIET_OWN_PAGES.has(view.kind) || view.kind === "banner-overlay-editor";
  const legacyInQuiet = view.kind !== "dashboard" && !isCatalogView && !isOwnedGamePage && !isQuietOwnPage;
  const body = (
    <>
      {view.kind !== "dashboard" && view.kind !== "game-info" && view.kind !== "library" && !isQuietOwnPage && (
        <button type="button" className="quiet-back" onClick={() => navigate(getBackTarget(view))}>
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10 3L5 8l5 5" />
          </svg>
          {t2("Back")}
        </button>
      )}
      <PageBoundary
        enabled
        title={quietPageTitle(view, t2)}
        resetKey={view.kind === "game-info" ? `game:${view.game.id}` : view.kind}
        onBack={view.kind === "dashboard" ? undefined : () => navigate(getBackTarget(view))}
        backLabel={t2("Back")}
      >
        <Suspense fallback={<MainContentSkeleton />}>
          {view.kind === "dashboard" && (
            <QuietHome
              onOpenGame={onSelectGame}
              onAddGame={onAddGame}
              onNavigate={(page) => navigate({ kind: page })}
              onOpenLucky={(widgetKind) => navigate({ kind: "lucky", widgetKind })}
              onOpenMuteWheel={() => navigate({ kind: "mute-wheel" })}
            />
          )}
          {view.kind === "library" && <QuietLibrary onSelectGame={onSelectGame} onAddGame={onAddGame} />}
          {view.kind === "game-info" && !userGameIds.has(view.game.id) && (
            <QuietDiscoveryPage
              key={view.game.id}
              game={view.game}
              onBack={() => navigate({ kind: "library" })}
              onAdd={onAddGame}
            />
          )}
          {view.kind === "game-info" && userGameIds.has(view.game.id) && (
            <GameInfoPage
              game={view.game}
              isInLibrary={userGameIds.has(view.game.id)}
              handle={handle2}
              platform={platform}
              onBack={() => navigate({ kind: "library" })}
              onAdd={onAddGame}
              onRemove={onRemoveGame}
              onConfigure={onSelectGame}
              onOpenBannerOverlay={(game2, cardId) => navigate({ kind: "banner-overlay-editor", game: game2, cardId })}
              openNewMapping={view.openNewMapping === true}
              onNewMappingOpened={() => navigate({ kind: "game-info", game: view.game })}
            />
          )}
          {view.kind === "banner-overlay-editor" && (
            <QuietBannerEditor
              key={`${view.game.id}:${view.cardId ?? ""}`}
              game={view.game}
              initialCardId={view.cardId ?? null}
              onBack={() => navigate({ kind: "game-info", game: view.game })}
              onAddGiftEvent={() => navigate({ kind: "game-info", game: view.game, openNewMapping: true })}
              paymentsEnabled={paymentsEnabled}
            />
          )}
          {view.kind === "mapping-config" && (
            <MappingConfig
              gameId={view.game.id}
              gameName={view.game.name}
              onBack={() => navigate({ kind: "game-info", game: view.game })}
            />
          )}
          {view.kind === "media" && <MediaView mediaFilesAllowed={me.planDetails?.mediaFilesAllowed ?? 20} />}
          {(view.kind === "soundboard" || view.kind === "jumpscare") && (
            <QuietSoundsPage
              focus={view.kind}
              onOpenAudioSettings={() => navigate({ kind: "settings" })}
              onSwitch={(focus) => navigate({ kind: focus })}
            />
          )}
          {view.kind === "webhooks" && <QuietWebhooksPage onBack={goToDashboard} />}
          {view.kind === "tts" && <QuietTtsPage onOpenSettings={() => navigate({ kind: "settings" })} />}
          {view.kind === "overlays" && <QuietOverlaysPage />}
          {view.kind === "likes-goal-editor" && (
            <LikesGoalEditorView
              overlayId={view.overlayId}
              elementId={view.elementId}
              onBack={() => navigate({ kind: "overlays" })}
            />
          )}
          {(view.kind === "support" || view.kind === "support-ticket") && (
            <QuietSupportPage
              ticketId={view.kind === "support-ticket" ? view.ticketId : null}
              onOpenTicket={(ticketId) => navigate({ kind: "support-ticket", ticketId })}
              onCloseTicket={() => navigate({ kind: "support" })}
              onBack={() => navigate({ kind: "dashboard" })}
            />
          )}
          {view.kind === "mute-wheel" && <QuietMuteWheelPage onBack={goToDashboard} />}
          {view.kind === "news" && (
            <QuietNewsPage
              onOpenGame={onSelectGame}
              onAddGame={onAddGame}
              onBack={goToDashboard}
              onBrowseGames={() => navigate({ kind: "library" })}
            />
          )}
          {view.kind === "lucky" && (
            <LuckyGate onFallback={goToDashboard}>
              <LuckyWidgetView
                key={view.widgetKind}
                widgetKind={view.widgetKind}
                initialGameId={view.gameId}
                onBack={goToDashboard}
                onOpenKind={(widgetKind) => navigate({ kind: "lucky", widgetKind })}
              />
            </LuckyGate>
          )}
          {view.kind === "settings" && (
            <QuietSettingsPage
              userEmail={me.user.email}
              localDevelopment={me.user.localDevelopment === true}
              handle={handle2}
              availableGiftRegions={availableGiftRegions}
              onUsernameUpdated={onUsernameUpdated}
              onShowChangelog={onShowChangelog}
              onBack={goToDashboard}
              onOpenNews={() => navigate({ kind: "news" })}
            />
          )}
        </Suspense>
      </PageBoundary>
    </>
  );
  return (
    <main className={`main-content${isCatalogView ? " main-content--catalog" : ""}`}>
      <div className={legacyInQuiet ? "ql-legacy" : "main-body"}>{body}</div>
    </main>
  );
});
