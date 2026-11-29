import { useMemo, useState, useRef, useEffect } from "react";
import { useGames, useUserGames } from "../data/games";
import { useChangelogs } from "../data/media";
import { Markdown } from "./Markdown";
import { Modal } from "./Modal";
import { QuietChangelog } from "./launcher/popups/QuietChangelog";
import { targetOf, selectWelcomeReleases, readSeen, readLegacy, markAllSeen } from "./launcher/popups/changelog-seen";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useWelcomeStep } from "./launcher/popups/welcome-queue";
import { useT } from "@hms/i18n/react";

const TYPE_LABELS = {
  feature: "New",
  fix: "Fix",
  improvement: "Improved",
};
const TYPE_CLASSES = {
  feature: "changelog-badge--feature",
  fix: "changelog-badge--fix",
  improvement: "changelog-badge--improvement",
};
function resolveTargetLabel(target, gamesById) {
  if (!target || target === "desktop") return "HypeMyStream Desktop";
  return gamesById.get(target)?.name ?? target;
}
function ReleaseSection({ release, gamesById }) {
  const t2 = useT();
  const targetLabel = resolveTargetLabel(release.target, gamesById);
  const iconUrl = release.target && release.target !== "desktop" ? gamesById.get(release.target)?.iconUrl : null;
  return (
    <div className="changelog-release">
      <div className="changelog-target">
        {iconUrl && <img className="changelog-target-icon" src={iconUrl} alt="" />}
        <span>{targetLabel}</span>
      </div>
      <div className="changelog-release-header">
        <span className="changelog-version">v{release.version}</span>
        <span className="changelog-date">{release.date}</span>
      </div>
      <ul className="changelog-entries">
        {release.entries.map((entry, index) => (
          <li key={`${entry.type}-${index}`} className="changelog-entry">
            <span className={`changelog-badge ${TYPE_CLASSES[entry.type]}`}>{t2(TYPE_LABELS[entry.type])}</span>
            <span>{entry.text}</span>
          </li>
        ))}
      </ul>
      {release.body && (
        <div className="changelog-body">
          <Markdown>{release.body}</Markdown>
        </div>
      )}
    </div>
  );
}

export function ChangelogModal(props) {
  const quietLauncher = useQuietPopups();
  return quietLauncher ? <QuietChangelogModal {...props} /> : <ClassicChangelogModal {...props} />;
}

function QuietChangelogModal({ releases, onClose, title, mode: modeProp, onSeeAll, onOpenGame, onReadNotes }) {
  const { data: games } = useGames();
  const { data: userGames } = useUserGames();
  const { data: changelogs } = useChangelogs();
  const all = changelogs && changelogs.length > 0 ? changelogs : releases;
  const gamesById = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);
  const library = useMemo(() => new Set(userGames.map((ug) => ug.gameId)), [userGames]);
  const isRelevant = (release) => targetOf(release) === "desktop" || library.has(targetOf(release));
  const [mode] = useState(
    () => modeProp ?? (title ? "history" : releases.length === 1 && all.length > 1 ? "welcome" : "all"),
  );
  const [welcome] = useState(() =>
    mode === "welcome" ? selectWelcomeReleases(all, isRelevant, readSeen(), readLegacy()) : null,
  );
  const nothing = welcome !== null && (welcome.firstRun || welcome.releases.length === 0);
  const queue = useWelcomeStep(["whatsnew"], mode === "welcome" && !nothing);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  const allRef = useRef(all);
  useEffect(() => {
    if (!nothing) return;
    markAllSeen(allRef.current);
    closeRef.current();
  }, [nothing]);
  if (nothing || (mode === "welcome" && !queue.active)) return null;
  const relevant = all.filter(isRelevant);
  const shown = welcome ? welcome.releases : mode === "all" ? (relevant.length > 0 ? relevant : all) : releases;
  const close = () => {
    if (mode !== "history") markAllSeen(all);
    onClose();
  };
  return (
    <QuietChangelog
      releases={shown}
      gamesById={gamesById}
      mode={mode}
      title={title}
      since={welcome?.since ?? null}
      queue={mode === "welcome" ? queue : undefined}
      onClose={close}
      onSeeAll={
        onSeeAll
          ? () => {
              close();
              onSeeAll();
            }
          : undefined
      }
      onOpenGame={
        onOpenGame
          ? (gameId) => {
              close();
              onOpenGame(gameId);
            }
          : undefined
      }
      onReadNotes={
        onReadNotes
          ? (release) => {
              close();
              onReadNotes(release);
            }
          : undefined
      }
    />
  );
}
function ClassicChangelogModal({ releases, onClose, title }) {
  const t2 = useT();
  const { data: games } = useGames();
  const gamesById = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);
  return (
    <Modal title={title ?? t2("What's New")} onClose={onClose}>
      <div className="changelog-list">
        {releases.map((release) => (
          <ReleaseSection
            key={`${release.target ?? "desktop"}-${release.version}`}
            release={release}
            gamesById={gamesById}
          />
        ))}
      </div>
      <div style={{ marginTop: 20, textAlign: "right" }}>
        <button type="button" className="btn btn--primary" onClick={onClose}>
          {t2("Got it")}
        </button>
      </div>
    </Modal>
  );
}
