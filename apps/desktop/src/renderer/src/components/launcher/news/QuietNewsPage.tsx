import "../../../assets/QuietNewsPage-ulGKL3fs.css";
import { useSyncExternalStore, useState, useEffect, useCallback, useMemo } from "react";
import { useMe } from "../../../data/auth";
import { useGames, useUserGames } from "../../../data/games";
import { useNews, useChangelogs } from "../../../data/media";
import { useAppVersion } from "../../../data/system";
import { useLiveGame } from "../LiveGameContext";
import { NewsPage } from "./NewsPage";
import { lastVisitBaseline, readLastVisit, writeLastVisit } from "./news-model";
import { useT } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

export function subscribeOnline(cb) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine);
}

export function appInfo(t, version, status) {
  if (!version) return { version: null, line: null, tone: "off" };
  const have = t("You have v{version}", { version: version.version });
  if (version.dev) return { version: version.version, line: `${have} · ${t("dev build")}`, tone: "off" };
  if (status?.downloadedVersion || status?.phase === "downloaded") {
    const next = status.downloadedVersion ?? status.availableVersion ?? "";
    return {
      version: version.version,
      line: `${have} · ${t("v{version} ready to install", { version: next })}`,
      tone: "off",
    };
  }
  if ((status?.phase === "available" || status?.phase === "downloading") && status.availableVersion) {
    return {
      version: version.version,
      line: `${have} · ${t("downloading v{version}", { version: status.availableVersion })}`,
      tone: "off",
    };
  }
  if (status?.phase === "not-available")
    return { version: version.version, line: `${have} · ${t("up to date")}`, tone: "ok" };
  return { version: version.version, line: have, tone: "off" };
}

export function QuietNewsPage({ onOpenGame, onAddGame, onBack, onBrowseGames, onReportBug }) {
  const t = useT();
  const news = useNews();
  const changelogs = useChangelogs();
  const { data: games } = useGames();
  const { data: userGames } = useUserGames();
  const { data: me } = useMe();
  const { liveGame } = useLiveGame();
  const { data: version } = useAppVersion();
  const { data: updateStatus } = useQuery({
    queryKey: ["news", "auto-update-status"],
    queryFn: () => window.api.getAutoUpdateStatus(),
    staleTime: 60000,
  });
  const online = useOnline();
  const [now] = useState(() => Date.now());
  const [baseline, setBaseline] = useState(() => lastVisitBaseline(now, readLastVisit()));
  useEffect(() => {
    writeLastVisit(Date.now());
  }, []);
  const markAllRead = useCallback(() => {
    const at = Date.now();
    writeLastVisit(at);
    setBaseline(at);
  }, []);
  const { refetch: refetchNews } = news;
  const { refetch: refetchChangelogs } = changelogs;
  const retry = useCallback(() => {
    void refetchNews();
    void refetchChangelogs();
  }, [refetchNews, refetchChangelogs]);
  const ownedIds = useMemo(() => new Set(userGames.map((ug) => ug.gameId)), [userGames]);
  const app = useMemo(() => appInfo(t, version, updateStatus), [t, version, updateStatus]);
  return (
    <NewsPage
      news={news}
      changelogs={changelogs}
      games={games}
      ownedIds={ownedIds}
      allowedGameIds={me?.planDetails?.allowedGameIds ?? null}
      liveGameId={liveGame?.id ?? null}
      app={app}
      online={online}
      now={now}
      baseline={baseline}
      onMarkAllRead={markAllRead}
      onRetry={retry}
      onOpenGame={onOpenGame}
      onAddGame={onAddGame}
      onBack={onBack}
      onBrowseGames={onBrowseGames}
      onReportBug={onReportBug}
    />
  );
}
