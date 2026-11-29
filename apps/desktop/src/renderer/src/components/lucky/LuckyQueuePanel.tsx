import { useLuckyQueueState, useLuckySkipCurrent, useLuckyClearQueue, useLuckyResume } from "../../data/lucky";
import { useT } from "@hms/i18n/react";

export function lockedText(t, planNamed) {
  return planNamed
    ? t("Lucky is locked on your plan: plays are refused.")
    : t("Lucky isn't available yet: plays are refused.");
}

export function playNowText(result, t, planNamed) {
  if (result.status === "playing") return t("Playing");
  if (result.status === "queued") return t("Queued ({count} ahead)", { count: result.ahead ?? 0 });
  switch (result.reason) {
    case "locked":
      return planNamed ? t("Skipped: Lucky is locked on your plan") : t("Skipped: Lucky isn't available yet");
    case "no_eligible":
      return t("Skipped: no events are ready");
    case "queue_busy":
      return t("Skipped: a play is already running or the queue is full");
    default:
      return t("Skipped: the play was refused");
  }
}

const SOURCE_ICONS = {
  gift: "🎁",
  follow: "👥",
  share: "🔗",
  like: "❤️",
  subscribe: "⭐",
  chat: "💬",
  streamer: "🎬",
  test: "🧪",
};
const SHOWN_WAITING = 8;
const IDLE = {
  state: "idle",
  inFlight: null,
  queued: [],
  queuedTotal: 0,
  dropped: 0,
  instantBacklog: 0,
};

export function LuckyQueuePanel({ kind }) {
  const t = useT();
  const { data } = useLuckyQueueState(kind);
  const queue = data ?? { ...IDLE };
  const skip = useLuckySkipCurrent();
  const clear = useLuckyClearQueue();
  const resume = useLuckyResume();
  const waiting = queue.queued.slice(0, SHOWN_WAITING);
  const more = Math.max(0, queue.queuedTotal - waiting.length);
  const busy = queue.inFlight !== null || queue.queuedTotal > 0 || queue.instantBacklog > 0;
  const waitingOn = queue.state === "idle" ? queue.waitingOn : undefined;
  const stateLabel =
    queue.state === "playing"
      ? t("Playing")
      : queue.state === "paused"
        ? t("Paused")
        : waitingOn === "cards"
          ? t("Waiting for Lucky Cards")
          : waitingOn === "wheel"
            ? t("Waiting for Lucky Wheel")
            : t("Idle");
  const stateClass = waitingOn ? "waiting" : queue.state;
  return (
    <section className="lucky-queue" aria-label={t("Queue")}>
      <div className="lucky-queue__head">
        <h3 className="lucky-section-title">{t("Queue")}</h3>
        <span className={`lucky-state lucky-state--${stateClass}`}>{stateLabel}</span>
        <span className="lucky-queue__count">{t("Waiting: {count}", { count: queue.queuedTotal })}</span>
      </div>
      {queue.pausedReason && (
        <div className="lucky-callout lucky-callout--warn lucky-queue__paused">
          <span>
            {queue.pausedReason === "mod_failing"
              ? t("Paused: the game isn't responding")
              : t("Paused: no events for the live game")}
          </span>
          <button
            type="button"
            className="lucky-chip-btn"
            onClick={() => resume.mutate(kind)}
            disabled={resume.isPending}
          >
            {t("Resume")}
          </button>
        </div>
      )}
      <div className="lucky-queue__now">
        <span className="lucky-queue__label">{t("Now playing")}</span>
        {queue.inFlight ? (
          <span className="lucky-queue__now-text">
            <span aria-hidden="true">{SOURCE_ICONS[queue.inFlight.source] ?? "🎁"}</span>{" "}
            <b>{queue.inFlight.nickname}</b>
            {queue.inFlight.label ? (
              <span className="lucky-queue__now-label">
                {" → "}
                {queue.inFlight.label}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="lucky-queue__empty">{t("Nothing playing")}</span>
        )}
      </div>
      <div className="lucky-queue__waiting">
        {waiting.length === 0 ? (
          <span className="lucky-queue__empty">{t("Nobody waiting")}</span>
        ) : (
          <>
            {waiting.map((person, i) => (
              <span key={`${i}-${person.nickname}`} className="lucky-queue__person" title={person.nickname}>
                <span aria-hidden="true">{SOURCE_ICONS[person.source] ?? "🎁"}</span> {person.nickname}
              </span>
            ))}
            {more > 0 && <span className="lucky-queue__more">{t("+{count} more", { count: more })}</span>}
          </>
        )}
      </div>
      {(queue.dropped > 0 || queue.instantBacklog > 0) && (
        <div className="lucky-queue__meta">
          {queue.instantBacklog > 0 && (
            <span>{t("Firing without animation: {count}", { count: queue.instantBacklog })}</span>
          )}
          {queue.dropped > 0 && <span>{t("Dropped this session: {count}", { count: queue.dropped })}</span>}
        </div>
      )}
      <div className="lucky-queue__actions">
        <button
          type="button"
          className="btn btn--secondary btn--small"
          onClick={() => skip.mutate(kind)}
          disabled={!queue.inFlight || skip.isPending}
        >
          {t("Skip current")}
        </button>
        <button
          type="button"
          className="btn btn--secondary btn--small"
          onClick={() => clear.mutate(kind)}
          disabled={!busy || clear.isPending}
        >
          {t("Clear queue")}
        </button>
      </div>
    </section>
  );
}
