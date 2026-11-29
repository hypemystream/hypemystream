import "../../../assets/QuietOverlaysPage-qBpkBYWk.css";
import { useState, useCallback, useMemo } from "react";
import { useActivePlatform } from "../../../data/live";
import { usePaymentsEnabled } from "../../../data/payments";
import {
  useStreamOverlays,
  useStreamOverlaysLive,
  useCreateStreamOverlay,
  useCacheOverlay,
  patchStreamOverlay,
  STREAM_OVERLAYS_NEEDS_RESTART,
} from "../../../data/stream-overlays";
import { notify } from "../../../lib/toast";
import { useUpgrade } from "../../UpgradeModal";
import { useLiveGame } from "../LiveGameContext";
import { QsSaveError, QsPanelLoading, QsPanelError } from "../system/InlineStates";
import { EmptyStart } from "./EmptyStart";
import { KindEditor } from "./KindEditor";
import { LikeGoalEditor } from "./OverlayEditor";
import { OverlayList } from "./OverlayList";
import { TypePicker } from "./TypePicker";
import { OverlayAccessProvider } from "./access";
import { OVERLAY_TYPE_META } from "./catalog";
import { OvlIcon } from "./icons";
import { readSelectedOverlay, storeSelectedOverlay, isGoalOverlay } from "./model";
import { OvlDesignStyles } from "./parts";
import { useT } from "@hms/i18n/react";
import { FULL_STREAM_OVERLAY_ACCESS, STREAM_OVERLAY_MAX_PER_USER } from "@hms/stream-overlays";

export function SavedState({ status, onRetry }) {
  const t = useT();
  if (status === "error") return <QsSaveError onRetry={onRetry} />;
  return (
    <output className="ovl-saved">
      {status === "saving" ? (
        <>
          <span className="ovl-spin" />
          {t("Saving…")}
        </>
      ) : (
        <>
          <OvlIcon name="check" size={15} />
          {t("Saved automatically")}
        </>
      )}
    </output>
  );
}

export function OverlaysPageView({
  overlays,
  limit,
  linkBase,
  liveGame,
  libraryGames,
  platform,
  live,
  onCreate,
  creating,
  initial,
  initialSelectedId,
  access = FULL_STREAM_OVERLAY_ACCESS,
  onUpgrade,
}) {
  const t = useT();
  const [selectedId, setSelectedId] = useState(() => initialSelectedId ?? readSelectedOverlay());
  const [status, setStatus] = useState({
    status: "idle",
    retry: () => {},
  });
  const onStatus = useCallback((s, retry) => setStatus({ status: s, retry }), []);
  const selected = overlays.find((o) => o.id === selectedId) ?? overlays[0] ?? null;
  const art = liveGame?.bannerUrl ?? liveGame?.posterUrl ?? libraryGames[0]?.bannerUrl ?? null;
  const select = (id) => {
    setSelectedId(id);
    storeSelectedOverlay(id);
  };
  const [picking, setPicking] = useState(initial?.picker ?? false);
  const create = async (type) => {
    setPicking(false);
    const id = await onCreate(type);
    if (id) select(id);
  };
  const accessValue = useMemo(() => ({ access, onUpgrade }), [access, onUpgrade]);
  return (
    <OverlayAccessProvider value={accessValue}>
      <div className="ovl-page">
        <header className="ovl-phead">
          <h1>{t("Overlays")}</h1>
          <span className="ovl-wip" title={t("We're rebuilding overlays one type at a time")}>
            <OvlIcon name="wand" />
            {t("Work in progress")}
          </span>
          <span className="ovl-lede">
            {t(
              "Each overlay has its own link. Add it once to OBS or TikTok LIVE Studio, then change it here any time.",
            )}
          </span>
          {overlays.length > 0 && <SavedState status={status.status} onRetry={status.retry} />}
        </header>
        <div className="ovl-main">
          <OverlayList
            overlays={overlays}
            selectedId={selected?.id ?? null}
            onSelect={select}
            onCreate={(type) => void create(type)}
            onBrowse={() => setPicking(true)}
            creating={creating}
            limitReached={overlays.length >= limit}
            art={art}
          />
          {selected && !isGoalOverlay(selected) ? (
            <KindEditor
              key={selected.id}
              overlay={selected}
              live={live}
              platform={platform}
              linkBase={linkBase}
              art={art}
              onStatus={onStatus}
              onDeleted={() => setSelectedId(overlays.find((o) => o.id !== selected.id)?.id ?? null)}
              onSelect={select}
              initial={initial}
            />
          ) : selected && isGoalOverlay(selected) ? (
            <LikeGoalEditor
              key={selected.id}
              overlay={selected}
              libraryGames={libraryGames}
              liveGame={liveGame}
              live={live}
              platform={platform}
              linkBase={linkBase}
              art={art}
              onStatus={onStatus}
              onDeleted={() => setSelectedId(overlays.find((o) => o.id !== selected.id)?.id ?? null)}
              onSelect={select}
              initial={initial}
            />
          ) : (
            <EmptyStart
              art={art}
              onCreate={(type) => void create(type)}
              onBrowse={() => setPicking(true)}
              creating={creating}
            />
          )}
        </div>
        {picking && (
          <TypePicker
            onPick={(type) => void create(type)}
            onClose={() => setPicking(false)}
            disabled={creating || overlays.length >= limit}
          />
        )}
      </div>
    </OverlayAccessProvider>
  );
}

