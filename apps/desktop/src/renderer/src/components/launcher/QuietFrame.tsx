import { useEffect, memo, useLayoutEffect, useState, useRef, useCallback } from "react";
import { authOpts } from "../../data/auth";
import { useFeatureFlag } from "../../data/feature-flags";
import {
  useLiveStats,
  useLiveStatus,
  useLiveAvatar,
  useSetLiveHandle,
  LIVE_CAPABILITIES,
  platformLabel,
} from "../../data/live";
import { usePaymentsEnabled } from "../../data/payments";
import { useInstallUpdate } from "../../data/system";
import { useGameConnection } from "../../hooks/useGameConnection";
import { notify } from "../../lib/toast";
import { useUpgrade } from "../UpgradeModal";
import { useLiveGame } from "./LiveGameContext";
import { posterArt } from "./art";
import { AccountMenuItems } from "./chrome/AccountMenu";
import { ChromePopover } from "./chrome/ChromePopover";
import { HandleForm } from "./chrome/HandlePopover";
import { useChromeNotices, NoticeRailView } from "./chrome/NoticeRail";
import { SwitchMenuView } from "./chrome/SwitchMenu";
import { TopBarView } from "./chrome/TopBar";
import { CxIcon } from "./chrome/icons";
import { noticeActions, capsuleKind } from "./chrome/model";
import { useT } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

export function UpdateChip({ update, onClick }) {
  const t2 = useT();
  const label2 =
    update.kind === "ready"
      ? t2("Restart to update")
      : update.kind === "downloading"
        ? t2("Updating {percent}%", { percent: update.percent })
        : t2("Update failed");
  return (
    <button
      type="button"
      className={`qlc-uchip${update.kind === "failed" ? " is-fail" : ""}`}
      title={update.kind === "ready" ? t2("Restart to update to v{version}", { version: update.version }) : label2}
      aria-label={label2}
      onClick={onClick}
    >
      {update.kind === "ready" ? (
        <span className="qlc-uring is-done" aria-hidden="true">
          <CxIcon name="restart" size={13} />
        </span>
      ) : update.kind === "downloading" ? (
        <span className="qlc-uring" style={{ "--p": update.percent }} aria-hidden="true" />
      ) : (
        <span className="qlc-uring is-fail" aria-hidden="true">
          <CxIcon name="alert" size={13} />
        </span>
      )}
      <span className="qlc-uw ql-num">{label2}</span>
    </button>
  );
}

export function useDismiss(open, ref, close) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (e) => {
      if (!ref.current?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, ref, close]);
}

export function SwitchGameMenu({ align, direction = "down", onClose, onBrowse }) {
  const { liveGame, libraryGames, isConnected, isRouted, setLiveGame, live } = useLiveGame();
  const { connectedGames } = useGameConnection();
  const running2 = new Set(connectedGames.map((g) => g.gameId));
  const ordered = liveGame ? [liveGame, ...libraryGames.filter((g) => g.id !== liveGame.id)] : libraryGames;
  return (
    <SwitchMenuView
      games={ordered.map((g) => ({ id: g.id, name: g.name, art: posterArt(g), running: running2.has(g.id) }))}
      currentId={liveGame?.id ?? null}
      isLive={isConnected && isRouted}
      inSession={live.state !== "disconnected"}
      align={align}
      direction={direction}
      onPick={(gameId) => {
        onClose();
        if (gameId !== liveGame?.id || !isRouted) setLiveGame(gameId);
      }}
      onBrowse={() => {
        onClose();
        onBrowse();
      }}
    />
  );
}

export function useGoLive() {
  return useLiveGame().live;
}

const ACCOUNT_PAGES = new Set(["settings", "support", "webhooks", "news"]);

