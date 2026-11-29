import { platformLabel } from "../../data/live";

const isLiveState = (status) =>
  status?.state === "connected" || status?.state === "connecting" || status?.state === "reconnecting";

export function activePlatformTriggers(triggers, platform) {
  return (triggers ?? []).filter((trigger2) => (trigger2.platform ?? "tiktok") === platform);
}

function relativeTime(iso, locale, now = Date.now()) {
  const then2 = Date.parse(iso);
  if (!Number.isFinite(then2)) return iso;
  const seconds2 = Math.round((then2 - now) / 1000);
  const abs = Math.abs(seconds2);
  let format;
  try {
    format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  } catch {
    format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  }
  if (abs < 60) return format.format(seconds2, "second");
  if (abs < 3600) return format.format(Math.round(seconds2 / 60), "minute");
  if (abs < 86400) return format.format(Math.round(seconds2 / 3600), "hour");
  return format.format(Math.round(seconds2 / 86400), "day");
}

export function luckyReadiness(input) {
  const { t: t2, liveStatus, gameName, profileGameId, profile, platform, widget, queue } = input;
  const items2 = [];
  const live = isLiveState(liveStatus);
  const liveGameId = live ? (liveStatus?.gameId ?? null) : null;
  if (live && liveGameId) {
    const name2 = gameName(liveGameId);
    items2.push({ id: "live", tone: "ok", text: name2 ? t2("Live on {game}", { game: name2 }) : t2("Live") });
  } else if (live) {
    items2.push({ id: "live", tone: "warn", text: t2("Live without a game (open a game page to use Lucky)") });
  } else {
    items2.push({ id: "live", tone: "info", text: t2("Not live") });
  }
  if (queue?.configUnavailable) {
    items2.push({ id: "config", tone: "warn", text: t2("Lucky settings didn't load. Retrying…") });
  }
  if (profileGameId) {
    const game2 = gameName(profileGameId) ?? t2("the live game");
    if (!profile) {
      items2.push({ id: "profile", tone: "warn", text: t2("No profile for {game}", { game: game2 }) });
    } else if (profile.ready === 0) {
      items2.push({ id: "profile", tone: "warn", text: t2("No events ready for {game}", { game: game2 }) });
    } else {
      items2.push({
        id: "profile",
        tone: "ok",
        text: t2("Events ready for {game}: {count}", { game: game2, count: profile.ready }),
      });
    }
  }
  const triggerCount = activePlatformTriggers(input.triggers, platform).filter((trigger2) => trigger2.enabled).length;
  const platformName = platformLabel(platform);
  items2.push(
    triggerCount > 0
      ? {
          id: "triggers",
          tone: "ok",
          text: t2("Triggers on {platform}: {count}", { platform: platformName, count: triggerCount }),
        }
      : { id: "triggers", tone: "warn", text: t2("No triggers for {platform}", { platform: platformName }) },
  );
  const source = widget?.source;
  if (source?.connected) {
    items2.push({ id: "source", tone: "ok", text: t2("OBS source: connected") });
  } else if (source?.lastSeenAt) {
    items2.push({
      id: "source",
      tone: "warn",
      text: t2("OBS source: last seen {time}", { time: relativeTime(source.lastSeenAt, input.locale, input.now) }),
    });
  } else {
    items2.push({ id: "source", tone: "warn", text: t2("OBS source: never connected") });
  }
  if (widget?.locked) {
    items2.push({
      id: "locked",
      tone: "warn",
      text: input.planNamed ? t2("Locked on your plan") : t2("Not available yet"),
    });
  }
  if (queue?.pausedReason === "no_profile") {
    items2.push({ id: "paused", tone: "warn", text: t2("Paused: no events for the live game") });
  } else if (queue?.pausedReason === "mod_failing") {
    items2.push({ id: "paused", tone: "warn", text: t2("Paused: the game isn't responding") });
  }
  return items2;
}
