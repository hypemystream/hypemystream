import type React from "react";
import { useEffect, useState } from "react";
import { OVERLAY_SIZE_PX, streamOverlayFont } from "../constants";
import { likeGoalFill, likeGoalLeft } from "../ladder";
import { likeGoalColors } from "../sanitize";
import type { LikeGoalLiveState, LikeGoalStyle } from "../types";
import { formatLikeCount, likeGoalPercent, renderLikeGoalWords } from "../words";

/** `#rrggbb` + alpha → `rgba()` (no color-mix in OBS's older Chromium). */
export function hexAlpha(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) return `rgba(255, 255, 255, ${alpha})`;
  return `rgba(${Number.parseInt(m[1] as string, 16)}, ${Number.parseInt(m[2] as string, 16)}, ${Number.parseInt(m[3] as string, 16)}, ${alpha})`;
}

/** Mix `#rrggbb` toward white by `amount` (0..1), as `#rrggbb`. */
export function lighten(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) return "#FFFFFF";
  const mix = (c: string) =>
    Math.round(Number.parseInt(c, 16) + (255 - Number.parseInt(c, 16)) * amount)
      .toString(16)
      .padStart(2, "0");
  return `#${mix(m[1] as string)}${mix(m[2] as string)}${mix(m[3] as string)}`.toUpperCase();
}

const GOAL_ICON_PATHS = {
  heart: "M12 20.6 4.3 13.2a5.1 5.1 0 0 1 7.2-7.2l.5.5.5-.5a5.1 5.1 0 0 1 7.2 7.2z",
  share: "M13.5 4.5 21 11l-7.5 6.5V14c-5.2 0-8.5 1.4-10.5 5.2.4-6 3.6-9.7 10.5-10.3z",
  follow:
    "M9 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-6.5 15.5A5.5 5.5 0 0 1 8 14h2a5.5 5.5 0 0 1 5.5 5.5V21h-13zM19 8h2v3h3v2h-3v3h-2v-3h-3v-2h3z",
  coin: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 3.2a5.8 5.8 0 1 0 0 11.6 5.8 5.8 0 0 0 0-11.6zm0 2.3 1 2.2 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z",
} as const;

/** The goal's icon (Card and Glow): a heart for likes, and the share / follow / coin glyphs for the other goals. */
export type GoalIcon = keyof typeof GOAL_ICON_PATHS;

function Icon({ name }: { name: GoalIcon }): React.ReactNode {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={GOAL_ICON_PATHS[name]} />
    </svg>
  );
}

const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  delay: `${((i * 53) % 9) * 0.08}s`,
  tone: i % 3,
}));

/** "Wide" / "Extra wide": the design's own width times this ("fit" grows with the words instead). */
const WIDTH_SCALE: Partial<Record<LikeGoalStyle["width"], number>> = { wide: 1.35, xwide: 1.75 };

/** Arcade's 12 blocks (fixed, positional). */
const ARCADE_BLOCKS = Array.from({ length: 12 }, (_, i) => ({ id: `block-${i + 1}`, n: i + 1 }));

export type LikeGoalBarProps = {
  style: LikeGoalStyle;
  state: LikeGoalLiveState;
  /** Number formatting (the streamer's locale). */
  locale?: string;
  /** Bump to play the style's goal-reached effect once. 0 / undefined plays nothing. */
  celebrateKey?: number;
  /** Override the base font size (thumbnails); default = the style's size. */
  fontSizePx?: number;
  /** "mini": thumbnails (no percent / footer, fills the box). "notext": the bar alone. */
  variant?: "full" | "mini" | "notext";
  /** Override the words (e.g. a shorter template on a small thumbnail). */
  template?: string;
  /** No sheen or fill transition (a static thumbnail). */
  still?: boolean;
  /** "{left} to go" for the Card footer (localized by the caller; `{left}` is filled in). */
  toGoText?: string;
  className?: string;
  /** The Card / Glow icon (default: a heart). */
  icon?: GoalIcon;
};

/**
 * One like goal bar, in any of the six designs. The same component draws the OBS page, the desktop stage, the design
 * thumbnails and the gallery, so what the streamer sees in the app is what viewers see.
 */