export const QuietTopBar = memo(function QuietTopBar2({
  activeTab,
  activePage,
  handle: handle2,
  platform,
  unreadTicketCount,
  version,
  onNavigate,
  onLogout,
  onShowChangelog,
  onOpenLucky,
  luckyActive = false,
}) {
  const t2 = useT();
  const luckyOn = useFeatureFlag("lucky.widgets");
  const { data: stats } = useLiveStats();
  const { data: liveStatus } = useLiveStatus();
  const avatarUrl = useLiveAvatar(platform, handle2);
  const { data: me } = useQuery(authOpts.me());
  const paymentsEnabled = usePaymentsEnabled();
  const { openUpgrade } = useUpgrade();
  const { liveGame, libraryGames, justSwitched, switchError, noEventsForLiveGame, live } = useLiveGame();
  const { connectedGames } = useGameConnection();
  const setLiveHandle = useSetLiveHandle();
  const { mutate: installUpdate } = useInstallUpdate();
  const notices = useChromeNotices();
  useLayoutEffect(() => noticeActions.barMounted(), []);
  const [switchOpen, setSwitchOpen] = useState(false);
  const [handleAnchor, setHandleAnchor] = useState(null);
  const [accountAnchor, setAccountAnchor] = useState(null);
  const switchWrapRef = useRef(null);
  const closeSwitch = useCallback(() => setSwitchOpen(false), []);
  const closeHandle = useCallback(() => setHandleAnchor(null), []);
  const closeAccount = useCallback(() => setAccountAnchor(null), []);
  useDismiss(switchOpen, switchWrapRef, closeSwitch);
  const error2 =
    live.error ?? (live.state === "disconnected" && !live.isConnecting ? (liveStatus?.message ?? null) : null);
  const kind = capsuleKind(live, handle2, error2);
  const locked = live.state !== "disconnected" || live.isConnecting;
  const giftUnit = stats?.giftValueUnit ?? LIVE_CAPABILITIES[platform].giftValueUnit;
  const openHandle = useCallback((el) => {
    setSwitchOpen(false);
    setAccountAnchor(null);
    setHandleAnchor(el.closest(".ql-topbar")?.querySelector(".qlc-hchip") ?? el);
  }, []);
  const onChip = () => {
    if (notices.chip?.kind === "ready") installUpdate();
    else noticeActions.promote();
  };
  const posters = libraryGames
    .map((g) => g.posterUrl ?? null)
    .filter((src) => Boolean(src))
    .slice(0, 5);
  return (
    <>
      <TopBarView
        activeTab={activeTab}
        onUpgrade={paymentsEnabled && me?.user.roles && !me.user.roles.includes("pro") ? openUpgrade : undefined}
        version={version}
        capsule={{
          kind,
          platform,
          handle: handle2,
          error: error2,
          isEnding: live.isEnding,
          startedAt: stats?.startedAt ?? null,
          giftValue: live.isLive && stats && stats.giftValueUnit !== "none" ? stats.giftValue : null,
          giftUnit,
        }}
        capsuleActions={{ onGoLive: live.goLive, onEndLive: live.endLive, onEditHandle: openHandle }}
        dock={{
          platform,
          handle: handle2,
          locked,
          editing: handleAnchor !== null,
          game: liveGame
            ? {
                id: liveGame.id,
                name: liveGame.name,
                art: posterArt(liveGame),
                running: connectedGames.some((g) => g.gameId === liveGame.id),
              }
            : null,
          switched: justSwitched,
          switchError,
          noEvents: noEventsForLiveGame,
          switchOpen,
        }}
        dockActions={{
          onEditHandle: openHandle,
          onToggleSwitch: () => setSwitchOpen((open) => !open),
          onAddGame: () => onNavigate("library"),
        }}
        switchMenu={
          switchOpen ? (
            <SwitchGameMenu align="right" onClose={closeSwitch} onBrowse={() => onNavigate("library")} />
          ) : null
        }
        switchWrapRef={switchWrapRef}
        chip={notices.chip}
        onChip={onChip}
        account={{
          email: me?.user.email ?? null,
          avatarUrl,
          unread: unreadTicketCount,
          open: accountAnchor !== null,
          active: (activePage !== null && ACCOUNT_PAGES.has(activePage)) || (luckyOn && luckyActive),
        }}
        onToggleAccount={(el) => {
          setSwitchOpen(false);
          setHandleAnchor(null);
          setAccountAnchor((open) => (open ? null : el));
        }}
        onTab={onNavigate}
      />
      {handleAnchor && (
        <ChromePopover
          anchor={handleAnchor}
          align="left"
          kind="dialog"
          label={t2("Your {platform} username", { platform: platformLabel(platform) })}
          className="qlc-fixed qlc-hpop"
          onClose={closeHandle}
        >
          <HandleForm
            platform={platform}
            handle={handle2}
            locked={locked}
            onSave={(input) => setLiveHandle.mutateAsync(input)}
            onDone={() => {
              closeHandle();
              notify.success(t2("Username updated."));
            }}
            onCancel={closeHandle}
            onOpenSettings={() => {
              closeHandle();
              onNavigate("settings");
            }}
          />
        </ChromePopover>
      )}
      {accountAnchor && (
        <ChromePopover
          anchor={accountAnchor}
          align="right"
          kind="menu"
          label={t2("Account")}
          className="qlc-fixed qlc-amenu"
          onClose={closeAccount}
        >
          <AccountMenuItems
            email={me?.user.email ?? null}
            localDevelopment={me?.user.localDevelopment === true}
            avatarUrl={avatarUrl}
            platform={platform}
            handle={handle2}
            unread={unreadTicketCount}
            version={version}
            update={notices.chip}
            onNavigate={(page) => {
              closeAccount();
              onNavigate(page);
            }}
            onOpenLucky={
              luckyOn && onOpenLucky
                ? (kind2) => {
                    closeAccount();
                    onOpenLucky(kind2);
                  }
                : undefined
            }
            onLogout={() => {
              closeAccount();
              onLogout();
            }}
            onUpdate={() => {
              closeAccount();
              onChip();
            }}
          />
        </ChromePopover>
      )}
      <NoticeRailView
        rail={notices.rail}
        update={notices.update}
        banner={notices.banner}
        artSrc={liveGame?.bannerUrl ?? null}
        posters={posters}
        onRestart={() => installUpdate()}
        onSeeChanges={onShowChangelog ?? (() => onNavigate("news"))}
      />
    </>
  );
});
