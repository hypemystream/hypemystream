import { useId, useState } from "react";
import { QuietSheet, SheetHeader, SheetBadge, SheetBody, Spinner, SheetFooter } from "./QuietSheet";
import { PopIcon } from "./icons";
import { useT } from "@hms/i18n/react";

export function QuietShareSheet({
  gameName,
  mappingCount,
  code,
  copied,
  error: error2,
  regenerating,
  onCopy,
  onRegenerate,
  onClose,
}) {
  const t2 = useT();
  const titleId = useId();
  const [confirming, setConfirming] = useState(false);
  return (
    <QuietSheet size="m" labelledBy={titleId} onEscape={onClose} className="qp-share">
      <SheetHeader
        lead={<SheetBadge icon="link" tone="accent" />}
        title={t2("Share your setup")}
        titleId={titleId}
        lede={t2("Sharing {count} mappings · Updates live as you edit", { count: mappingCount })}
        onClose={onClose}
      />
      <SheetBody>
        <div className="qp-code">
          <b className="qp-mono" aria-live="polite">
            {code ?? "…"}
          </b>
          <button type="button" className="qp-btn qp-pri qp-sm" onClick={onCopy} disabled={!code}>
            <PopIcon name={copied ? "check" : "copy"} />
            {copied ? t2("Copied") : t2("Copy code")}
          </button>
        </div>
        <p className="qp-sub qp-gap">
          {t2(
            "Anyone with this code can import your current {game} mappings at any time. Sounds aren't included. Regenerate to cut off old codes.",
            { game: gameName },
          )}
        </p>
        {confirming ? (
          <div className="qp-inline-confirm">
            <span>{t2("The old code stops working right away.")}</span>
            <span className="qp-sp" />
            <button type="button" className="qp-btn qp-ghost qp-sm" onClick={() => setConfirming(false)}>
              {t2("Cancel")}
            </button>
            <button
              type="button"
              className="qp-btn qp-sec qp-sm"
              disabled={regenerating}
              onClick={() => {
                onRegenerate();
                setConfirming(false);
              }}
            >
              {regenerating && <Spinner />}
              {t2("Make a new code")}
            </button>
          </div>
        ) : (
          <p className="qp-sub qp-gap">
            {t2("Code leaked?")}{" "}
            <button type="button" className="qp-linkbtn" onClick={() => setConfirming(true)} disabled={!code}>
              {t2("Make a new code")}
            </button>
          </p>
        )}
        {error2 && (
          <p className="qp-error" role="alert">
            <PopIcon name="warn" />
            <span>{error2}</span>
          </p>
        )}
      </SheetBody>
      <SheetFooter className="qp-sf--end">
        <button type="button" className="qp-btn qp-sec" onClick={onClose}>
          {t2("Done")}
        </button>
      </SheetFooter>
    </QuietSheet>
  );
}
