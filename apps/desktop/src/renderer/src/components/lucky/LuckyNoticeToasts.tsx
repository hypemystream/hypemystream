import { useRef, useEffect } from "react";
import { gameKeys } from "../../data/games";
import { usePaymentsEnabled } from "../../data/payments";
import { useT } from "@hms/i18n/react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

function luckyNoticeText(notice, t2, lookupGameName, planNamed) {
  const gameName = (gameId) => lookupGameName(gameId) ?? t2("the live game");
  switch (notice.type) {
    case "no_profile":
      return notice.kind === "wheel"
        ? t2("Lucky Wheel plays are on hold: {game} has no events set up", { game: gameName(notice.gameId) })
        : t2("Lucky Cards plays are on hold: {game} has no events set up", { game: gameName(notice.gameId) });
    case "mod_failing":
      return t2("Lucky paused: {game} isn't responding", { game: gameName(notice.gameId) });
    case "manual_dropped":
      return notice.reason === "game_changed"
        ? t2("Your play was skipped: the live game changed")
        : notice.reason === "locked"
          ? planNamed
            ? t2("Your play was skipped: this feature is locked on your plan")
            : t2("Your play was skipped: this feature isn't available yet")
          : t2("Your play was skipped: no events are ready");
    case "refused":
      if (notice.reason === "LOCKED") {
        if (!planNamed) {
          return notice.kind === "wheel"
            ? t2("Lucky Wheel isn't available yet. Its queue was cleared.")
            : t2("Lucky Cards isn't available yet. Its queue was cleared.");
        }
        return notice.kind === "wheel"
          ? t2("Lucky Wheel is locked on your plan. Its queue was cleared.")
          : t2("Lucky Cards is locked on your plan. Its queue was cleared.");
      }
      return notice.kind === "wheel"
        ? t2("Lucky Wheel is turned off. Viewer plays were cleared.")
        : t2("Lucky Cards is turned off. Viewer plays were cleared.");
  }
}

export function LuckyNoticeToasts() {
  const t2 = useT();
  const qc = useQueryClient();
  const planNamed = usePaymentsEnabled();
  const tRef = useRef(t2);
  tRef.current = t2;
  const planNamedRef = useRef(planNamed);
  planNamedRef.current = planNamed;
  useEffect(() => {
    const gameName = (gameId) => qc.getQueryData(gameKeys.list())?.find((game2) => game2.id === gameId)?.name ?? null;
    return window.api.onLuckyNotice((notice) => {
      const text2 = luckyNoticeText(notice, tRef.current, gameName, planNamedRef.current);
      if (notice.type === "mod_failing" || notice.type === "refused") toast.warning(text2);
      else toast.info(text2);
    });
  }, [qc]);
  return null;
}
