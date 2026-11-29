export const LOCALE_FLAGS = {
  // English → Union Jack. Swap for a US flag here if that fits the audience better.
  en: (
    <svg viewBox="0 0 60 30" aria-hidden="true">
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#c8102e" strokeWidth="2.5" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" strokeWidth="6" />
    </svg>
  ),
  fr: (
    <svg viewBox="0 0 3 2" aria-hidden="true">
      <rect width="3" height="2" fill="#fff" />
      <rect width="1" height="2" fill="#0055a4" />
      <rect x="2" width="1" height="2" fill="#ef4135" />
    </svg>
  ),
  es: (
    <svg viewBox="0 0 3 2" aria-hidden="true">
      <rect width="3" height="2" fill="#aa151b" />
      <rect y="0.5" width="3" height="1" fill="#f1bf00" />
    </svg>
  ),
  de: (
    <svg viewBox="0 0 3 3" aria-hidden="true">
      <rect width="3" height="3" fill="#ffce00" />
      <rect width="3" height="2" fill="#dd0000" />
      <rect width="3" height="1" fill="#000" />
    </svg>
  ),
  pt: (
    <svg viewBox="0 0 5 3" aria-hidden="true">
      <rect width="5" height="3" fill="#da291c" />
      <rect width="2" height="3" fill="#046a38" />
      <circle cx="2" cy="1.5" r="0.62" fill="#ffe600" stroke="#fff" strokeWidth="0.08" />
    </svg>
  ),
  it: (
    <svg viewBox="0 0 3 2" aria-hidden="true">
      <rect width="1" height="2" fill="#009246" />
      <rect x="1" width="1" height="2" fill="#fff" />
      <rect x="2" width="1" height="2" fill="#ce2b37" />
    </svg>
  ),
  ro: (
    <svg viewBox="0 0 3 2" aria-hidden="true">
      <rect width="1" height="2" fill="#002b7f" />
      <rect x="1" width="1" height="2" fill="#fcd116" />
      <rect x="2" width="1" height="2" fill="#ce1126" />
    </svg>
  ),
  ja: (
    <svg viewBox="0 0 3 2" aria-hidden="true">
      <rect width="3" height="2" fill="#fff" />
      <circle cx="1.5" cy="1" r="0.6" fill="#bc002d" />
    </svg>
  ),
  ko: (
    <svg viewBox="0 0 3 2" aria-hidden="true">
      <rect width="3" height="2" fill="#fff" />
      <g transform="rotate(33.69 1.5 1)">
        <circle cx="1.5" cy="1" r="0.5" fill="#0047a0" />
        <path d="M1 1A0.5 0.5 0 0 1 2 1A0.25 0.25 0 0 0 1.5 1A0.25 0.25 0 0 1 1 1Z" fill="#cd2e3a" />
      </g>
      <g fill="#000">
        <path
          d="M-0.25-0.167h0.5v0.083h-0.5zM-0.25-0.042h0.5v0.083h-0.5zM-0.25 0.083h0.5v0.083h-0.5z"
          transform="translate(0.772 0.515) rotate(-56.31)"
        />
        <path
          d="M-0.25-0.167h0.5v0.083h-0.5zM-0.25-0.042h0.5v0.083h-0.5zM-0.25 0.083h0.5v0.083h-0.5z"
          transform="translate(2.228 0.515) rotate(56.31)"
        />
        <path
          d="M-0.25-0.167h0.5v0.083h-0.5zM-0.25-0.042h0.5v0.083h-0.5zM-0.25 0.083h0.5v0.083h-0.5z"
          transform="translate(0.772 1.485) rotate(56.31)"
        />
        <path
          d="M-0.25-0.167h0.5v0.083h-0.5zM-0.25-0.042h0.5v0.083h-0.5zM-0.25 0.083h0.5v0.083h-0.5z"
          transform="translate(2.228 1.485) rotate(-56.31)"
        />
      </g>
    </svg>
  ),
};
