import { withSlot, SLOT_MARK } from "./text";
import { useT } from "@hms/i18n/react";

const PATHS = {
  left: <path d="m15 18-6-6 6-6" />,
  right: <path d="m9 18 6-6-6-6" />,
  down: <path d="m6 9 6 6 6-6" />,
  up: <path d="m6 15 6-6 6 6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  minus: <path d="M6 12h12" />,
  plus: <path d="M12 6v12M6 12h12" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2" />
      <path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7h2a4.5 4.5 0 0 0 4.5-4.5c0-3.7-4-6.7-9-6.7z" />
      <circle cx="7.5" cy="11.5" r="1.2" fill="currentColor" />
      <circle cx="10.5" cy="7.6" r="1.2" fill="currentColor" />
      <circle cx="15.4" cy="8.2" r="1.2" fill="currentColor" />
    </>
  ),
  cards: (
    <>
      <rect x="3" y="7" width="8" height="10" rx="1.8" />
      <rect x="13" y="7" width="8" height="10" rx="1.8" />
      <path d="M5 4h14" />
    </>
  ),
  cast: (
    <>
      <rect x="2.5" y="4.5" width="19" height="13" rx="2" />
      <path d="M8 21h8M12 17.5V21" />
      <path d="m10 8.5 4 2.5-4 2.5z" fill="currentColor" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5s1.1-6.1 3.4-8.5z" />
    </>
  ),
  game: (
    <>
      <path d="M7 8.5h10a4 4 0 0 1 4 4v1.2a3.3 3.3 0 0 1-6 1.9l-.6-.9H9.6l-.6.9a3.3 3.3 0 0 1-6-1.9v-1.2a4 4 0 0 1 4-4z" />
      <path d="M8 11v3M6.5 12.5h3" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12C3.6 9.9 7 5.5 12 5.5s8.4 4.4 9.5 6.5c-1.1 2.1-4.5 6.5-9.5 6.5S3.6 14.1 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeoff: (
    <>
      <path d="M3 3l18 18M10.6 5.6A9.8 9.8 0 0 1 12 5.5c5 0 8.5 4.6 9.5 6.5-.5.9-1.5 2.4-3 3.7M6.3 6.8C4.4 8.2 3.1 10.2 2.5 12c1 1.9 4.5 6.5 9.5 6.5 1.6 0 3-.4 4.2-1.1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  click: (
    <>
      <path d="m9 9 11 4-4.6 1.6L13.8 19z" />
      <path d="M5.5 5.5 7 7M9.5 3v2M3 9.5h2" />
    </>
  ),
  shield: <path d="M12 3.5 19 6v5.5c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6z" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
    </>
  ),
  warn: (
    <>
      <path d="M12 4 21 19.5H3z" />
      <path d="M12 10v4M12 17v.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.8v.01" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" />
      <path d="M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" />
    </>
  ),
  undo: (
    <>
      <path d="M9 14 4.5 9.5 9 5" />
      <path d="M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
};

export function BneIcon({ name, className }) {
  if (name === "pause") {
    return (
      <svg className={`bne-i bne-i--fill ${className ?? ""}`} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="6" y="4.5" width="4.2" height="15" rx="1.2" />
        <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2" />
      </svg>
    );
  }
  if (name === "play") {
    return (
      <svg className={`bne-i bne-i--fill ${className ?? ""}`} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7.5 4.8v14.4a1 1 0 0 0 1.5.86l11.7-7.2a1 1 0 0 0 0-1.72L9 3.94a1 1 0 0 0-1.5.86z" />
      </svg>
    );
  }
  if (name === "grip") {
    return (
      <svg className={`bne-i--fill ${className ?? ""}`} viewBox="0 0 7 11" aria-hidden="true">
        <circle cx="1.5" cy="1.5" r="1.3" />
        <circle cx="5.5" cy="1.5" r="1.3" />
        <circle cx="1.5" cy="5.5" r="1.3" />
        <circle cx="5.5" cy="5.5" r="1.3" />
        <circle cx="1.5" cy="9.5" r="1.3" />
        <circle cx="5.5" cy="9.5" r="1.3" />
      </svg>
    );
  }
  return (
    <svg className={`bne-i ${className ?? ""}`} viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

export function FollowerGlyph() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="28.5" fill="#141a2b" stroke="#22d3ee" strokeWidth="3.5" />
      <circle cx="31" cy="25" r="9" fill="#fff" />
      <path d="M14.5 49c2.6-8.6 9.4-12.8 16.5-12.8S45 40.4 47.5 49z" fill="#fff" />
      <circle cx="46" cy="44" r="9.5" fill="#ef4444" stroke="#fff" strokeWidth="2.4" />
      <path d="M46 39.2v9.6M41.2 44h9.6" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function LikesGlyph() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path
        d="M32 56S6 40.5 6 22.8A13.3 13.3 0 0 1 32 17a13.3 13.3 0 0 1 26 5.8C58 40.5 32 56 32 56z"
        fill="#ff3b6b"
        stroke="#fff"
        strokeWidth="3"
      />
    </svg>
  );
}

export function Coin() {
  return <span className="bne-coin" />;
}

export function BannerTarget({ link, gameId, gameName }) {
  const t = useT();
  if (link.activeGameId === gameId) {
    return <>{withSlot(t("Banner set to: {game}", { game: SLOT_MARK }), <b>{gameName}</b>)}</>;
  }
  return <>{link.activeGameId ? t("Banner set to another game") : t("Not set to a game yet")}</>;
}
