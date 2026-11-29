import type React from "react";
import { useId } from "react";
import { type CoinJarDesign, JAR_CANVAS, jarShape } from "./shapes";

/**
 * The jar's artwork, as vector layers on the 800 × 600 canvas so it stays sharp at any source size: a back layer (behind
 * the gifts inside) and a front layer (the glass, highlights and rim); the gifts inside are drawn between the two, and
 * any that overflow are drawn in front of both.
 */

export type CoinJarArtProps = {
  design: CoinJarDesign;
  layer: "back" | "front";
};

const { width: W, height: H } = JAR_CANVAS;

export function CoinJarArt(props: CoinJarArtProps): React.ReactNode {
  const id = useId().replace(/:/g, "");
  const body = <Classic {...props} id={id} />;
  return (
    <svg
      className={`hmscj-art hmscj-art--${props.layer}`}
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      aria-hidden="true"
    >
      {body}
    </svg>
  );
}

type Part = CoinJarArtProps & { id: string };

// ─── Classic jar ─────────────────────────────────────────────────────────────

function Classic({ layer, id }: Part): React.ReactNode {
  const inner = jarShape("classic").inner;
  const closed = `${inner} Z`;
  if (layer === "back") {
    return (
      <>
        <defs>
          <radialGradient id={`${id}-shadow`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#000" stopOpacity=".42" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-back`} x1="0" x2="1">
            <stop offset="0" stopColor="#bfe6ff" stopOpacity=".34" />
            <stop offset=".22" stopColor="#ffffff" stopOpacity=".07" />
            <stop offset=".78" stopColor="#ffffff" stopOpacity=".05" />
            <stop offset="1" stopColor="#bfe6ff" stopOpacity=".3" />
          </linearGradient>
        </defs>
        <ellipse cx={400} cy={566} rx={196} ry={18} fill={`url(#${id}-shadow)`} />
        <path d={closed} fill={`url(#${id}-back)`} />
        <ellipse cx={400} cy={92} rx={108} ry={12} fill="none" stroke="#e8f6ff" strokeOpacity=".45" strokeWidth={3} />
        <ellipse cx={400} cy={546} rx={138} ry={9} fill="#fff" fillOpacity=".08" />
      </>
    );
  }
  return (
    <>
      <defs>
        <linearGradient id={`${id}-wall`} x1="240" x2="560" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".75" />
          <stop offset=".06" stopColor="#a9dcff" stopOpacity=".45" />
          <stop offset=".5" stopColor="#ffffff" stopOpacity=".16" />
          <stop offset=".94" stopColor="#a9dcff" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".7" />
        </linearGradient>
        <linearGradient id={`${id}-streak`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".25" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".75" stopColor="#fff" stopOpacity=".38" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-lip`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset=".5" stopColor="#cfeeff" stopOpacity=".6" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".85" />
        </linearGradient>
        <linearGradient id={`${id}-sheen`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <path d={closed} />
        </clipPath>
      </defs>
      <path d={closed} fill="#cdeaff" fillOpacity=".07" />
      <path d={inner} fill="none" stroke="#1d3b55" strokeOpacity=".3" strokeWidth={19} strokeLinejoin="round" />
      <path d={inner} fill="none" stroke={`url(#${id}-wall)`} strokeWidth={13} strokeLinejoin="round" />
      <g className="hmscj-sheen" clipPath={`url(#${id}-clip)`}>
        <rect x={140} y={60} width={90} height={520} fill={`url(#${id}-sheen)`} transform="skewX(-14)" />
      </g>
      <path d="M262 236 L262 494" stroke={`url(#${id}-streak)`} strokeWidth={15} strokeLinecap="round" />
      <path d="M287 252 L287 452" stroke={`url(#${id}-streak)`} strokeWidth={4} strokeLinecap="round" opacity=".7" />
      <path d="M540 246 L540 330" stroke={`url(#${id}-streak)`} strokeWidth={7} strokeLinecap="round" opacity=".6" />
      <path
        d="M298 138 C 296 168, 262 178, 254 212"
        fill="none"
        stroke="#fff"
        strokeOpacity=".5"
        strokeWidth={5}
        strokeLinecap="round"
      />
      <path
        d="M268 558 Q400 574 532 558"
        fill="none"
        stroke="#fff"
        strokeOpacity=".35"
        strokeWidth={6}
        strokeLinecap="round"
      />
      <rect
        x={279}
        y={78}
        width={242}
        height={22}
        rx={11}
        fill={`url(#${id}-lip)`}
        stroke="#9fd2f2"
        strokeOpacity=".7"
        strokeWidth={2}
      />
      <path d="M292 100 A108 12 0 0 0 508 100" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth={3} />
      {/* Twine round the neck. */}
      <path d="M288 124 Q400 140 512 124" fill="none" stroke="#a87a4a" strokeWidth={4} strokeLinecap="round" />
      <path d="M288 128 Q400 144 512 128" fill="none" stroke="#c99b66" strokeWidth={2} strokeLinecap="round" />
    </>
  );
}
