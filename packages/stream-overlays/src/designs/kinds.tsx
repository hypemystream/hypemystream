import type React from "react";
import { useEffect, useRef, useState } from "react";
import { FOLLOWER_ALERT_LIMITS, OVERLAY_SIZE_PX, streamOverlayFont } from "../constants";
import { overlayColors, renderFollowerAlertWords, viewerInitial } from "../kinds";
import type {
  FollowerAlertItem,
  FollowerAlertLiveState,
  FollowerAlertStyle,
  GiftSpotLiveState,
  GiftSpotStyle,
  LastViewerLiveState,
  LastViewerStyle,
  LeaderEntry,
  LeaderListStyle,
  LeaderStyle,
  OverlayLook,
  OverlayViewer,
} from "../types";
import { formatLikeCount } from "../words";
import { hexAlpha, lighten } from "./LikeGoalBar";

/**
 * The designs of every non-goal type (follower alert, tops, gift spots, last viewer). Like the like goal's, the same
 * components draw the OBS page and the desktop editor, so what the streamer sees in the app is what viewers see. Words
 * come from the streamer (template, title); nothing here is translated.
 */

// ─── icons (24 px grid) ─────────────────────────────────────────────────────

export type KindIcon = "heart" | "follow" | "share" | "gift" | "coin" | "crown" | "flame";

const ICON_PATHS: Record<KindIcon, string> = {
  heart: "M12 20.6 4.3 13.2a5.1 5.1 0 0 1 7.2-7.2l.5.5.5-.5a5.1 5.1 0 0 1 7.2 7.2z",
  follow:
    "M9 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-6.5 15.5A5.5 5.5 0 0 1 8 14h2a5.5 5.5 0 0 1 5.5 5.5V21h-13zM19 8h2v3h3v2h-3v3h-2v-3h-3v-2h3z",
  share: "M13.5 4.5 21 11l-7.5 6.5V14c-5.2 0-8.5 1.4-10.5 5.2.4-6 3.6-9.7 10.5-10.3z",
  gift: "M4 9h16v3H4zM5 12h14v8H5zM11 9h2v11h-2zM12 9C10 5 6.5 4.6 6.5 7c0 1.5 2.2 2 5.5 2zm0 0c2-4 5.5-4.4 5.5-2 0 1.5-2.2 2-5.5 2z",
  coin: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 3.2a5.8 5.8 0 1 0 0 11.6 5.8 5.8 0 0 0 0-11.6zm0 2.3 1 2.2 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z",
  crown: "M3 8.5 7.5 12 12 5l4.5 7L21 8.5 19 18H5zM5 19.5h14V21H5z",
  flame:
    "M12 22a7 7 0 0 0 7-7c0-4.3-3.2-6.6-4.3-11-2.4 2.2-3.5 4.4-3.5 6.6-1.1-1-1.7-2.2-1.7-3.3C6.9 10 5 12.7 5 15a7 7 0 0 0 7 7z",
};

