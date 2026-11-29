const STROKE = {
  down: <path d="m6 9 6 6 6-6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  arrow: <path d="M5 12h13M13 6l6 6-6 6" />,
  chev: <path d="m9 6 6 6-6 6" />,
  left: <path d="m15 18-6-6 6-6" />,
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="m3.8 7 8.2 6 8.2-6" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.2" />
      <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12C3.6 9.9 7 5.5 12 5.5s8.4 4.4 9.5 6.5c-1.1 2.1-4.5 6.5-9.5 6.5S3.6 14.1 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M10.6 5.6A9.8 9.8 0 0 1 12 5.5c5 0 8.4 4.4 9.5 6.5a15.6 15.6 0 0 1-2.7 3.5M6.6 6.7C4.5 8 3.1 10.1 2.5 12c1.1 2.1 4.5 6.5 9.5 6.5a9.7 9.7 0 0 0 4.9-1.3" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
    </>
  ),
  refresh: (
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 4.5v4h-4" />
    </>
  ),
  reload: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M3.5 8.5h17" />
      <path d="M15 14.2a3 3 0 1 1-.9-2.1" />
      <path d="M14.6 10.6v1.8h-1.8" />
    </>
  ),
  dl: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.6v.3" />
    </>
  ),
  bang: <path d="M12 7v6.5M12 17.2v.3" />,
  alert: (
    <>
      <path d="M12 4 21 19.5H3z" />
      <path d="M12 10v4M12 17v.01" />
    </>
  ),
  caps: (
    <>
      <path d="M12 4 4.5 12H9v5.5h6V12h4.5z" />
      <path d="M9 20.5h6" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 8.5-8.5M16.5 6.5l2.5 2.5M14 9l2 2" />
    </>
  ),
  ext: (
    <path d="M14 4.5h5.5V10M19.5 4.5 11 13M17.5 13.5v4.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 6 6.5h4.5" />
  ),
  wifiOff: (
    <>
      <path d="M3 3l18 18" />
      <path d="M2 8.8a15 15 0 0 1 4.3-2.6M22 8.8a15 15 0 0 0-10.8-4M5 12.4a10 10 0 0 1 4-2.3M19 12.4a10 10 0 0 0-2.1-1.5M8.5 16a5 5 0 0 1 7 0" />
      <path d="M12 19.6h.01" strokeWidth="2.6" />
    </>
  ),
  wifi: (
    <>
      <path d="M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" />
      <path d="M12 19.6h.01" strokeWidth="2.6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  cloud: <path d="M7 18.5h10a4.5 4.5 0 0 0 .6-9 6 6 0 0 0-11.5 1.6A3.8 3.8 0 0 0 7 18.5z" />,
  cloudOk: (
    <>
      <path d="M7 18.5h10a4.5 4.5 0 0 0 .6-9 6 6 0 0 0-11.5 1.6A3.8 3.8 0 0 0 7 18.5z" />
      <path d="m9.3 13.6 2 2 3.6-3.8" />
    </>
  ),
  cloudAlert: (
    <>
      <path d="M7 18.5h10a4.5 4.5 0 0 0 .6-9 6 6 0 0 0-11.5 1.6A3.8 3.8 0 0 0 7 18.5z" />
      <path className="qsys-acc" d="M12 10.5v3.2M12 16.2v.01" />
    </>
  ),
  logout: (
    <>
      <path d="M14.5 4.5H18a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-3.5" />
      <path d="M10 8 6 12l4 4M6 12h9" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 5 6.2v5.3c0 4.4 3 7.8 7 9 4-1.2 7-4.6 7-9V6.2z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2" />
      <path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3" />
    </>
  ),
  power: <path d="M12 3.5v8M7.2 6.3a7.5 7.5 0 1 0 9.6 0" />,
  enter: (
    <>
      <path d="M19 5v7a3 3 0 0 1-3 3H6" />
      <path d="m9.5 11-4 4 4 4" />
    </>
  ),
  server: (
    <>
      <rect x="3.5" y="4" width="17" height="7" rx="2" />
      <rect x="3.5" y="13" width="17" height="7" rx="2" />
      <path d="M7.5 7.5h.01M7.5 16.5h.01" strokeWidth="2.6" />
    </>
  ),
  wrench: (
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z" />
  ),
  cal: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" />
      <path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
    </>
  ),
  gift: (
    <>
      <rect x="3.5" y="8" width="17" height="4.5" rx="1.2" />
      <path d="M5 12.5v7h14v-7M12 8v11.5M12 8c-1.5-3.5-5.5-3.5-5.5-1.2C6.5 8 9 8 12 8zm0 0c1.5-3.5 5.5-3.5 5.5-1.2C17.5 8 15 8 12 8z" />
    </>
  ),
  lib: (
    <>
      <rect x="3.5" y="4" width="7" height="16" rx="1.6" />
      <rect x="13.5" y="4" width="7" height="16" rx="1.6" />
    </>
  ),
  swap: <path d="M4.5 8.5h14l-3.5-3.5M19.5 15.5h-14l3.5 3.5" />,
  bug: (
    <>
      <rect x="7" y="8" width="10" height="12" rx="5" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8M3.5 13H7M17 13h3.5M4.5 8.5 7.3 10M19.5 8.5 16.7 10M4.5 18.5 7.3 17M19.5 18.5 16.7 17M12 12v8" />
    </>
  ),
  kb: (
    <>
      <rect x="2.5" y="6" width="19" height="12.5" rx="2.5" />
      <path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17.5 10h.01M6.5 14h.01M17.5 14h.01" strokeWidth="2.4" />
      <path d="M9.5 14.5h5" />
    </>
  ),
  inbox: (
    <>
      <path d="M3.5 13.5 6 5.5h12l2.5 8v5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z" />
      <path d="M3.5 13.5h5l1.5 2.5h4l1.5-2.5h5" />
    </>
  ),
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="2.6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
};
const FILL = {
  bolt: <path d="M13.2 2 4.5 13.4h6.3L9.9 22l8.6-11.4h-6.3z" />,
  tiktok: (
    <path d="M16.6 2h-3.4v13.4a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.1a6.4 6.4 0 1 0 5.4 6.3V8.6a8 8 0 0 0 4.7 1.5V6.7a4.7 4.7 0 0 1-4.7-4.7z" />
  ),
  discord: (
    <path d="M19.6 5.3A18 18 0 0 0 15.2 4l-.6 1.2a16.6 16.6 0 0 0-5.2 0L8.8 4a18 18 0 0 0-4.4 1.3C1.6 9.5.8 13.6 1.2 17.6a18.2 18.2 0 0 0 5.5 2.7l1.2-1.9c-.7-.2-1.3-.5-1.9-.9l.5-.4a12.9 12.9 0 0 0 11 0l.5.4c-.6.4-1.2.7-1.9.9l1.2 1.9a18.1 18.1 0 0 0 5.5-2.7c.5-4.7-.8-8.8-3.2-12.3zM8.7 15.2c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2zm6.6 0c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2z" />
  ),
};

export function QsIcon({ name: name2, className }) {
  const fill = FILL[name2];
  return (
    <svg
      className={`qsys-i${fill ? " qsys-i--fill" : ""}${className ? ` ${className}` : ""}`}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {fill ?? STROKE[name2]}
    </svg>
  );
}

export function QsMark({ className }) {
  return (
    <span className={`qsys-mark${className ? ` ${className}` : ""}`} aria-hidden="true">
      <QsIcon name="bolt" />
    </span>
  );
}

export const DISCORD_URL = "https://discord.hypemystream.com";
export const DISCORD_HOST = "discord.hypemystream.com";
export const WEBSITE_URL = "https://hypemystream.com";
export const WEBSITE_HOST = "HypeMyStream.com";
/** The open-source repository: releases (new versions, mods) and issues for the self-hosted build. */
export const GITHUB_URL = "https://github.com/hypemystream/hypemystream";
export const GITHUB_ISSUES_URL = `${GITHUB_URL}/issues`;
export const GITHUB_RELEASES_URL = `${GITHUB_URL}/releases`;
