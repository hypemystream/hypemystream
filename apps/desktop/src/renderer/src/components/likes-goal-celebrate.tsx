export const CELEBRATE_OPTIONS = [
  { value: "pulse", label: "Pulse" },
  { value: "flash", label: "Flash" },
  { value: "glow", label: "Glow" },
  { value: "shake", label: "Shake" },
  { value: "bounce", label: "Bounce" },
  { value: "confetti", label: "Confetti" },
];

export const CELEBRATE_HINTS = {
  pulse: "the bar gives a quick scale-up bounce",
  flash: "the bar flashes brighter for a beat",
  glow: "a soft halo of light pulses around the bar",
  shake: "the bar wiggles side to side",
  bounce: "the bar hops up and settles",
  confetti: "a burst of confetti rains over the bar",
};

const CELEBRATE_DURATION_MS = {
  pulse: 500,
  flash: 500,
  glow: 650,
  shake: 500,
  bounce: 750,
  confetti: 0,
};

export const CELEBRATE_KEYFRAMES = `
@keyframes lg-celebrate-pulse { 0% { transform: scale(1); } 50% { transform: scale(1.06); } 100% { transform: scale(1); } }
@keyframes lg-celebrate-flash { 0% { filter: brightness(1); } 30% { filter: brightness(2.3); } 100% { filter: brightness(1); } }
@keyframes lg-celebrate-glow { 0% { box-shadow: 0 0 0 0 rgba(255,255,255,0); } 45% { box-shadow: 0 0 24px 6px rgba(255,255,255,0.6); } 100% { box-shadow: 0 0 0 0 rgba(255,255,255,0); } }
@keyframes lg-celebrate-shake { 0%,100% { transform: translateX(0); } 15% { transform: translateX(-7px); } 35% { transform: translateX(7px); } 55% { transform: translateX(-5px); } 75% { transform: translateX(5px); } 90% { transform: translateX(-2px); } }
@keyframes lg-celebrate-bounce { 0% { transform: translateY(0); } 25% { transform: translateY(-14px); } 50% { transform: translateY(0); } 70% { transform: translateY(-7px); } 85% { transform: translateY(0); } 100% { transform: translateY(0); } }
@keyframes lg-celebrate-confetti { 0% { opacity: 1; transform: translate(0,0) rotate(0deg); } 100% { opacity: 0; transform: translate(var(--tx), var(--ty)) rotate(var(--rot)); } }
`;

export function celebrateAnimation(style, active) {
  if (!active || style === "confetti") return undefined;
  return `lg-celebrate-${style} ${CELEBRATE_DURATION_MS[style]}ms ease-out`;
}

const CONFETTI_MS = 950;
const CONFETTI_PARTICLES = [
  { id: "c1", tx: -120, ty: 70, rot: 540, color: "#ff0050", size: 9, delay: 0 },
  { id: "c2", tx: -90, ty: 120, rot: -360, color: "#ff6b00", size: 7, delay: 30 },
  { id: "c3", tx: -60, ty: 40, rot: 720, color: "#5865f2", size: 8, delay: 10 },
  { id: "c4", tx: -30, ty: 150, rot: 300, color: "#57f287", size: 10, delay: 50 },
  { id: "c5", tx: 0, ty: 90, rot: -540, color: "#fee75c", size: 7, delay: 0 },
  { id: "c6", tx: 30, ty: 140, rot: 480, color: "#eb459e", size: 9, delay: 40 },
  { id: "c7", tx: 60, ty: 60, rot: -300, color: "#ffffff", size: 6, delay: 20 },
  { id: "c8", tx: 90, ty: 120, rot: 660, color: "#ff0050", size: 8, delay: 60 },
  { id: "c9", tx: 120, ty: 80, rot: -420, color: "#5865f2", size: 7, delay: 10 },
  { id: "c10", tx: -150, ty: 110, rot: 360, color: "#ff6b00", size: 6, delay: 70 },
  { id: "c11", tx: 150, ty: 100, rot: -600, color: "#57f287", size: 8, delay: 30 },
  { id: "c12", tx: -45, ty: -20, rot: 240, color: "#fee75c", size: 7, delay: 0 },
  { id: "c13", tx: 45, ty: -10, rot: -240, color: "#eb459e", size: 8, delay: 20 },
  { id: "c14", tx: 15, ty: 160, rot: 420, color: "#ffffff", size: 6, delay: 50 },
];

export function CelebrateConfetti({ active }) {
  if (!active) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 0, pointerEvents: "none" }} aria-hidden>
      {CONFETTI_PARTICLES.map((p) => (
        <span
          key={p.id}
          style={{
            position: "absolute",
            left: "50%",
            top: 0,
            width: p.size,
            height: Math.max(3, Math.round(p.size * 0.45)),
            background: p.color,
            borderRadius: 1,
            animation: `lg-celebrate-confetti ${CONFETTI_MS}ms ease-out ${p.delay}ms both`,
            "--tx": `${p.tx}px`,
            "--ty": `${p.ty}px`,
            "--rot": `${p.rot}deg`,
          }}
        />
      ))}
    </div>
  );
}