export function QuietOverlaysPage() {
  const t = useT();
  const list = useStreamOverlays();
  const { liveGame, libraryGames } = useLiveGame();
  const platform = useActivePlatform();
  const live = useStreamOverlaysLive();
  const createMutation = useCreateStreamOverlay();
  const cache = useCacheOverlay();
  const paymentsEnabled = usePaymentsEnabled();
  const { openUpgrade } = useUpgrade();
  const startWords = (type) => {
    switch (type) {
      case "like_goal":
        return { label: t("Likes") };
      case "share_goal":
        return { label: t("Shares") };
      case "follower_goal":
        return { label: t("Followers") };
      case "coin_goal":
        return { label: t("Coins") };
      case "follower_alert":
        return { style: { template: t("{name} just followed!") } };
      case "top_gifter":
        return { style: { title: t("Top gifter") } };
      case "top_gifters":
        return { style: { title: t("Top gifters") } };
      case "top_liker":
        return { style: { title: t("Top liker") } };
      case "top_likers":
        return { style: { title: t("Top likers") } };
      case "top_gift":
        return { style: { title: t("Top gift") } };
      case "top_streak":
        return { style: { title: t("Top streak") } };
      case "last_gifter":
        return { style: { title: t("Last gift") } };
      case "last_follower":
        return { style: { title: t("Last follower") } };
      case "last_sharer":
        return { style: { title: t("Last share") } };
      case "coin_jar":
      case "gift_rain":
      case "balloon_pop":
        return {};
      case "king_of_the_hill":
        return { style: { title: t("King of the hill") } };
      default:
        return { style: { title: t("Last like") } };
    }
  };
  const onCreate = async (type) => {
    const taken = new Set((list.data?.overlays ?? []).map((o) => o.name));
    const base = t(OVERLAY_TYPE_META[type].name);
    let name = base;
    for (let n = 2; taken.has(name); n++) name = `${base} ${n}`;
    const words = startWords(type);
    try {
      const overlay = await createMutation.mutateAsync({ type, name, ...(words.label ? { label: words.label } : {}) });
      if (words.style) {
        try {
          cache(await patchStreamOverlay(overlay.id, { style: words.style }));
        } catch {}
      }
      return overlay.id;
    } catch (err) {
      const code = err?.code;
      const limit = list.data?.limit ?? STREAM_OVERLAY_MAX_PER_USER;
      const planLimit = limit < STREAM_OVERLAY_MAX_PER_USER && paymentsEnabled;
      notify.error(
        code === "LIMIT_REACHED"
          ? planLimit
            ? t("You've reached your plan's overlay limit ({n})", { n: limit })
            : t("You have {n} overlays, the most you can make", { n: limit })
          : t("Couldn't make the overlay"),
        {
          description:
            code === "LIMIT_REACHED"
              ? planLimit
                ? t("Upgrade for more, or delete one to make another.")
                : t("Delete one to make another.")
              : t("Check your connection and try again."),
        },
      );
      return null;
    }
  };
  const art = liveGame?.bannerUrl ?? liveGame?.posterUrl ?? null;
  const restart = list.error?.code === STREAM_OVERLAYS_NEEDS_RESTART;
  return (
    <div className="ovl">
      <OvlDesignStyles />
      {art && (
        <div className="ovl-ambient" aria-hidden="true">
          <img src={art} alt="" draggable={false} />
        </div>
      )}
      {list.isPending ? (
        <div className="ovl-page">
          <header className="ovl-phead">
            <h1>{t("Overlays")}</h1>
          </header>
          <QsPanelLoading rows={5} label={t("Loading your overlays…")} />
        </div>
      ) : list.isError ? (
        <div className="ovl-page">
          <header className="ovl-phead">
            <h1>{t("Overlays")}</h1>
          </header>
          <div className="ovl-state">
            <QsPanelError
              title={restart ? t("Restart HypeMyStream to finish updating") : t("Couldn't load your overlays")}
              body={
                restart
                  ? t("The new overlays need the app to restart once.")
                  : t("Check your connection, then try again.")
              }
              error={list.error}
              onRetry={() => void list.refetch()}
              retrying={list.isFetching}
            />
          </div>
        </div>
      ) : (
        <OverlaysPageView
          overlays={list.data.overlays}
          limit={list.data.limit}
          linkBase={list.data.linkBase}
          liveGame={liveGame}
          libraryGames={libraryGames}
          platform={platform}
          live={live}
          onCreate={onCreate}
          creating={createMutation.isPending}
          access={list.data.access}
          onUpgrade={paymentsEnabled ? openUpgrade : undefined}
        />
      )}
    </div>
  );
}