export function KindGlyph({ name }: { name: KindIcon }): React.ReactNode {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

// ─── shared ────────────────────────────────────────────────────────────────

/** The look's CSS variables and classes (root of every design). */
function useLook(look: OverlayLook, fontSizePx: number | undefined, still: boolean | undefined) {
  const [c1, c2] = overlayColors(look);
  const font = streamOverlayFont(look.font);
  const vars = {
    "--hmso-c1": c1,
    "--hmso-c2": c2,
    "--hmso-c1a": hexAlpha(c1, 0.5),
    "--hmso-c2a": hexAlpha(c2, 0.6),
    "--hmso-c2l": lighten(c2, 0.35),
    "--hmso-tc": look.textColor,
    "--hmso-font": font.css,
    fontSize: `${fontSizePx ?? OVERLAY_SIZE_PX[look.size]}px`,
  } as React.CSSProperties;
  const base = ["hmso", font.display ? "is-display" : "", still ? "is-still" : ""];
  return { vars, base };
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** A viewer's profile picture, or their coloured initial when there is none (or it fails to load). */
export function OverlayAvatar({ viewer, ring }: { viewer: OverlayViewer | null; ring?: boolean }): React.ReactNode {
  const [failed, setFailed] = useState<string | null>(null);
  const src = viewer?.avatar && failed !== viewer.avatar ? viewer.avatar : null;
  return (
    <span className={cx("hmso-av", ring && "is-ring")}>
      {src ? (
        <img src={src} alt="" referrerPolicy="no-referrer" draggable={false} onError={() => setFailed(src)} />
      ) : (
        <b>{viewer ? viewerInitial(viewer.name) : ""}</b>
      )}
    </span>
  );
}

function GiftPicture({ image }: { image: string | null }): React.ReactNode {
  const [failed, setFailed] = useState<string | null>(null);
  const src = image && failed !== image ? image : null;
  return (
    <span className="hmso-gift">
      {src ? (
        <img src={src} alt="" referrerPolicy="no-referrer" draggable={false} onError={() => setFailed(src)} />
      ) : (
        <i />
      )}
    </span>
  );
}

const EMPTY = "—";

type CommonProps = { locale?: string; fontSizePx?: number; still?: boolean; className?: string };

// ─── follower alert ─────────────────────────────────────────────────────────

/** The words with the follower's name in bold. */
function AlertWords({ template, name }: { template: string; name: string }): React.ReactNode {
  const parts = template.split(/\{name\}/i);
  if (parts.length === 1) return <span className="hmso-w">{renderFollowerAlertWords(template, name)}</span>;
  const out: React.ReactNode[] = [];
  let at = 0;
  parts.forEach((part, i) => {
    if (i > 0) out.push(<b key={`n${at}`}>{name}</b>);
    if (part) out.push(<span key={`t${at}`}>{part}</span>);
    at += part.length + 6;
  });
  return <span className="hmso-w">{out}</span>;
}

/** One follower alert, drawn (no timing: `useFollowerAlertQueue` decides which alert shows and when). */
export function FollowerAlertCard({
  style,
  viewer,
  fontSizePx,
  still,
  className,
}: CommonProps & { style: FollowerAlertStyle; viewer: OverlayViewer }): React.ReactNode {
  const { vars, base } = useLook(style, fontSizePx, still);
  const words = <AlertWords template={style.template} name={viewer.name} />;
  const d = style.design;
  return (
    <div
      className={cx(...base, "hmso--fa", `hmso--fa-${d}`, (d === "banner" || d === "card") && "hmso-glass", className)}
      style={vars}
    >
      {d === "pop" && (
        <span className="hmso-ic">
          <KindGlyph name="follow" />
        </span>
      )}
      {(d === "banner" || d === "card" || d === "glow") && <OverlayAvatar viewer={viewer} ring={d !== "banner"} />}
      {words}
      {d === "banner" && <span className="hmso-bar hmso-grad" />}
      {d === "glow" && <span className="hmso-sheen" />}
    </div>
  );
}

/**
 * Which alerts in `state` the page should queue, given what it has seen (`seen.stream`, and `seen.queued`, the newest
 * seq it queued). Pure; the queue hook's rules (below) in one place.
 */
export function followerAlertsToQueue(
  seen: { stream: string; queued: number },
  state: Pick<FollowerAlertLiveState, "stream" | "seq" | "recent">,
): { stream: string; queued: number; items: FollowerAlertItem[] } {
  const stream = state.stream ?? "";
  let queued = seen.queued;
  if (stream !== seen.stream) queued = Math.max(0, state.seq - 1);
  else if (state.seq < queued) {
    if (stream) return { stream, queued, items: [] };
    queued = 0;
  }
  const items: FollowerAlertItem[] = [];
  for (const item of state.recent) {
    if (item.seq <= queued) continue;
    items.push(item);
    queued = item.seq;
  }
  return { stream, queued, items };
}

/**
 * The alert queue: every follower in the pushes plays once, in order, for `displaySeconds`, never overlapping (a short
 * fade out between two). `skipExisting`: alerts already in the first state are not replayed (an OBS page that
 * reconnects). At most FOLLOWER_ALERT_LIMITS.queueMax wait.
 *
 * Streams: a state from a LIVE this page hasn't seen (a new Go LIVE, whose first push is seq 0, or a page that lost
 * track because the server restarted and replayed the empty state) plays only its newest alert, never the backlog in
 * `recent`. A lower seq from the same LIVE is a late push and is ignored. States without a stream id (an older
 * desktop) keep the old rule: a lower seq is a new stream.
 */
export function useFollowerAlertQueue(
  state: FollowerAlertLiveState,
  displaySeconds: number,
  opts: { skipExisting?: boolean; onShow?: (item: FollowerAlertItem) => void } = {},
): { current: FollowerAlertItem | null; leaving: boolean } {
  const queued = useRef<number>(opts.skipExisting ? state.seq : 0);
  const streamRef = useRef<string>(state.stream ?? "");
  const queue = useRef<FollowerAlertItem[]>([]);
  const [current, setCurrent] = useState<FollowerAlertItem | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [tick, setTick] = useState(0);
  const onShow = useRef(opts.onShow);
  onShow.current = opts.onShow;

  useEffect(() => {
    const next = followerAlertsToQueue({ stream: streamRef.current, queued: queued.current }, state);
    streamRef.current = next.stream;
    queued.current = next.queued;
    queue.current.push(...next.items);
    const added = next.items.length > 0;
    const over = queue.current.length - FOLLOWER_ALERT_LIMITS.queueMax;
    if (over > 0) queue.current.splice(0, over);
    if (added) setTick((n) => n + 1);
  }, [state]);

  useEffect(() => {
    void tick;
    if (current) return;
    const next = queue.current.shift();
    if (!next) return;
    setLeaving(false);
    setCurrent(next);
    onShow.current?.(next);
  }, [current, tick]);

  useEffect(() => {
    if (!current) return;
    const showMs = Math.max(1, displaySeconds) * 1000;
    const out = setTimeout(() => setLeaving(true), showMs);
    const done = setTimeout(() => {
      setLeaving(false);
      setCurrent(null);
    }, showMs + 450);
    return () => {
      clearTimeout(out);
      clearTimeout(done);
    };
  }, [current, displaySeconds]);

  return { current, leaving };
}

/** The follower alert as the OBS page draws it: the queue's current alert with its fade in / out. */
export function FollowerAlertView({
  style,
  state,
  fontSizePx,
  skipExisting = true,
  onShow,
}: CommonProps & {
  style: FollowerAlertStyle;
  state: FollowerAlertLiveState;
  skipExisting?: boolean;
  onShow?: (item: FollowerAlertItem) => void;
}): React.ReactNode {
  const { current, leaving } = useFollowerAlertQueue(state, style.displaySeconds, { skipExisting, onShow });
  if (!current) return null;
  return (
    <div className={cx("hmso-alert", leaving && "is-out")} key={current.seq}>
      <FollowerAlertCard style={style} viewer={current.viewer} fontSizePx={fontSizePx} />
    </div>
  );
}

// ─── tops ──────────────────────────────────────────────────────────────────

export type LeaderUnit = "coins" | "likes";

function Value({ value, unit, locale }: { value: number; unit: LeaderUnit; locale?: string }): React.ReactNode {
  return (
    <span className="hmso-val">
      <KindGlyph name={unit === "coins" ? "coin" : "heart"} />
      {formatLikeCount(value, locale)}
    </span>
  );
}

/** The single top person (Top gifter / Top liker). */
export function LeaderCard({
  style,
  entry,
  unit,
  locale,
  fontSizePx,
  still,
  className,
}: CommonProps & { style: LeaderStyle; entry: LeaderEntry | null; unit: LeaderUnit }): React.ReactNode {
  const { vars, base } = useLook(style, fontSizePx, still);
  const viewer = entry?.viewer ?? null;
  const name = <span className="hmso-nm">{viewer?.name ?? EMPTY}</span>;
  const value = style.showValues && entry ? <Value value={entry.value} unit={unit} locale={locale} /> : null;
  const title = style.title ? <span className="hmso-tt">{style.title}</span> : null;
  const d = style.design;
  const classes = cx(
    ...base,
    "hmso--ld",
    `hmso--ld-${d}`,
    d !== "text" && "hmso-glass",
    !entry && "is-empty",
    className,
  );
  if (d === "text") {
    return (
      <div className={classes} style={vars}>
        {title}
        {name}
        {value}
      </div>
    );
  }
  if (d === "badge") {
    return (
      <div className={classes} style={vars}>
        <OverlayAvatar viewer={viewer} />
        <span className="hmso-mn">
          {title}
          {name}
        </span>
        {value}
      </div>
    );
  }
  if (d === "card") {
    return (
      <div className={classes} style={vars}>
        <span className="hmso-top">
          <KindGlyph name="crown" />
          {title}
        </span>
        <span className="hmso-who">
          <OverlayAvatar viewer={viewer} ring />
          {name}
          {value}
        </span>
      </div>
    );
  }
  return (
    <div className={classes} style={vars}>
      {title}
      <span className="hmso-crown">
        <KindGlyph name="crown" />
      </span>
      <OverlayAvatar viewer={viewer} ring />
      {name}
      {value}
    </div>
  );
}

/** Top gifters / Top likers (up to 10 people). Empty places show a dash so the streamer can place the source. */
export function LeaderList({
  style,
  entries,
  count,
  unit,
  locale,
  fontSizePx,
  still,
  className,
}: CommonProps & { style: LeaderListStyle; entries: LeaderEntry[]; count: number; unit: LeaderUnit }): React.ReactNode {
  const { vars, base } = useLook(style, fontSizePx, still);
  const n = Math.max(1, Math.min(10, count));
  const rows: Array<LeaderEntry | null> = Array.from({ length: n }, (_, i) => entries[i] ?? null);
  const title = style.title ? <span className="hmso-tt">{style.title}</span> : null;
  const d = style.design;
  const val = (e: LeaderEntry | null) =>
    style.showValues && e ? <Value value={e.value} unit={unit} locale={locale} /> : null;
  const classes = cx(
    ...base,
    "hmso--ls",
    `hmso--ls-${d}`,
    d === "list" && "hmso-glass",
    entries.length === 0 && "is-empty",
    className,
  );
  const rank = (i: number) => <span className={cx("hmso-rk", i < 3 && `is-${i + 1}`)}>{i + 1}</span>;

  if (d === "text") {
    return (
      <div className={classes} style={vars}>
        {title}
        {rows.map((e, i) => (
          <span key={`r${i + 1}`} className="hmso-ln">
            <span className="hmso-n">{i + 1}.</span>
            <span className="hmso-nm">{e?.viewer.name ?? EMPTY}</span>
            {val(e)}
          </span>
        ))}
      </div>
    );
  }
  if (d === "row") {
    return (
      <div className={classes} style={{ ...vars, "--hmso-cols": Math.min(n, 5) } as React.CSSProperties}>
        {title}
        <span className="hmso-chips">
          {rows.map((e, i) => (
            <span key={`r${i + 1}`} className="hmso-chip hmso-glass">
              <OverlayAvatar viewer={e?.viewer ?? null} />
              <span className="hmso-cm">
                <span className="hmso-nm">{e?.viewer.name ?? EMPTY}</span>
                {val(e)}
              </span>
            </span>
          ))}
        </span>
      </div>
    );
  }
  if (d === "podium") {
    const order = [1, 0, 2].filter((i) => i < n);
    const rest = rows.slice(3);
    return (
      <div className={classes} style={vars}>
        {title}
        <span className="hmso-stage" style={{ gridTemplateColumns: `repeat(${order.length}, 1fr)` }}>
          {order.map((i) => {
            const e = rows[i] ?? null;
            return (
              <span key={`p${i + 1}`} className={cx("hmso-col", `is-${i + 1}`)}>
                <OverlayAvatar viewer={e?.viewer ?? null} ring={i === 0} />
                <span className="hmso-nm">{e?.viewer.name ?? EMPTY}</span>
                <span className="hmso-step">
                  <b>{i + 1}</b>
                  {val(e)}
                </span>
              </span>
            );
          })}
        </span>
        {rest.length > 0 && (
          <span className="hmso-rest hmso-glass">
            {rest.map((e, j) => (
              <span key={`q${j + 4}`} className="hmso-row">
                {rank(j + 3)}
                <span className="hmso-nm">{e?.viewer.name ?? EMPTY}</span>
                {val(e)}
              </span>
            ))}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className={classes} style={vars}>
      {title}
      {rows.map((e, i) => (
        <span key={`r${i + 1}`} className={cx("hmso-row", i === 0 && "is-top")}>
          {rank(i)}
          <OverlayAvatar viewer={e?.viewer ?? null} />
          <span className="hmso-nm">{e?.viewer.name ?? EMPTY}</span>
          {val(e)}
        </span>
      ))}
    </div>
  );
}

// ─── gift spots ───────────────────────────────────────────────────────────

/** What the gift spot's number means: a gift's value (Top gift), the combo (Top streak), or the gift's count (Last). */
export type GiftSpotKind = "value" | "streak" | "last";

export function GiftSpot({
  style,
  state,
  kind,
  locale,
  fontSizePx,
  still,
  className,
}: CommonProps & { style: GiftSpotStyle; state: GiftSpotLiveState; kind: GiftSpotKind }): React.ReactNode {
  const { vars, base } = useLook(style, fontSizePx, still);
  const { gift, viewer } = state;
  const title = style.title ? <span className="hmso-tt">{style.title}</span> : null;
  const name = <span className="hmso-nm">{viewer?.name ?? EMPTY}</span>;
  const number = !gift ? null : kind === "value" ? (
    <span className="hmso-val">
      <KindGlyph name="coin" />
      {formatLikeCount(gift.value, locale)}
    </span>
  ) : kind === "streak" || gift.count > 1 ? (
    <span className="hmso-x">x{formatLikeCount(gift.count, locale)}</span>
  ) : null;
  const d = style.design;
  const classes = cx(
    ...base,
    "hmso--gs",
    `hmso--gs-${d}`,
    (d === "badge" || d === "card") && "hmso-glass",
    !gift && "is-empty",
    className,
  );
  const picture = <GiftPicture image={gift?.image ?? null} />;

  if (d === "text") {
    return (
      <div className={classes} style={vars}>
        {title}
        {picture}
        {name}
        {number}
      </div>
    );
  }
  if (d === "badge") {
    return (
      <div className={classes} style={vars}>
        {picture}
        <span className="hmso-mn">
          {title}
          {name}
        </span>
        {number}
      </div>
    );
  }
  if (d === "card") {
    return (
      <div className={classes} style={vars}>
        {picture}
        <span className="hmso-mn">
          {title}
          <span className="hmso-who">
            <OverlayAvatar viewer={viewer} />
            {name}
          </span>
          {number && <span className="hmso-big">{number}</span>}
        </span>
      </div>
    );
  }
  const caption = (
    <span className="hmso-cap hmso-glass">
      <OverlayAvatar viewer={viewer} />
      {name}
      {number}
    </span>
  );
  if (d === "float") {
    return (
      <div className={classes} style={vars}>
        {title}
        {picture}
        <span className="hmso-shadow" />
        {caption}
      </div>
    );
  }
  return (
    <div className={classes} style={vars}>
      {title}
      <span className="hmso-hw">
        <span className="hmso-bloom" />
        <span className="hmso-ring" />
        {picture}
      </span>
      {caption}
    </div>
  );
}

// ─── last viewer ───────────────────────────────────────────────────────────

export function LastViewer({
  style,
  state,
  icon,
  fontSizePx,
  still,
  className,
}: CommonProps & { style: LastViewerStyle; state: LastViewerLiveState; icon: KindIcon }): React.ReactNode {
  const { vars, base } = useLook(style, fontSizePx, still);
  const viewer = state.viewer;
  const title = style.title ? <span className="hmso-tt">{style.title}</span> : null;
  const name = <span className="hmso-nm">{viewer?.name ?? EMPTY}</span>;
  const d = style.design;
  const classes = cx(
    ...base,
    "hmso--lv",
    `hmso--lv-${d}`,
    (d === "pill" || d === "badge") && "hmso-glass",
    !viewer && "is-empty",
    className,
  );
  if (d === "text") {
    return (
      <div className={classes} style={vars}>
        {title}
        {name}
      </div>
    );
  }
  if (d === "pill") {
    return (
      <div className={classes} style={vars}>
        <OverlayAvatar viewer={viewer} ring />
        <span className="hmso-mn">
          {title}
          {name}
        </span>
      </div>
    );
  }
  if (d === "badge") {
    return (
      <div className={classes} style={vars}>
        <span className="hmso-ic">
          <KindGlyph name={icon} />
        </span>
        <span className="hmso-mn">
          {title}
          <span className="hmso-who">
            <OverlayAvatar viewer={viewer} />
            {name}
          </span>
        </span>
      </div>
    );
  }
  return (
    <div className={classes} style={vars}>
      {title}
      <span className="hmso-who">
        <OverlayAvatar viewer={viewer} ring />
        {name}
      </span>
    </div>
  );
}
