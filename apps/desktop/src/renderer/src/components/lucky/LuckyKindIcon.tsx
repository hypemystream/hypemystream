function WheelIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="10" r="6.5" />
      <path d="M9 3.5v13M2.5 10h13M4.4 5.4l9.2 9.2M13.6 5.4l-9.2 9.2" />
      <path d="M7.5 1.5h3L9 3.5z" fill="currentColor" />
    </svg>
  );
}
function CardsIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="4" width="8" height="11" rx="1.5" transform="rotate(-10 6 9.5)" />
      <rect x="7.5" y="3" width="8" height="11" rx="1.5" />
      <path d="M11.5 6.8l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" />
    </svg>
  );
}

export function LuckyKindIcon({ kind }) {
  return kind === "wheel" ? <WheelIcon /> : <CardsIcon />;
}
