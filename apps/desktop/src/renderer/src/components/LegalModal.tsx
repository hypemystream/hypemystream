import { LEGAL_PAGES, LEGAL_URLS, LEGAL_COPY, legalAddress } from "../lib/legal-links";
import { QuietLegal } from "./launcher/popups/QuietLegal";
import { useQuietPopups } from "./launcher/popups/useQuietPopups";
import { useT } from "@hms/i18n/react";

export function LegalModal({ page, onClose }) {
  const t2 = useT();
  const quietLauncher = useQuietPopups();
  if (quietLauncher) {
    return <QuietLegal page={page} onClose={onClose} />;
  }
  return (
    <div className="legal-overlay" onClick={onClose}>
      <div className="legal-modal" onClick={(e) => e.stopPropagation()}>
        <div className="legal-modal-header">
          <h2 className="legal-modal-heading">{t2("Terms and policies")}</h2>
          <button type="button" className="legal-close-btn" aria-label={t2("Close")} onClick={onClose}>
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M4 4l10 10M14 4L4 14" />
            </svg>
          </button>
        </div>
        <div className="legal-modal-body">
          <p>{t2("The pages on hypemystream.com are the governing text. They are published in English.")}</p>
          <ul className="legal-links">
            {LEGAL_PAGES.map((which) => (
              <li key={which}>
                <a href={LEGAL_URLS[which]} target="_blank" rel="noreferrer" autoFocus={which === page}>
                  <b>{t2(LEGAL_COPY[which].title)}</b>
                  <span>{t2(LEGAL_COPY[which].blurb)}</span>
                  <small>{legalAddress(which)}</small>
                </a>
              </li>
            ))}
          </ul>
          <p className="legal-opens">{t2("Opens your browser")}</p>
        </div>
      </div>
    </div>
  );
}