export function LikeGoalBar({
  style,
  state,
  locale,
  celebrateKey = 0,
  fontSizePx,
  variant = "full",
  template,
  still = false,
  toGoText = "{left} to go",
  className,
  icon = "heart",
}: LikeGoalBarProps): React.ReactNode {
  const [c1, c2] = likeGoalColors(style);
  const font = streamOverlayFont(style.font);
  const fill = likeGoalFill(state);
  const percent = `${likeGoalPercent(state)}%`;
  const words = renderLikeGoalWords(template ?? style.template, state, locale);
  const [celebrating, setCelebrating] = useState<number>(0);

  useEffect(() => {
    if (!celebrateKey || style.celebrate === "none") return;
    setCelebrating(celebrateKey);
    const timer = setTimeout(() => setCelebrating(0), 2600);
    return () => clearTimeout(timer);
  }, [celebrateKey, style.celebrate]);

  const vars = {
    "--hmslg-c1": c1,
    "--hmslg-c2": c2,
    "--hmslg-c1a": hexAlpha(c1, 0.55),
    "--hmslg-c2a": hexAlpha(c2, 0.7),
    "--hmslg-c2l": lighten(c2, 0.4),
    "--hmslg-tc": style.textColor,
    "--hmslg-font": font.css,
    "--hmslg-p": `${(fill * 100).toFixed(1)}%`,
    "--hmslg-pn": fill.toFixed(4),
    "--hmslg-oc": style.outlineColor,
    "--hmslg-wx": WIDTH_SCALE[style.width] ?? 1,
    fontSize: `${fontSizePx ?? OVERLAY_SIZE_PX[style.size]}px`,
  } as React.CSSProperties;

  const classes = [
    "hmslg",
    `hmslg--${style.design}`,
    font.display ? "is-display" : "",
    variant === "mini" || variant === "notext" ? "is-mini" : "",
    variant === "notext" ? "is-notext" : "",
    // Thumbnails fill their box, so the width only applies to the full bar.
    variant === "full" && style.width === "fit" ? "is-w-fit" : "",
    style.outline !== "normal" ? `is-o-${style.outline}` : "",
    style.textBg !== "none" ? `is-bg-${style.textBg}` : "",
    still ? "is-still" : "",
    celebrating && style.celebrate === "glow" ? "is-celebrate-glow" : "",
    celebrating && style.celebrate === "bounce" ? "is-celebrate-bounce" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const text = (
    <span className="hmslg-t">{style.textBg === "none" ? words : <span className="hmslg-tb">{words}</span>}</span>
  );
  const showPercent = variant === "full";
  const confetti =
    celebrating && style.celebrate === "confetti" ? (
      <span className="hmslg-confetti" key={celebrating} aria-hidden="true">
        {CONFETTI.map((piece) => (
          <i
            key={piece.left}
            style={{
              left: piece.left,
              animationDelay: piece.delay,
              background: piece.tone === 0 ? c1 : piece.tone === 1 ? c2 : style.textColor,
            }}
          />
        ))}
      </span>
    ) : null;

  let body: React.ReactNode;
  switch (style.design) {
    case "text":
      body = text;
      break;
    case "line":
      body = (
        <>
          <div className="hmslg-top">
            {text}
            {showPercent && <span className="hmslg-pc">{percent}</span>}
          </div>
          <div className="hmslg-tr">
            <div className="hmslg-fl" />
          </div>
        </>
      );
      break;
    case "pill":
      body = (
        <>
          <div className="hmslg-fl" />
          {text}
        </>
      );
      break;
    case "card":
      body = (
        <>
          <div className="hmslg-top">
            <span className="hmslg-hc">
              <Icon name={icon} />
            </span>
            {text}
          </div>
          <div className="hmslg-tr">
            <div className="hmslg-fl" />
          </div>
          {showPercent && (
            <div className="hmslg-ft">
              <span>{toGoText.replace("{left}", formatLikeCount(likeGoalLeft(state), locale))}</span>
              <span>{percent}</span>
            </div>
          )}
        </>
      );
      break;
    case "arcade": {
      const on = Math.round(fill * 12);
      body = (
        <>
          {text}
          <div className="hmslg-tr">
            {ARCADE_BLOCKS.map((block) => (
              <i key={block.id} className={block.n <= on ? "is-on" : undefined} />
            ))}
          </div>
        </>
      );
      break;
    }
    default:
      body = (
        <>
          <span className="hmslg-orb">
            <Icon name={icon} />
          </span>
          <div className="hmslg-mn">
            <div className="hmslg-top">
              {text}
              {showPercent && <span className="hmslg-pc">{percent}</span>}
            </div>
            <div className="hmslg-tr">
              <div className="hmslg-fl" />
            </div>
          </div>
        </>
      );
  }

  return (
    <div className={classes} style={vars}>
      {body}
      {confetti}
    </div>
  );
}
