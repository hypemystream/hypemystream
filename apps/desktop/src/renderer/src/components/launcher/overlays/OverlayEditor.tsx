import { useState, useEffect, useMemo, useCallback, useRef, Suspense } from "react";
import { useLuckyAutosave } from "../../../data/lucky";
import { useGameCommands } from "../../../data/mappings";
import {
  useCacheOverlay,
  saveStreamOverlayGame,
  patchStreamOverlay,
  deleteStreamOverlayGame,
} from "../../../data/stream-overlays";
import { notify } from "../../../lib/toast";
import { platformLabel } from "../../../data/live";
import { EditorHeader } from "./EditorHeader";
import { playOverlaySound } from "./KindTabs";
import { LikeGoalDesignTab } from "./LikeGoalDesignTab";
import { LikeGoalGoalTab } from "./LikeGoalGoalTab";
import { LikeGoalStage } from "./LikeGoalStage";
import { useShownStyle, useOverlayAccess } from "./access";
import { OVERLAY_TYPE_META } from "./catalog";
import { OvlIcon } from "./icons";
import { OTHER_GAMES, goalStripGames, newGameConfig, sampleRoomTotal, previewState } from "./model";
import { useT, useTCatalog, useLocale } from "@hms/i18n/react";
import { GOAL_METRIC, GOAL_QUICK_PICKS, STREAM_OVERLAY_SOURCE_SIZE } from "@hms/stream-overlays";

function useGoalWords(type) {
  const t = useT();
  const metric = GOAL_METRIC[type];
  const quick = GOAL_QUICK_PICKS[metric];
  switch (metric) {
    case "shares":
      return {
        metric,
        icon: "share",
        glyph: "share",
        liveWhere: t("this stream"),
        sourceMore: t("Goals you've already passed never run twice."),
        unit: t("shares"),
        leftTag: t("shares left"),
        more: t("{left} more shares to {goal}"),
        liveCount: t("{n} shares"),
        sourceShort: t("Counts this stream's shares"),
        sourceLong: t("Counts **shares of this stream**. It starts over each time you go LIVE."),
        addEach: t("Shares each new goal adds"),
        quick,
      };
    case "followers":
      return {
        metric,
        icon: "follow",
        glyph: "follow",
        liveWhere: t("this stream"),
        sourceMore: t("Goals you've already passed never run twice."),
        unit: t("followers"),
        leftTag: t("followers left"),
        more: t("{left} more followers to {goal}"),
        liveCount: t("{n} new followers"),
        sourceShort: t("Counts this stream's new followers"),
        sourceLong: t("Counts **new followers this stream**, once each. It starts over each time you go LIVE."),
        addEach: t("Followers each new goal adds"),
        quick,
      };
    case "coins":
      return {
        metric,
        icon: "coin",
        glyph: "coin",
        liveWhere: t("this stream"),
        sourceMore: t("Goals you've already passed never run twice."),
        unit: t("coins"),
        leftTag: t("coins left"),
        more: t("{left} more coins to {goal}"),
        liveCount: t("{n} coins"),
        sourceShort: t("Counts the coins from this stream's gifts"),
        sourceLong: t(
          "Counts **the coins viewers spend on gifts** this stream (TikTok). It starts over each time you go LIVE.",
        ),
        addEach: t("Coins each new goal adds"),
        quick,
      };
    default:
      return {
        metric,
        icon: "heartFill",
        glyph: "heart",
        liveWhere: t("on your LIVE"),
        sourceMore: t("Goals you've already passed never run twice. Other platforms come later."),
        unit: t("likes"),
        leftTag: t("likes left"),
        more: t("{left} more likes to {goal}"),
        liveCount: t("{n} likes"),
        sourceShort: t("Counts your TikTok LIVE's total likes"),
        sourceLong: t("Counts your **TikTok LIVE's total likes**, the same number TikTok shows."),
        addEach: t("Likes each new goal adds"),
        quick,
      };
  }
}
function combineStatus(...statuses) {
  if (statuses.includes("error")) return "error";
  if (statuses.includes("saving")) return "saving";
  if (statuses.includes("saved")) return "saved";
  return "idle";
}
function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.innerWidth < 1300);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 1300);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return narrow;
}
function EventName({ gameId, commandId, commandCode }) {
  const tCatalog = useTCatalog();
  const { data: commands } = useGameCommands(gameId);
  const command = commands.find((c) => c.id === commandId) ?? commands.find((c) => c.code === commandCode);
  return <>{command ? tCatalog(command.name) : commandCode}</>;
}
function GameScope({ overlay, gameId, onStatus, children }) {
  const cache = useCacheOverlay();
  const server = useMemo(
    () => (gameId ? (overlay.games.find((g) => g.gameId === gameId)?.config ?? null) : null),
    [overlay.games, gameId],
  );
  const save = useCallback(
    async (value) => {
      if (!value || !gameId) return;
      cache(await saveStreamOverlayGame(overlay.id, gameId, value));
    },
    [cache, gameId, overlay.id],
  );
  const autosave = useLuckyAutosave(server, save);
  const { status, flush, setDraft } = autosave;
  useEffect(() => onStatus(status, () => void flush()), [flush, onStatus, status]);
  const patch = useCallback((p) => setDraft((current) => (current ? { ...current, ...p } : current)), [setDraft]);
  return <>{children(autosave.draft, patch)}</>;
}

