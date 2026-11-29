import { useMemo } from "react";
import { useLiveStatus } from "../../data/live";
import { triggerMappingOpts, gameCommandOpts, giftOpts } from "../../data/mappings";
import { LiveActivityPanel } from "../game-page/LiveActivityPanel";
import { useLiveGame } from "./LiveGameContext";
import { QlIcon } from "./icons";
import { useFeedTimeFormat, ActivityLookupProvider, ActivityFeed } from "./quiet-game/LiveActivityColumn";
import { useActivityResetKey } from "./quiet-game/liveState";
import { useT } from "@hms/i18n/react";
import { useQuery } from "@tanstack/react-query";

const NO_MAPPINGS = [];
const NO_COMMANDS = [];
const NO_GIFTS = [];

export function HomeLiveActivity({ game: game2, onOpenGame, children }) {
  const t2 = useT();
  const { live, platform } = useLiveGame();
  const { data: status } = useLiveStatus();
  const routedId = status?.gameId ?? null;
  const onAir = live.state === "connected" || live.state === "reconnecting";
  const routedHere = onAir && routedId === game2.id;
  const resetKey = useActivityResetKey(0, live.state, routedId);
  const timeFormat = useFeedTimeFormat();
  const { data: mappings = NO_MAPPINGS } = useQuery({ ...triggerMappingOpts.list(game2.id), enabled: routedHere });
  const { data: commands = NO_COMMANDS } = useQuery({ ...gameCommandOpts.list(game2.id), enabled: routedHere });
  const { data: gifts = NO_GIFTS } = useQuery({ ...giftOpts.list(platform), enabled: onAir });
  const visibleMappings = useMemo(
    () => mappings.filter((m2) => (m2.platform ?? "tiktok") === platform),
    [mappings, platform],
  );
  const commandsById = useMemo(() => new Map(commands.map((c) => [c.id, c])), [commands]);
  const giftsById = useMemo(() => new Map(gifts.map((g) => [g.id, g])), [gifts]);
  return (
    <>
      {!onAir && children}
      <section className="qh-card qh-act" hidden={!onAir} aria-labelledby="qh-act-title">
        <div className="qh-hd">
          <h2 id="qh-act-title">{t2("Live activity")}</h2>
          {live.state === "reconnecting" ? (
            <span className="qg-lbadge is-warn">
              <span className="qg-ld is-warn" aria-hidden="true" />
              {t2("Reconnecting")}
            </span>
          ) : (
            <span className="qg-lbadge">
              <span className="qg-ld is-live" aria-hidden="true" />
              {t2("LIVE")}
            </span>
          )}
          <span className="qh-sp" />
          <button type="button" className="qh-link" onClick={() => onOpenGame(game2)}>
            {t2("Open game page")}
            <QlIcon name="chevright" size={15} />
          </button>
        </div>
        {!routedHere && <p className="qh-act-off">{t2("Gifts land here once they go to a game, newest first.")}</p>}
        <ActivityLookupProvider
          visibleMappings={visibleMappings}
          commandsById={commandsById}
          gifts={gifts}
          giftsById={giftsById}
          isKeyboard={game2.engine === "keyboard"}
          routedHere={routedHere}
        >
          <div className="qg-feed" hidden={!routedHere}>
            <LiveActivityPanel
              timeFormat={timeFormat}
              resetKey={resetKey}
              visible={routedHere}
              Renderer={ActivityFeed}
            />
          </div>
        </ActivityLookupProvider>
      </section>
    </>
  );
}
