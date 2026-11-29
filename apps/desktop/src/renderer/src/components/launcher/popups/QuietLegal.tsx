import { useId, useRef } from "react";
import { LEGAL_PAGES, LEGAL_URLS, LEGAL_COPY, legalAddress } from "../../../lib/legal-links";
import { QuietSheet, SheetHeader, SheetBadge, SheetBody, SheetFooter } from "./QuietSheet";
import { PopIcon } from "./icons";
import { useT } from "@hms/i18n/react";

const ICONS = { terms: "doc", privacy: "shield", refunds: "refresh" };

export function QuietLegal({ page, onClose }) {
  const t2 = useT();
  const titleId = useId();
  const ledeId = useId();
  const focusRef = useRef(null);
  return (
    <QuietSheet
      size="s"
      labelledBy={titleId}
      describedBy={ledeId}
      onEscape={onClose}
      initialFocus={focusRef}
      className="qp-legal"
    >
      <SheetHeader
        lead={<SheetBadge icon="doc" />}
        title={t2("Terms and policies")}
        titleId={titleId}
        lede={t2("The pages on hypemystream.com are the governing text. They are published in English.")}
        ledeId={ledeId}
        onClose={onClose}
      />
      <SheetBody>
        <ul className="qp-lglist">
          {LEGAL_PAGES.map((which) => (
            <li key={which}>
              <a
                ref={which === page ? focusRef : undefined}
                className="qp-lglink"
                href={LEGAL_URLS[which]}
                target="_blank"
                rel="noreferrer"
              >
                <span className="qp-gi" aria-hidden="true">
                  <PopIcon name={ICONS[which]} />
                </span>
                <span className="qp-lgtx">
                  <b>{t2(LEGAL_COPY[which].title)}</b>
                  <span>{t2(LEGAL_COPY[which].blurb)}</span>
                  <small>{legalAddress(which)}</small>
                </span>
                <PopIcon name="ext" className="qp-lgext" />
              </a>
            </li>
          ))}
        </ul>
      </SheetBody>
      <SheetFooter>
        <span className="qp-hint">{t2("Opens your browser")}</span>
        <span className="qp-sp" />
        <button type="button" className="qp-btn qp-sec" onClick={onClose}>
          {t2("Done")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