export function LikeGoalEditor({
  overlay,
  libraryGames,
  liveGame,
  live,
  platform,
  linkBase,
  art,
  onStatus,
  onDeleted,
  onSelect,
  initial,
}) {
  const t = useT();
  const locale = useLocale();
  const cache = useCacheOverlay();
  const narrow = useNarrow();
  const words = useGoalWords(overlay.type);
  const isLikes = overlay.type === "like_goal";
  const server = useMemo(
    () => ({
      name: overlay.name,
      enabled: overlay.enabled,
      style: overlay.style,
      defaultConfig: overlay.defaultConfig,
    }),
    [overlay.name, overlay.enabled, overlay.style, overlay.defaultConfig],
  );
  const saveOverlay = useCallback(
    async (value) => {
      const patch = {
        name: value.name.trim() || overlay.name,
        enabled: value.enabled,
        style: value.style,
        defaultConfig: value.defaultConfig,
      };
      cache(await patchStreamOverlay(overlay.id, patch));
    },
    [cache, overlay.id, overlay.name],
  );
  const draft = useLuckyAutosave(server, saveOverlay);
  const d = draft.draft;
  const setStyle = (patch) => draft.setDraft((cur) => ({ ...cur, style: { ...cur.style, ...patch } }));
  const setDefaults = (patch) =>
    draft.setDraft((cur) => ({ ...cur, defaultConfig: { ...cur.defaultConfig, ...patch } }));
  const gameStatus = useRef({ status: "idle", retry: () => {} });
  const [gameStatusTick, setGameStatusTick] = useState(0);
  const onGameStatus = useCallback((status, retry) => {
    gameStatus.current = { status, retry };
    setGameStatusTick((n) => n + 1);
  }, []);
  const overlayFlush = draft.flush;
  useEffect(() => {
    const combined = combineStatus(draft.status, gameStatus.current.status);
    onStatus(combined, () => {
      void overlayFlush();
      gameStatus.current.retry();
    });
  }, [draft.status, gameStatusTick, onStatus, overlayFlush]);
  const liveGameId = liveGame?.id ?? null;
  const [target, setTarget] = useState(() =>
    liveGameId
      ? { kind: "game", gameId: liveGameId }
      : overlay.games[0]
        ? { kind: "game", gameId: overlay.games[0].gameId }
        : OTHER_GAMES,
  );
  const seenLiveGameId = useRef(liveGameId);
  useEffect(() => {
    if (liveGameId === seenLiveGameId.current) return;
    seenLiveGameId.current = liveGameId;
    if (liveGameId) setTarget({ kind: "game", gameId: liveGameId });
  }, [liveGameId]);
  const [tab, setTab] = useState(initial?.tab === "goal" ? "goal" : "design");
  const [gallery, setGallery] = useState(initial?.gallery ?? false);
  const [view, setView] = useState("game");
  const [celebrate, setCelebrate] = useState(0);
  const liveEntry = live.overlays[overlay.id];
  const completions = liveEntry?.completions ?? 0;
  const seenCompletions = useRef(completions);
  useEffect(() => {
    if (completions > seenCompletions.current) setCelebrate((n) => n + 1);
    seenCompletions.current = completions;
  }, [completions]);
  const strip = goalStripGames(overlay, libraryGames, liveGameId);
  const gameOf = (gameId) => libraryGames.find((g) => g.id === gameId) ?? (liveGame?.id === gameId ? liveGame : null);
  const createGame = async (gameId) => {
    try {
      cache(await saveStreamOverlayGame(overlay.id, gameId, newGameConfig(d.defaultConfig)));
      setTarget({ kind: "game", gameId });
      setTab("goal");
    } catch {
      notify.error(t("Couldn't add that game's goal"), { description: t("Check your connection and try again.") });
    }
  };
  const removeGame = async (gameId) => {
    try {
      cache(await deleteStreamOverlayGame(overlay.id, gameId));
    } catch {
      notify.error(t("Couldn't change that game's goal"), { description: t("Check your connection and try again.") });
    }
  };
  const shown = useShownStyle(overlay.type, d.style);
  const { access, onUpgrade } = useOverlayAccess();
  const sourceSize = STREAM_OVERLAY_SOURCE_SIZE;
  const gameName = target.kind === "game" ? (gameOf(target.gameId)?.name ?? null) : null;
  const ownNames = overlay.games.map((g) => gameOf(g.gameId)?.name).filter((x) => Boolean(x));
  const meta =
    ownNames.length === 0
      ? t("One goal for every game")
      : ownNames.length <= 2
        ? t("Its own goal for {games}", {
            games: new Intl.ListFormat(locale, { type: "conjunction" }).format(ownNames),
          })
        : t("Its own goal for {n} games", { n: ownNames.length });
  const countsLikes = platform === "tiktok";
  const liveCount = isLikes
    ? live.live && live.countsLikes && live.roomTotal !== null
      ? live.roomTotal
      : null
    : live.live && liveEntry && "current" in liveEntry.state
      ? liveEntry.state.current
      : null;
  return (
    <EditorHeader
      overlayId={overlay.id}
      name={d.name}
      fallbackName={overlay.name}
      onName={(name) => draft.setDraft((cur) => ({ ...cur, name }))}
      enabled={d.enabled}
      onEnabled={(enabled) => draft.setDraft((cur) => ({ ...cur, enabled }))}
      icon={words.icon}
      typeName={t(OVERLAY_TYPE_META[overlay.type].name)}
      meta={meta}
      linkBase={linkBase}
      sourceSize={sourceSize}
      onDeleted={onDeleted}
      onSelect={onSelect}
      initialGuide={initial?.guide}
    >
      <GameScope
        key={target.kind === "game" ? target.gameId : "other"}
        overlay={overlay}
        gameId={target.kind === "game" ? target.gameId : null}
        onStatus={onGameStatus}
      >
        {(gameConfig, setGame) => {
          const rule = gameConfig ?? d.defaultConfig;
          const label = gameConfig?.label ?? d.defaultConfig.label;
          const streamHasOwn = live.gameId !== null && overlay.games.some((g) => g.gameId === live.gameId);
          const onStream = gameConfig ? target.kind === "game" && target.gameId === live.gameId : !streamHasOwn;
          const shownCount = onStream ? liveCount : null;
          const total = shownCount ?? sampleRoomTotal(rule);
          const state = previewState(rule, label, total);
          const isOther = target.kind === "other" || !gameConfig;
          const targetName = target.kind === "other" ? t("Other games") : (gameName ?? t("This game"));
          const sourceLabel =
            shownCount !== null
              ? t("Live numbers · {game} goal", { game: targetName })
              : t("Preview · {game} goal", { game: targetName });
          const hiddenNote = overlay.locked
            ? onUpgrade
              ? t(
                  "This overlay is past your plan's limit of {n}, so it's hidden on stream. Upgrade, or delete another overlay.",
                  { n: access.maxOverlays },
                )
              : t(
                  "This overlay is past your limit of {n}, so it's hidden on stream. Delete another overlay to show it.",
                  {
                    n: access.maxOverlays,
                  },
                )
            : !d.enabled
              ? t("This overlay is off, so it's hidden on stream.")
              : !isLikes
                ? null
                : live.live && !live.countsLikes
                  ? t("Like goals count TikTok LIVE likes, so this bar is hidden on {platform}.", {
                      platform: platformLabel(platform),
                    })
                  : !countsLikes && !live.live
                    ? t("Like goals count TikTok LIVE likes. On {platform} the bar stays hidden.", {
                        platform: platformLabel(platform),
                      })
                    : null;
          const event = gameConfig?.event ?? null;
          const eventName =
            event && target.kind === "game" ? (
              <Suspense fallback={event.commandCode}>
                <EventName gameId={target.gameId} commandId={event.commandId} commandCode={event.commandCode} />
              </Suspense>
            ) : null;
          return (
            <div className="ovl-ebody">
              <LikeGoalStage
                style={shown}
                state={state}
                rule={rule}
                live={shownCount !== null}
                roomTotal={shownCount}
                art={art}
                view={view}
                onView={setView}
                gallery={gallery}
                onCloseGallery={() => setGallery(false)}
                onPickDesign={(design) => setStyle({ design })}
                celebrateKey={celebrate}
                onCelebrate={() => {
                  setCelebrate((n) => n + 1);
                  playOverlaySound(shown.sound, shown.volume);
                }}
                sourceLabel={sourceLabel}
                sourceSize={sourceSize}
                eventName={eventName}
                gameName={gameName}
                isOther={isOther}
                hiddenNote={hiddenNote}
                words={words}
              />
              <div className="ovl-setcol">
                <div className="ovl-stabs" role="tablist" aria-label={t("Settings")}>
                  <button
                    type="button"
                    role="tab"
                    className="ovl-stab"
                    aria-selected={tab === "design"}
                    onClick={() => setTab("design")}
                  >
                    <OvlIcon name="wand" size={16} />
                    {t("Design")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    className="ovl-stab"
                    aria-selected={tab === "goal"}
                    onClick={() => {
                      setTab("goal");
                      setGallery(false);
                    }}
                  >
                    <OvlIcon name="flag" size={16} />
                    {t("Goal & event")} <span className="ovl-tg">{t("per game")}</span>
                  </button>
                </div>
                {tab === "design" ? (
                  <LikeGoalDesignTab
                    style={shown}
                    onChange={setStyle}
                    state={state}
                    art={art}
                    onSeeBig={() => setGallery(true)}
                    narrow={narrow}
                    words={words}
                  />
                ) : (
                  <LikeGoalGoalTab
                    strip={strip}
                    target={target}
                    onTarget={setTarget}
                    libraryGames={libraryGames}
                    liveGameId={liveGameId}
                    overlayGames={overlay.games}
                    gameConfig={target.kind === "game" ? gameConfig : null}
                    onGameChange={setGame}
                    defaultConfig={d.defaultConfig}
                    onDefaultChange={setDefaults}
                    onCreateGame={(gameId) => void createGame(gameId)}
                    onRemoveGame={(gameId) => void removeGame(gameId)}
                    sample={state}
                    words={words}
                  />
                )}
              </div>
            </div>
          );
        }}
      </GameScope>
    </EditorHeader>
  );
}
