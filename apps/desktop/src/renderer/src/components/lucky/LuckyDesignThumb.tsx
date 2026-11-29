import { luckySegmentColor } from "@hms/lucky";

const W = 120;
const H = 76;
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7];

export function LuckyDesignThumb({ design, theme }) {
  return (
    <svg className="lucky-dthumb" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true" focusable="false">
      <rect x={0} y={0} width={W} height={H} rx={8} fill={theme.surface[1]} opacity={0.55} />
      <Drawing design={design} theme={theme} />
    </svg>
  );
}

function Drawing({ design, theme }) {
  const frame = theme.finish.base;
  const card = theme.surface[0];
  const back = theme.cardBack.base[0];
  const accent = theme.accent;
  const win = theme.win;
  switch (design) {
    case "classic": {
      const n = 8;
      const cx = 60;
      const cy = 41;
      const r = 28;
      return (
        <g>
          {EIGHT.map((i) => {
            const a0 = ((i / n) * 360 - 90) * (Math.PI / 180);
            const a1 = (((i + 1) / n) * 360 - 90) * (Math.PI / 180);
            const d = `M ${cx} ${cy} L ${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A ${r} ${r} 0 0 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)} Z`;
            return <path key={i} d={d} fill={luckySegmentColor(theme, i, n)} />;
          })}
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={frame} strokeWidth={3} />
          <circle cx={cx} cy={cy} r={5} fill={frame} />
          <path d={`M ${cx - 6} 6 L ${cx + 6} 6 L ${cx} 16 Z`} fill={win} stroke={theme.finish.ink} strokeWidth={1} />
        </g>
      );
    }
    case "reel":
      return (
        <g>
          <rect x={4} y={22} width={112} height={34} fill={theme.surface[0]} />
          {[-2, -1, 0, 1, 2].map((k) => (
            <rect
              key={k}
              x={50 + k * 24}
              y={26}
              width={20}
              height={26}
              rx={3}
              fill={card}
              stroke={frame}
              strokeWidth={1.5}
            />
          ))}
          <rect x={4} y={20} width={112} height={2.5} fill={frame} />
          <rect x={4} y={55.5} width={112} height={2.5} fill={frame} />
          <path d="M 54 12 L 66 12 L 60 21 Z" fill={win} />
          <path d="M 54 66 L 66 66 L 60 57 Z" fill={win} />
        </g>
      );
    case "carousel":
      return (
        <g>
          <rect x={30} y={2} width={60} height={72} rx={5} fill={theme.surface[0]} />
          {[-2, -1, 0, 1, 2].map((k) => (
            <rect
              key={k}
              x={36}
              y={33 + k * 15}
              width={48}
              height={11}
              rx={3}
              fill={card}
              stroke={frame}
              strokeWidth={1}
              opacity={k === 0 ? 1 : Math.abs(k) === 1 ? 0.7 : 0.35}
            />
          ))}
          <rect x={32} y={30} width={56} height={17} rx={4} fill="none" stroke={win} strokeWidth={2} />
          <path d="M 22 32 L 30 38.5 L 22 45 Z" fill={win} />
          <path d="M 98 32 L 90 38.5 L 98 45 Z" fill={win} />
        </g>
      );
    case "orbit": {
      const n = 8;
      const cx = 60;
      const cy = 38;
      const r = 26;
      return (
        <g>
          <circle cx={cx} cy={cy} r={14} fill={theme.surface[0]} stroke={frame} strokeWidth={2} />
          {EIGHT.map((i) => {
            const a = ((i / n) * 360 - 90) * (Math.PI / 180);
            return (
              <circle
                key={i}
                cx={cx + r * Math.cos(a)}
                cy={cy + r * Math.sin(a)}
                r={6.5}
                fill={card}
                stroke={frame}
                strokeWidth={1.2}
              />
            );
          })}
          <circle
            cx={cx + r * Math.cos(-Math.PI / 4)}
            cy={cy + r * Math.sin(-Math.PI / 4)}
            r={9.5}
            fill="none"
            stroke={accent}
            strokeWidth={2}
          />
        </g>
      );
    }
    case "spotlight":
      return (
        <g>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const col = i % 3;
            const row = Math.floor(i / 3);
            return (
              <rect
                key={i}
                x={30 + col * 21}
                y={10 + row * 29}
                width={18}
                height={25}
                rx={2.5}
                fill={card}
                stroke={frame}
                strokeWidth={1.2}
              />
            );
          })}
          <rect x={48} y={7} width={24} height={31} rx={4} fill="none" stroke={accent} strokeWidth={2} />
        </g>
      );
    case "topcard":
      return (
        <g>
          <rect x={44} y={22} width={30} height={42} rx={3} fill={back} stroke={frame} strokeWidth={1.2} />
          <rect x={46} y={18} width={30} height={42} rx={3} fill={back} stroke={frame} strokeWidth={1.2} />
          <rect x={52} y={8} width={30} height={42} rx={3} fill={card} stroke={win} strokeWidth={2} />
          <circle cx={67} cy={24} r={6} fill={win} opacity={0.85} />
          <rect x={58} y={36} width={18} height={3.5} rx={1.5} fill={theme.text} opacity={0.75} />
        </g>
      );
    case "fan":
      return (
        <g>
          {[-2, -1, 0, 1, 2].map((k) => (
            <rect
              key={k}
              x={51}
              y={k === 1 ? 18 : 24}
              width={18}
              height={26}
              rx={2.5}
              fill={back}
              stroke={k === 1 ? win : frame}
              strokeWidth={k === 1 ? 2 : 1.2}
              transform={`rotate(${k * 13} 60 98)`}
            />
          ))}
          <path d="M 66 6 L 71 11 L 66 16 L 61 11 Z" fill={accent} transform="rotate(13 60 98)" />
        </g>
      );
    case "tiles":
      return (
        <g>
          {EIGHT.map((i) => {
            const col = i % 4;
            const row = Math.floor(i / 4);
            const picked = i === 5;
            return (
              <rect
                key={i}
                x={24 + col * 19}
                y={14 + row * 25}
                width={16}
                height={16}
                rx={2.5}
                fill={picked ? card : back}
                stroke={picked ? win : frame}
                strokeWidth={picked ? 2 : 1.1}
              />
            );
          })}
        </g>
      );
  }
}
